import { useSyncExternalStore } from 'react';
import type { BotLevel, ModeJ, StateMsg } from './types';
import { t } from './i18n';

interface Store {
  connected: boolean;
  state: StateMsg | null;
  error: { code: string; id: number } | null;
  /** Tutorial catalog, once asked for. */
  tutorials: ModeJ[] | null;
  /** The seat was opened in another tab or on another device: this page stopped reconnecting. */
  replaced: boolean;
}

const TOKENS_KEY = 'hl.tokens';
let store: Store = { connected: false, state: null, error: null, tutorials: null, replaced: false };
let tutorialLesson: string | null = null;
const listeners = new Set<() => void>();
let ws: WebSocket | null = null;
let retry = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let errorSeq = 0;
/** When the server was last heard from (pongs included) and when the current socket was opened. */
let lastHeard = 0;
let openedAt = 0;
const PING_MS = 20000;
/** Three pings without an answer: the link is dead even if the browser still says open. */
const SILENT_MS = 45000;

function set(patch: Partial<Store>) {
  store = { ...store, ...patch };
  listeners.forEach((l) => l());
}

function tokens(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(TOKENS_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveToken(code: string, token: string | null) {
  const all = tokens();
  if (token) all[code] = token;
  else delete all[code];
  try {
    localStorage.setItem(TOKENS_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
}

export function roomFromUrl(): string | null {
  return new URLSearchParams(location.search).get('room')?.toUpperCase() || null;
}

function setUrlRoom(code: string | null) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  history.replaceState(null, '', url);
}

export function hasToken(code: string) {
  return !!tokens()[code];
}

export function savedName(): string {
  try {
    return localStorage.getItem('hl.name') || '';
  } catch {
    return '';
  }
}

function rememberName(name: string) {
  try {
    localStorage.setItem('hl.name', name);
  } catch {
    /* ignore */
  }
}

export function connect() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const sock = new WebSocket(`${proto}://${location.host}/ws`);
  ws = sock;
  openedAt = Date.now();
  // Every handler checks it is still the current socket: one given up on may still fire late.
  sock.onopen = () => {
    if (ws !== sock) return;
    retry = 0;
    lastHeard = Date.now();
    set({ connected: true });
    rejoin();
  };
  sock.onmessage = (ev) => {
    if (ws !== sock) return;
    lastHeard = Date.now();
    const msg = JSON.parse(ev.data);
    if (msg.t === 'joined') {
      saveToken(msg.code, msg.token);
      setUrlRoom(msg.code);
    } else if (msg.t === 'state') {
      set({ state: msg });
    } else if (msg.t === 'tutorials') {
      set({ tutorials: msg.modes });
    } else if (msg.t === 'replaced') {
      // Another tab or device has the seat now. Close this socket ourselves: a proxy can keep it open
      // well after the server let go, and anything sent on it would make us take the seat back.
      set({ replaced: true });
      sock.close();
    } else if (msg.t === 'kicked') {
      dropRoom('kicked');
    } else if (msg.t === 'error') {
      const code = roomFromUrl();
      if (msg.code === 'not_joined') {
        rejoin(); // the server lost track of this socket (a restart, a race with a reconnect): sit down again
        return;
      }
      if (store.state && (msg.code === 'no_room' || msg.code === 'room_broken' || msg.code === 'kicked')) {
        // The table is gone (the server restarted without it) or the host removed us: back to the home page.
        dropRoom(msg.code === 'no_room' ? 'room_gone' : msg.code);
        return;
      }
      if (msg.code === 'no_room' || msg.code === 'game_started' || msg.code === 'room_full' || msg.code === 'kicked') {
        if (code && !store.state) saveToken(code, null);
      }
      set({ error: { code: msg.code, id: ++errorSeq } });
    }
  };
  sock.onclose = () => {
    if (ws !== sock) return;
    ws = null;
    set({ connected: false });
    if (store.replaced) return;
    const delay = Math.min(8000, 500 * 2 ** retry++);
    retryTimer = setTimeout(connect, delay);
  };
}

/** Sits back down at the table in the address bar (or restarts the lesson) on a fresh socket. */
function rejoin() {
  if (store.replaced) return; // the seat is in another tab until the player presses Play here
  const code = roomFromUrl();
  const token = code ? tokens()[code] : null;
  if (code && token) send({ t: 'join', code, token });
  // A tutorial lives only on its connection: start the lesson again after a reconnect.
  else if (tutorialLesson) startTutorial(tutorialLesson);
}

/** Leaves the table on this page only (the server already let us go) and says why. */
function dropRoom(reason: string) {
  const code = store.state?.room.code ?? roomFromUrl();
  if (code) saveToken(code, null);
  setUrlRoom(null);
  set({ state: null, error: { code: reason, id: ++errorSeq } });
}

/** Drops the current socket, even one the browser still thinks is open, and connects again at once. */
function reconnectNow() {
  if (store.replaced) return;
  const old = ws;
  ws = null;
  if (old) {
    old.onopen = old.onmessage = old.onclose = null;
    try { old.close(); } catch { /* already closed */ }
  }
  retry = 0;
  if (store.connected) set({ connected: false });
  connect();
}

/** This page takes the seat back from the other tab or device. */
export function playHere() {
  set({ replaced: false });
  reconnectNow();
}

/**
 * Back on the page (from another app, the lock screen, a train tunnel): a phone often keeps a dead
 * socket that still says open, so ask the server and reconnect unless it answers quickly.
 */
function checkLink() {
  if (store.replaced) return;
  if (!ws || ws.readyState === WebSocket.CLOSING || ws.readyState === WebSocket.CLOSED) {
    reconnectNow();
    return;
  }
  if (ws.readyState !== WebSocket.OPEN) return;
  const asked = Date.now();
  send({ t: 'ping' });
  setTimeout(() => {
    if (ws && ws.readyState === WebSocket.OPEN && lastHeard < asked) reconnectNow();
  }, 4000);
}

setInterval(() => send({ t: 'ping' }), PING_MS);
setInterval(() => {
  if (!ws) return;
  const now = Date.now();
  if (ws.readyState === WebSocket.OPEN && now - lastHeard > SILENT_MS) reconnectNow();
  else if (ws.readyState === WebSocket.CONNECTING && now - openedAt > 10000) reconnectNow();
}, 5000);
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkLink(); });
  window.addEventListener('online', checkLink);
  window.addEventListener('pageshow', (e) => { if (e.persisted) checkLink(); });
}

