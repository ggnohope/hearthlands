import { useSyncExternalStore } from 'react';
import type { ModeJ, StateMsg } from './types';
import { t } from './i18n';
import { preferredTheme } from '../theme';

interface Store {
  connected: boolean;
  state: StateMsg | null;
  error: { code: string; id: number } | null;
  /** Tutorial catalog, once asked for. */
  tutorials: ModeJ[] | null;
}

const TOKENS_KEY = 'hl.tokens';
let store: Store = { connected: false, state: null, error: null, tutorials: null };
let tutorialLesson: string | null = null;
const listeners = new Set<() => void>();
let ws: WebSocket | null = null;
let retry = 0;
let errorSeq = 0;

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
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws`);
  ws.onopen = () => {
    retry = 0;
    set({ connected: true });
    const code = roomFromUrl();
    const token = code ? tokens()[code] : null;
    if (code && token) send({ t: 'join', code, token });
    // A tutorial lives only on its connection: start the lesson again after a reconnect.
    else if (tutorialLesson) startTutorial(tutorialLesson);
  };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.t === 'joined') {
      saveToken(msg.code, msg.token);
      setUrlRoom(msg.code);
    } else if (msg.t === 'state') {
      set({ state: msg });
    } else if (msg.t === 'tutorials') {
      set({ tutorials: msg.modes });
    } else if (msg.t === 'error') {
      if (msg.code === 'no_room' || msg.code === 'game_started' || msg.code === 'room_full') {
        const code = roomFromUrl();
        if (code && !store.state) saveToken(code, null);
      }
      set({ error: { code: msg.code, id: ++errorSeq } });
    }
  };
  ws.onclose = () => {
    set({ connected: false });
    const delay = Math.min(8000, 500 * 2 ** retry++);
    setTimeout(connect, delay);
  };
}

setInterval(() => send({ t: 'ping' }), 20000);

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
  send({ t: 'tutorial', lesson, name: savedName() || t('tut.learner'), theme: preferredTheme().id });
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