export function send(msg: Record<string, unknown>) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

export function act(a: Record<string, unknown>) {
  send({ t: 'act', a });
}

export function createRoom(name: string) {
  rememberName(name);
  send({ t: 'create', name });
}

export function joinRoom(code: string, name: string) {
  rememberName(name);
  const c = code.trim().toUpperCase();
  send({ t: 'join', code: c, name, token: tokens()[c] });
}

/** Host only: takes a player off the table (out of the lobby, or out of the game in progress). */
export function kickPlayer(seat: number) {
  send({ t: 'kick', seat });
}

/** Host only, before the start: seats a computer player, or changes how well one plays. */
export function addBot() {
  send({ t: 'addBot', level: 'normal' });
}
export function setBotLevel(seat: number, level: BotLevel) {
  send({ t: 'botLevel', seat, level });
}

export function leaveRoom() {
  const code = store.state?.room.code;
  send({ t: 'leave' });
  if (code) saveToken(code, null);
  tutorialLesson = null;
  setUrlRoom(null);
  set({ state: null });
}

export function loadTutorials() {
  if (!store.tutorials) send({ t: 'tutorials' });
}

export function startTutorial(lesson: string) {
  tutorialLesson = lesson;
  send({ t: 'tutorial', lesson, name: savedName() || t('tut.learner') });
}

export function tutorialOp(op: 'next' | 'answer' | 'demo' | 'restart', extra: Record<string, unknown> = {}) {
  send({ t: 'tut', op, ...extra });
}

const DONE_KEY = 'hl.tutDone';

export function lessonsDone(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

export function markLessonDone(id: string) {
  const done = lessonsDone();
  done.add(id);
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
  } catch {
    /* storage unavailable */
  }
}

export function useStore(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
  );
}
