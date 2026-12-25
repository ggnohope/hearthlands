import { Fragment, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Bag, Res, StateMsg } from '../../shared/types';
import { t } from '../../shared/i18n';
import { act, kickPlayer } from '../../shared/net';
import Board, { type BoardProps, type Ghost, type PickKind, type Targets } from './Board';
import Dock, { CostIcons, type Mode } from './Dock';
import { usePanels } from './usePanels';
import { useGameAudio } from './useGameAudio';
import { FlyLayer, useRollFx } from './RollFx';
import { CardReveal, useCardFx } from './CardFx';
import { SoundToggles } from '../../shared/Prefs';
import {
  AlchemistDialog, Chooser, DiscardDialog, FishDialog, GameOver, GiveDialog, HandRow, Modal, OffersPanel, PickDialog, playerOptions,
  TakeDialog, TakeProgressDialog, CaravanBidDialog,
  ProgressDiscardDialog, ProgressPickDialog, resOptions, TradeDialog, TwoResDialog, type TradeInit,
} from './Dialogs';
import { BarbarianChip, BarbarianPanel, DicePanel, ImprovementsPanel, LeaderChip, LogChat, LogChip, PlayersPanel, PlayerStrip, RecentLog } from './Panels';
import { useCoarsePointer, useLayout } from '../../shared/useLayout';
import { activeTask, bagText, canAfford, COMMODITIES, COSTS, RESOURCES, TRACKS } from './rules';
import { PLAYER_COLORS } from '../../theme/art';
import { useTheme } from '../../theme';
import { RES } from '../../shared/types';
import Coach from '../tutorial/Coach';
import RobberPick, { type RobberPiece } from './RobberPick';
import { BarbarianHud, Icon, ICONS, ImprovementsHud, LogBrief, Plaques, PlaqueStrip, Tray3D } from './Hud3D';
import RulesQuick from '../rules/RulesQuick';
import { DEFAULTS, MAX_PINS, PANELS, SMALL, setLayout, updatePhone, useLayoutPrefs, type DeskKey, type PanelId, type PhoneLayout } from './layout/store';
import { DeskColumn, DragLabel, useDeskDrag } from './layout/Desk';
import { Grip, PhoneEditor, Tray } from './layout/Phone';

/** The 3D table loads on its own, so 2D tables never download it. */
const Board3D = lazy(() => import('../../board3d/Board3D'));

type Dialog =
  | { k: 'trade'; init?: TradeInit }
  | { k: 'fish' }
  | { k: 'boot' }
  | { k: 'victim'; hex: number; victims: number[] }
  | { k: 'two'; card: string }
  | { k: 'res'; card: string; src: 'dev' | 'progress'; types: Res[] }
  | { k: 'player'; card: string; seats: number[] }
  | { k: 'alchemist' }
  | { k: 'goldBuy' }
  | { k: 'kick'; seat: number };

const PARAMLESS = ['crane', 'irrigation', 'mining', 'roadBuilding', 'warlord', 'saboteur', 'wedding', 'bishop'];
const BOARD_CARDS = ['inventor', 'engineer', 'medicine', 'smith', 'merchant', 'diplomat', 'intrigue'];

export default function GameScreen({ state }: { state: StateMsg }) {
  const g = state.game!;
  const { room, you } = state;
  const colors = room.seats.map((s) => s.color);
  const L = g.legal ?? {};
  const turn = g.turn;
  const me = g.me!;
  const [mode, setMode] = useState<Mode>({ k: 'idle' });
  const d3 = useTheme().dim === '3d';
  const panels = usePanels(d3);
  useGameAudio(g, you);
  const seatNames = room.seats.map((s) => s.name);
  const rollFx = useRollFx(g, you, seatNames);
  const cardFx = useCardFx(g);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [setupShip, setSetupShip] = useState(false);
  const [barbFrom, setBarbFrom] = useState<number | null>(null);
  const [robberPick, setRobberPick] = useState<RobberPiece | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const task = activeTask(g, you);
  const isSea = (h: number) => g.board.hexes[h]?.t === 'sea';
  // Seafarers: a 7 or a Knight may move the robber or the pirate. The piece is chosen first.
  const robberChoice = task?.type === 'robber' && !!task.robber && !!task.pirate
    && (L.robberHexes ?? []).some(isSea) && (L.robberHexes ?? []).some((h) => !isSea(h));
  const pickNeeded = robberChoice && robberPick === null;
  const noTasks = g.pending.length === 0;
  const mainTurn = turn.phase === 'main' && turn.current === you && noTasks;
  const canBuild = mainTurn || (turn.phase === 'specialBuild' && turn.sbCurrent === you && noTasks);
  const name = (s: number) => room.seats[s]?.name ?? '?';
  const idle = () => setMode({ k: 'idle' });

  useEffect(idle, [turn.current, turn.phase, g.pending.length, g.winner]);
  useEffect(() => setRobberPick(null), [task?.type, task?.source, turn.turnNo]);
  // A trade dialog belongs to one turn (offers are cleared and roles change when it ends), and a
  // counter-offer to the offer it answers: once that is taken, withdrawn or declined, close it.
  useEffect(() => setDialog((d) => (d?.k === 'trade' ? null : d)), [turn.current, turn.turnNo]);
  const counterTo = dialog?.k === 'trade' ? dialog.init?.replyTo : undefined;
  useEffect(() => {
    if (counterTo !== undefined && !g.offers.some((o) => o.id === counterTo)) setDialog(null);
  }, [counterTo, g.offers]);
  useEffect(
    () => setBarbFrom(task?.type === 'moveBarbarian' && L.barbFrom?.length === 1 && L.barbFrom[0] === -1 ? -1 : null),
    [task?.type, g.log.length], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // Tutorial: light up the interface elements the guide points at (by data-tut name).
  const tut = state.tutorial;
  const uiFocus = tut?.focus?.ui.join(' ') ?? '';

  // Small screens: panels that don't fit live in a drawer over the board.
  const layout = useLayout();
  const coarse = useCoarsePointer();
  const compact = layout !== 'desk';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerFocus = compact && uiFocus.split(' ').some((u) => u === 'barbarian' || u === 'log' || u.startsWith('improve'));
  const drawer = compact && (drawerOpen || drawerFocus);
  const [seenChat, setSeenChat] = useState(state.chat.length);
  useEffect(() => {
    if (drawer) setSeenChat(state.chat.length);
  }, [drawer, state.chat.length]);
  /** 3D on a big screen: the log is three lines until opened. */
  const [logOpen, setLogOpen] = useState(false);
  useEffect(() => {
    if (logOpen) setSeenChat(state.chat.length);
  }, [logOpen, state.chat.length]);
  const unreadChat = compact || d3 ? state.chat.length - seenChat : 0;
  const scrolledTo = useRef('');
  useEffect(() => {
    const els: Element[] = [];
    for (const name of uiFocus.split(' ').filter(Boolean)) document.querySelectorAll(`[data-tut="${name}"]`).forEach((el) => els.push(el));
    els.forEach((el) => el.classList.add('tut-focus'));
    // On small screens the button may sit off-screen in a scrolling row: bring it into view once.
    if (els.length && scrolledTo.current !== uiFocus) {
      scrolledTo.current = uiFocus;
      els[0].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }
    return () => els.forEach((el) => el.classList.remove('tut-focus'));
  });

  useEffect(() => {
    const mine = (turn.phase !== 'setup' && turn.current === you && turn.phase !== 'over') || !!task;
    document.title = mine ? `● ${t('ui.yourTurn')} | Hearthlands` : 'Hearthlands';
  }, [turn.current, turn.phase, task, you]);

  // ------------------------------------------------------------ targets on the board

  const knightClickables = [
    ...new Set([
      ...(L.activate ?? []),
      ...(L.promote ?? []),
      ...(L.chase ?? []),
      ...Object.entries(L.knightMoves ?? {}).filter(([, m]) => m.move.length + m.displace.length > 0).map(([v]) => Number(v)),
    ]),
  ];

  const baseTargets: Targets = (() => {
    if (g.winner >= 0) return {};
    if (task?.type === 'robber') {
      if (!robberChoice) return { hexes: L.robberHexes };
      return { hexes: pickNeeded ? [] : (L.robberHexes ?? []).filter((h) => isSea(h) === (robberPick === 'pirate')) };
    }
    if (task && L.taskSpots) return { vertices: L.taskSpots };
    if (task && L.taskEdges) return { edges: L.taskEdges };
    if (task && L.taskHexes) return { hexes: L.taskHexes };
    if (task?.type === 'moveBarbarian') {
      return barbFrom === null
        ? { hexes: L.barbFrom?.filter((h) => h >= 0) }
        : { hexes: L.barbTo?.filter((h) => h !== barbFrom), selected: barbFrom >= 0 ? [{ kind: 'hex', id: barbFrom }] : [] };
    }
    if (turn.phase === 'setup' && turn.current === you && noTasks) {
      if (L.setupVertices) return { vertices: L.setupVertices };
      const roads = L.roads ?? [], ships = L.ships ?? [];
      return { edges: setupShip && ships.length ? ships : roads.length ? roads : ships };
    }
    switch (mode.k) {
      case 'build': {
        const list = { road: L.roads, ship: L.ships, bridge: L.bridges, settlement: L.settlements, city: L.cities, wall: L.walls, knight: L.knights }[mode.what];
        return mode.what === 'knight' || mode.what === 'settlement' || mode.what === 'city' || mode.what === 'wall' ? { vertices: list } : { edges: list };
      }
      case 'knight': {
        const sel = [{ kind: 'vertex' as PickKind, id: mode.v }];
        if (mode.moving) {
          const m = L.knightMoves?.[String(mode.v)];
          return { vertices: m ? [...m.move, ...m.displace] : [], selected: sel };
        }
        return { knights: knightClickables, selected: sel };
      }
      case 'ship':
        return { edges: L.shipMoves?.[String(mode.e)] ?? [], selected: [{ kind: 'edge', id: mode.e }] };
      case 'pathKnight':
        return { edges: Object.keys(L.pathKnightMoves?.[String(mode.e)] ?? {}).map(Number), selected: [{ kind: 'edge', id: mode.e }] };
      case 'card':
        return cardTargets(mode);
    }
    const out: Targets = {};
    if (mainTurn && turn.freeRoads > 0) out.edges = [...(L.roads ?? []), ...(L.ships ?? [])];
    if (canBuild && g.ck) out.knights = knightClickables;
    if (mainTurn && L.shipMoves) out.ships = Object.keys(L.shipMoves).map(Number);
    if (mainTurn && L.pathKnightMoves) out.pathKnights = Object.keys(L.pathKnightMoves).map(Number);
    return out;
  })();

  const knightSel = mode.k === 'knight' ? g.pieces.knights.find((k) => k.v === mode.v) : undefined;
  /** Why the selected knight cannot be promoted (the server's rule, explained), or undefined when it can. */
  const promoteWhy = (() => {
    if (!knightSel || L.promote?.includes(knightSel.v)) return undefined;
    if (knightSel.level >= 3) return t('knight.maxLevel');
    if (knightSel.level === 2 && (g.players[you].impr?.[TRACKS.indexOf('politics')] ?? 0) < 3) return t('knight.needFortress');
    if (g.pieces.knights.filter((k) => k.o === you && k.level === knightSel.level + 1).length >= 2) return t('knight.levelFull', { n: knightSel.level + 1 });
    return t('knight.promotedNow');
  })();
  /** A cost tooltip: the price, then what is missing from the hand (or why it cannot be done at all). */
  const costTip = (cost: Bag, why?: string) => {
    const missing = Object.fromEntries(Object.entries(cost).map(([r, n]) => [r, Math.max(0, (n ?? 0) - (me.hand[r as Res] ?? 0))]).filter(([, n]) => n));
    return [t('tip.cost', { list: bagText(cost) }), why ?? (Object.keys(missing).length ? t('tip.missing', { list: bagText(missing) }) : '')]
      .filter(Boolean).join('\n');
  };
  /** What a click on the current targets would leave on the board, for the hover preview. */
  const ghost = ((): Ghost | undefined => {
    if (g.winner >= 0) return undefined;
    if (task) {
      switch (task.type) {
        case 'robber': return { kind: 'robber' };
        case 'metropolis': return { kind: 'metro', track: TRACKS[task.track ?? 0] };
        case 'placeKnight': return { kind: 'knight', level: task.level ?? 1 };
        case 'caravanPlace': return { kind: 'camel' };
        case 'placePathKnight': return { kind: 'pathKnight' };
        case 'moveBarbarian': return barbFrom === null ? undefined : { kind: 'barbarian' };
        case 'pillage': case 'removeKnight': return { kind: 'danger' };
      }
      return undefined;
    }
    if (turn.phase === 'setup' && turn.current === you) {
      if (L.setupVertices) return { kind: 'settlement' };
      const roads = L.roads ?? [], ships = L.ships ?? [];
      return { kind: (setupShip && ships.length) || !roads.length ? 'ship' : 'road' };
    }
    switch (mode.k) {
      case 'build': return { kind: mode.what };
      case 'knight': return mode.moving && knightSel ? { kind: 'knight', level: knightSel.level, active: knightSel.active } : undefined;
      case 'ship': return { kind: 'ship' };
      case 'pathKnight': return { kind: 'pathKnight' };
      case 'card':
        switch (mode.card) {
          case 'engineer': return { kind: 'wall' };
          case 'medicine': return { kind: 'city' };
          case 'smith': return { kind: 'knightUp' };
          case 'merchant': return { kind: 'merchant' };
          case 'diplomat': return mode.step === 0 ? { kind: 'danger' } : { kind: 'road' };
          case 'intrigue': return { kind: 'danger' };
          case 'deserter': return mode.step === 0 ? { kind: 'danger' } : { kind: 'knight', level: (mode.data.level as number) ?? 1 };
        }
        return undefined;
    }
    if (mainTurn && turn.freeRoads > 0) return { kind: 'road' };
    return undefined;
  })();
  const targets: Targets = { ...baseTargets, ghost };

  function cardTargets(m: Extract<Mode, { k: 'card' }>): Targets {
    const d = m.data;
    switch (m.card) {
      case 'inventor':
        return m.step === 0
          ? { hexes: L.inventorHexes }
          : { hexes: L.inventorHexes?.filter((h) => h !== d.hex), selected: [{ kind: 'hex', id: d.hex as number }] };
      case 'engineer': return { vertices: L.walls };
      case 'medicine': return { vertices: L.cities };
      case 'smith': return { vertices: L.promote, selected: ((d.vs as number[]) ?? []).map((id) => ({ kind: 'vertex' as PickKind, id })) };
      case 'merchant': return { hexes: L.merchantHexes };
      case 'diplomat':
        return m.step === 0 ? { edges: L.openRoads } : { edges: L.roads?.filter((e) => e !== d.edge), selected: [{ kind: 'edge', id: d.edge as number }] };
      case 'intrigue': return { vertices: L.intrigue };
      case 'deserter':
        return m.step === 0 ? { vertices: L.deserter } : { vertices: L.knights, selected: [{ kind: 'vertex', id: d.vertex as number }] };
    }
    return {};
  }

  // ------------------------------------------------------------ handlers

  const onPick = (kind: PickKind, id: number) => {
    if (task?.type === 'robber') {
      const victims = L.victims?.[String(id)] ?? [];
      if (task.source === 'bishop' || victims.length <= 1) act({ type: 'robber', hex: id, victim: victims[0] });
      else setDialog({ k: 'victim', hex: id, victims });
      return;
    }
    if (task && L.taskSpots) {
      act({ type: task.type, vertex: id });
      return;
    }
    if (task && L.taskEdges) {
      act({ type: task.type, edge: id });
      return;
    }
    if (task && L.taskHexes) {
      act({ type: task.type, hex: id });
      return;
    }
    if (task?.type === 'moveBarbarian') {
      if (barbFrom === null) setBarbFrom(id);
      else act({ type: 'moveBarbarian', from: barbFrom, to: id });
      return;
    }
    if (turn.phase === 'setup') {
      if (kind === 'vertex') act({ type: 'build', what: turn.setupKind, vertex: id });
      else {
        const isShip = (L.ships ?? []).includes(id) && (setupShip || !(L.roads ?? []).includes(id));
        act({ type: 'build', what: isShip ? 'ship' : 'road', edge: id });
      }
      return;
    }
    switch (mode.k) {
      case 'build':
        act({ type: 'build', what: mode.what, [kind === 'edge' ? 'edge' : 'vertex']: id });
        idle();
        return;
      case 'knight':
        act({ type: 'knight', op: 'move', vertex: mode.v, to: id });
        idle();
        return;
      case 'ship':
        act({ type: 'moveShip', from: mode.e, to: id });
        idle();
        return;
      case 'pathKnight':
        act({ type: 'pathKnight', from: mode.e, to: id });
        idle();
        return;
      case 'card':
        cardPick(mode, id);
        return;
    }
    if (kind === 'edge' && turn.freeRoads > 0) {
      act({ type: 'build', what: (L.roads ?? []).includes(id) ? 'road' : 'ship', edge: id });
    }
  };

  const playProgress = (card: string, params: Record<string, unknown> = {}) => {
    act({ type: 'progress', card, ...params });
    idle();
  };

  function cardPick(m: Extract<Mode, { k: 'card' }>, id: number) {
    const d = m.data;
    switch (m.card) {
      case 'inventor':
        if (m.step === 0) setMode({ ...m, step: 1, data: { hex: id } });
        else playProgress('inventor', { hex: d.hex, hex2: id });
        return;
      case 'engineer':
      case 'medicine':
      case 'intrigue':
        playProgress(m.card, { vertex: id });
        return;
      case 'merchant':
        playProgress('merchant', { hex: id });
        return;
      case 'smith': {
        const vs = (d.vs as number[]) ?? [];
        const next = vs.includes(id) ? vs.filter((v) => v !== id) : [...vs, id];
        if (next.length >= 2) playProgress('smith', { vertices: next });
        else setMode({ ...m, data: { vs: next } });
        return;
      }
      case 'diplomat': {
        if (m.step === 1) {
          playProgress('diplomat', { edge: d.edge, edge2: id });
          return;
        }
        const owner = g.pieces.edges.find((e) => e.e === id)?.o;
        if (owner === you && (L.roads?.length ?? 0) > 0) setMode({ ...m, step: 1, data: { edge: id } });
        else playProgress('diplomat', { edge: id });
        return;
      }
      case 'deserter':
        if (m.step === 0) setMode({ ...m, step: 1, data: { vertex: id } });
        else playProgress('deserter', { vertex: d.vertex, place: id });
        return;
    }
  }

  const onCard = (card: string, src: 'dev' | 'progress') => {
    if (src === 'dev') {
      if (card === 'yearOfPlenty') setDialog({ k: 'two', card });
      else if (card === 'monopoly') setDialog({ k: 'res', card, src, types: RESOURCES });
      else act({ type: 'playDev', card });
      return;
    }
    const others = g.players.filter((p) => p.seat !== you);
    if (PARAMLESS.includes(card)) act({ type: 'progress', card });
    else if (card === 'alchemist') setDialog({ k: 'alchemist' });
    else if (card === 'commercialHarbor' || card === 'resourceMonopoly') setDialog({ k: 'res', card, src, types: RESOURCES });
    else if (card === 'tradeMonopoly') setDialog({ k: 'res', card, src, types: COMMODITIES });
    else if (card === 'merchantFleet') setDialog({ k: 'res', card, src, types: [...RESOURCES, ...COMMODITIES] });
    else if (card === 'masterMerchant')
      setDialog({ k: 'player', card, seats: others.filter((p) => p.vp > g.players[you].vp).map((p) => p.seat) });
    else if (card === 'spy') setDialog({ k: 'player', card, seats: others.filter((p) => (p.progress ?? 0) > 0).map((p) => p.seat) });
    else if (card === 'deserter')
      setDialog({ k: 'player', card, seats: others.filter((p) => g.pieces.knights.some((k) => k.o === p.seat)).map((p) => p.seat) });
    else if (BOARD_CARDS.includes(card)) setMode({ k: 'card', card, step: 0, data: {} });
  };

  const onPiece = (kind: 'knight' | 'ship' | 'pathKnight', id: number) => {
    if (kind === 'knight') setMode({ k: 'knight', v: id });
    else if (kind === 'pathKnight') setMode({ k: 'pathKnight', e: id });
    else setMode({ k: 'ship', e: id });
  };

  // ------------------------------------------------------------ status line

  // Whose move it is when nobody has a choice to make, if they are not here to make it.
  const holder = turn.phase === 'specialBuild' ? turn.sbCurrent ?? turn.current : turn.current;
  const holderSeat = g.winner < 0 && g.pending.length === 0 && holder !== you ? room.seats[holder] : undefined;
  const holderAway = !!holderSeat && !holderSeat.out && !holderSeat.online;
  const isHost = room.host === you && !tut; // a lesson has no one to remove

  const status = (() => {
    if (g.winner >= 0) return t('st.over', { p: name(g.winner) });
    if (task?.type === 'robber') {
      if (robberChoice) return pickNeeded ? t('rp.title') : t(robberPick === 'pirate' ? 'st.pickPirate' : 'st.pickRobber');
      return t(task.pirate && task.robber ? 'dlg.robberPirate' : task.pirate ? 'st.pickPirate' : 'dlg.robber');
    }
    if (task?.type === 'removeKnight') return t('st.removeKnight', { p: name(task.by ?? 0) });
    if (task?.type === 'placeKnight') return t('st.placeKnight', { l: task.level });
    if (task?.type === 'retreat' || task?.type === 'pillage') return t(`st.${task.type}`);
    if (task?.type === 'caravanPlace' || task?.type === 'placePathKnight' || task?.type === 'captureBarbarian') return t(`st.${task.type}`);
    if (task?.type === 'moveBarbarian') return t(barbFrom === null ? 'st.moveBarbarianFrom' : 'st.moveBarbarianTo');
    if (mode.k === 'pathKnight') return t('st.pathKnight');
    if (task?.type === 'metropolis') return t('st.metropolis', { track: t(`track.${['trade', 'politics', 'science'][task.track ?? 0]}`) });
    const waiting = g.pending.filter((p) => p.active && p.player !== you);
    if (!task && waiting.length) {
      const w = waiting[0];
      return t('st.waitTask', { p: name(w.player), task: t(`task.${w.type}`, { n: w.count ?? 1 }) });
    }
    if (mode.k === 'card') {
      if (mode.card === 'smith') return t('dlg.smith');
      if (mode.step === 1) return t(mode.card === 'inventor' ? 'dlg.pickSecond' : mode.card === 'deserter' ? 'dlg.placeKnight' : 'dlg.placeRoad');
      return `${t(`prog.${mode.card}`)}: ${t('dlg.pickTarget')}`;
    }
    if (mode.k !== 'idle' && mode.k !== 'knight') return t('st.pick');
    if (holderSeat?.out) return t('st.outTurn', { p: name(holder) });
    if (holderAway) return t('st.waitOffline', { p: name(holder) });
    const cur = turn.current, isMe = cur === you;
    switch (turn.phase) {
      case 'setup': {
        const what = t(`piece.${turn.setupKind}`);
        if (isMe) return turn.setupStep === 'settlement' ? t('st.setupMe', { what, r: turn.setupRound }) : t('st.setupRoadMe');
        return t('st.setup', { p: name(cur), what: turn.setupStep === 'settlement' ? what : t('piece.road'), r: turn.setupRound });
      }
      case 'roll': return isMe ? t('st.rollMe') : t('st.roll', { p: name(cur) });
      case 'main':
        if (isMe && turn.freeRoads > 0) return t('st.freeRoads', { n: turn.freeRoads });
        return isMe ? t('st.mainMe') : t('st.main', { p: name(cur) });
      case 'specialBuild':
        return turn.sbCurrent === you ? t('st.sbMe') : t('st.sb', { p: name(turn.sbCurrent ?? 0) });
      case 'caravan':
        return t('st.caravan');
    }
    return '';
  })();

  const myColor = colors[you];
  const countdown = useCountdown(room.timers, task ? you : g.pending.find((p) => p.active)?.player);
  const yourMove = g.winner < 0 && (!!task || (turn.current === you && turn.phase !== 'specialBuild') || turn.sbCurrent === you);

  // ------------------------------------------------------------ panels and layout

  const saved = useLayoutPrefs();
  // Lessons point at panels where they are by default, so a tutorial always uses the default layout.
  const prefs = tut ? DEFAULTS : saved;
  const names = room.seats.map((st) => st.name);
  const notes = [
    g.pieces.camelsLeft !== undefined && t('ui.camelsLeft', { n: g.pieces.camelsLeft }),
    g.pieces.barbSupply !== undefined && t('ui.barbLeft', { n: g.pieces.barbSupply }),
    turn.fleet && turn.current === you && t('ui.fleet', { r: t(`res.${turn.fleet}`) }),
    turn.crane && turn.current === you && t('ui.crane'),
  ].filter((x): x is string => !!x);
  /** The line that says what is going on, and what can be done about it. */
  const statusLine = (
    <>
      <span className="status-text">{status}</span>
      {countdown !== null && <span className="countdown">{t('ui.autoIn', { n: countdown })}</span>}
      {robberChoice && !pickNeeded && <button className="mini status-btn" onClick={() => setRobberPick(null)}>{t('rp.change')}</button>}
      {holderAway && isHost && <button className="mini status-btn" onClick={() => setDialog({ k: 'kick', seat: holder })}>{t('ui.kick')}</button>}
    </>
  );
  /** Whose move that is. */
  const litSeat = g.winner >= 0 ? g.winner : task ? you : g.pending.find((p) => p.active)?.player ?? holder;
  const onKick = isHost && g.winner < 0 ? (seat: number) => setDialog({ k: 'kick', seat }) : undefined;
  const improve = { g, colors, names, canBuild, onImprove: (track: number) => act({ type: 'improve', track }) };
  const hud3: Partial<Record<PanelId, ReactNode>> | null = d3
    ? {
      players: <Plaques g={g} room={room} you={you} onKick={onKick} say={compact ? undefined : { seat: litSeat, node: <div className={`status${yourMove ? ' mine' : ''}`} role="status">{statusLine}</div> }} />,
      dice: undefined, // they lie in the tray
      barbarian: g.ck ? <BarbarianHud g={g} /> : undefined,
      improvements: g.ck ? <ImprovementsHud {...improve} /> : undefined,
      ...(compact || logOpen ? {} : { log: <LogBrief g={g} room={room} chat={state.chat} you={you} onOpen={() => setLogOpen(true)} /> }),
    }
    : null;
  const panelNodes: Partial<Record<PanelId, ReactNode>> = {
    players: <PlayersPanel g={g} room={room} you={you} onKick={onKick} />,
    log: <LogChat g={g} room={room} chat={state.chat} you={you} />,
    dice: turn.dice ? <DicePanel g={g} /> : undefined,
    barbarian: g.ck ? <BarbarianPanel g={g} /> : undefined,
    improvements: g.ck ? <ImprovementsPanel {...improve} /> : undefined,
    note: notes.length ? <section className="panel note">{notes.map((n) => <p key={n}>{n}</p>)}</section> : undefined,
    ...hud3,
  };
  const present = new Set<PanelId>(PANELS.filter((id) => panelNodes[id]));
  const deskKey: DeskKey = d3 ? 'desk3' : 'desk';
  const desk = useDeskDrag(prefs, present, deskKey);
  useEffect(() => {
    if (!editing) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setEditing(false);
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [editing]);
  useEffect(() => {
    if (tut) setEditing(false);
  }, [tut]);

  // Desk: two columns. A left column holding only small panels (dice, notes) floats over the board.
  const deskLeft = prefs[deskKey].left.filter((id) => present.has(id));
  const deskRight = prefs[deskKey].right.filter((id) => present.has(id));
  const leftFloats = !editing && !d3 && deskLeft.every((id) => SMALL.has(id));
  const leftColumn = !compact && !leftFloats && (editing || !d3 || deskLeft.length > 0);
  const sideColumn = !compact && (editing || deskRight.length > 0 || !!tut);

  // Phones.
  const phoneKey: 'tall' | 'wide' = layout === 'wide' ? 'wide' : 'tall';
  const phone = prefs[phoneKey];
  const setPhone = (patch: Partial<PhoneLayout>) => setLayout(updatePhone(saved, phoneKey, patch));
  const [liveTray, setLiveTray] = useState<number | null>(null);
  const [liveSide, setLiveSide] = useState<number | null>(null);
  const trayH = layout === 'tall' ? liveTray ?? phone.trayH : 0;
  const sideW = layout === 'wide' ? liveSide ?? phone.sideW : 0;
  const drawerIds = phone.drawer.filter((id) => present.has(id));
  const [drawerTarget, setDrawerTarget] = useState<PanelId | null>(null);
  const openDrawer = (id: PanelId) => {
    setDrawerOpen(true);
    setDrawerTarget(id);
  };
  useEffect(() => {
    if (!drawer || !drawerTarget) return;
    document.querySelector(`[data-drawer="${drawerTarget}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    setDrawerTarget(null);
  }, [drawer, drawerTarget]);
  const pins = phone.pinned.filter((id) => !(d3 && id === 'dice')).slice(0, MAX_PINS).map((id) => {
    switch (id) {
      case 'dice': return panelNodes.dice ? <Fragment key={id}>{panelNodes.dice}</Fragment> : null;
      case 'barbarian': return <BarbarianChip key={id} g={g} onOpen={() => openDrawer('barbarian')} />;
      case 'leader': return <LeaderChip key={id} g={g} room={room} you={you} onOpen={() => openDrawer('players')} />;
      case 'log': return <LogChip key={id} g={g} room={room} onOpen={() => openDrawer('log')} />;
    }
    return null;
  });
  const pinnable = new Set<string>([...(present.has('dice') ? ['dice'] : []), ...(g.ck ? ['barbarian'] : []), 'leader', 'log']);
  const handMini = compact && !tut && phone.handMini && mode.k === 'idle' && turn.phase !== 'setup';

  const board: BoardProps = {
    g, colors, names, targets, onPick, onPiece, coarse, mine: PLAYER_COLORS[colors[you]] ?? '#999', focus: tut?.focus, tight: compact, rollHot: rollFx.hot,
  };
  const gameStyle: Record<string, string | undefined> = compact
    ? { '--tray-h': trayH ? `${trayH}px` : undefined, '--wide-side': sideW ? `${sideW}px` : undefined }
    : (panels.style as Record<string, string | undefined>);

  const rulesBtn = (
    <button className="icon-btn" onClick={() => setRulesOpen(true)} aria-label={t('rules.button')} data-tip={t('rules.button')}>
      <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true">
        <path d="M3 4 Q7 2.5 10 4.5 Q13 2.5 17 4 V16 Q13 14.5 10 16.5 Q7 14.5 3 16 Z M10 4.5 V16.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
      </svg>
      {!compact && <span>{t('rules.button')}</span>}
    </button>
  );
  const customizeBtn = !tut && (
    <button className="icon-btn" aria-pressed={editing} onClick={() => setEditing(!editing)} aria-label={t('lay.customize')} data-tip={t('lay.customize')}>
      <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true">
        <rect x={2.5} y={2.5} width={6} height={15} rx={1.5} fill="none" stroke="currentColor" strokeWidth={1.8} />
        <rect x={11.5} y={2.5} width={6} height={6.5} rx={1.5} fill="none" stroke="currentColor" strokeWidth={1.8} />
        <rect x={11.5} y={11} width={6} height={6.5} rx={1.5} fill="none" stroke="currentColor" strokeWidth={1.8} />
      </svg>
    </button>
  );

  return (
    <div className={`game${d3 ? ' d3' : ''} layout-${layout}${leftColumn ? ' has-left' : ''}${!compact && !sideColumn ? ' no-side' : ''}${tut ? ' tutorial' : ''}${drawer ? ' drawer-open' : ''}${editing ? ' editing' : ''}`}
      style={gameStyle}>
      <header className="topbar">
        {editing && !compact ? (
          <div className="panel layout-bar" role="status">
            <span>{t('lay.hint')}</span>
            <button className="mini" onClick={() => setLayout({ ...saved, [deskKey]: DEFAULTS[deskKey] })}>{t('lay.reset')}</button>
            <button className="mini primary" onClick={() => setEditing(false)}>{t('lay.done')}</button>
          </div>
        ) : (!d3 || compact) && (
          <div className={`status${yourMove ? ' mine' : ''}`} role="status" style={d3 ? { ['--pc' as string]: PLAYER_COLORS[colors[litSeat]] } : undefined}>{statusLine}</div>
        )}
        {!compact && d3 && (
          <button className="icon-btn log-btn" aria-pressed={logOpen} aria-expanded={logOpen} onClick={() => setLogOpen(!logOpen)} aria-label={t(logOpen ? 'hud.closeLog' : 'hud.openLog')} data-tip={t(logOpen ? 'hud.closeLog' : 'hud.openLog')}>
            <Icon d={ICONS.chat} />
            {unreadChat > 0 && <span className="unread">{unreadChat}</span>}
          </button>
        )}
        {!compact && !d3 && <SoundToggles />}
        {!compact && rulesBtn}
        {!compact && d3 && <SoundToggles />}
        {!compact && customizeBtn}
        {compact && (
          <button className={`drawer-btn${drawer ? ' on' : ''}`} aria-expanded={drawer} aria-label={t('ui.more')} onClick={() => setDrawerOpen(!drawer)}>
            <svg viewBox="0 0 20 16" width={20} height={16} aria-hidden="true"><path d="M2 2h16M2 8h16M2 14h16" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" /></svg>
            {g.ck && <span className="drawer-barb" data-tip={t('ui.barbarians')}>{g.ck.barbarian}/{g.ck.steps}</span>}
            {unreadChat > 0 && <span className="unread">{unreadChat}</span>}
          </button>
        )}
      </header>
      {compact && (d3
        ? <PlaqueStrip g={g} room={room} you={you} lit={litSeat} onOpen={() => setDrawerOpen(true)} />
        : <PlayerStrip g={g} room={room} you={you} onOpen={() => setDrawerOpen(true)} />)}
      {leftColumn && (
        <DeskColumn col="left" className="left" ids={deskLeft} panels={panelNodes} editing={editing} drag={desk.drag} onGrip={desk.grip}
          onStep={(id, dir) => desk.step(id, { left: deskLeft, right: deskRight }, dir)} />
      )}
      <main className="table">
        {leftColumn && !editing && <div className="splitter v left-split" data-tip={t('ui.resize')} {...panels.handle('left')} />}
        {sideColumn && !editing && <div className="splitter v side-split" data-tip={t('ui.resize')} {...panels.handle('side')} />}
        {d3 ? (
          <Suspense fallback={<div className="board-wrap b3"><p className="b3-wait" role="status">{t('b3.loading')}</p></div>}>
            <Board3D {...board} />
          </Suspense>
        ) : <Board {...board} />}
        {d3 && compact && <Tray3D g={g} />}
        {rollFx.notice && <div key={rollFx.notice.id} className={`fx-notice ${rollFx.notice.tone}`} role="status">{rollFx.notice.text}</div>}
        {!compact && leftFloats && deskLeft.length > 0 && (
          <div className="float-left">{deskLeft.map((id) => <Fragment key={id}>{panelNodes[id]}</Fragment>)}</div>
        )}
        {compact && (panelNodes.note || pins.some(Boolean)) && (
          <div className="float-left">
            {pins}
            {panelNodes.note}
          </div>
        )}
        {layout === 'wide' && (
          <Grip className="grip-v side-grip" axis="x" dir={-1} label={t('lay.boardSize')} min={240}
            value={() => sideW || (document.querySelector('.game .dock') as HTMLElement | null)?.offsetWidth || 320}
            max={() => Math.round(window.innerWidth * 0.68)}
            onChange={(v, done) => { if (done) { setLiveSide(null); setPhone({ sideW: v }); } else setLiveSide(v); }}
            onReset={() => { setLiveSide(null); setPhone({ sideW: 0 }); }} />
        )}
        {g.offers.length > 0 && <OffersPanel g={g} room={room} you={you} onCounter={(init) => setDialog({ k: 'trade', init })} />}
        {pickNeeded && <RobberPick onPick={setRobberPick} />}
        {mode.k === 'knight' && knightSel && !mode.moving && (
          <div className="panel context">
            <p><b>{t('dlg.knight', { l: knightSel.level })}</b></p>
            <div className="context-actions">
              {L.activate?.includes(mode.v) && (
                <button className="cost-btn" disabled={!canAfford(me.hand, COSTS.activate)} data-tip={costTip(COSTS.activate)}
                  onClick={() => { act({ type: 'knight', op: 'activate', vertex: mode.v }); idle(); }}>
                  {t('act.activate')} <CostIcons cost={COSTS.activate} />
                </button>
              )}
              {canBuild && knightSel.o === you && (
                <button className="cost-btn" disabled={!!promoteWhy || !canAfford(me.hand, COSTS.promote)} data-tip={costTip(COSTS.promote, promoteWhy)}
                  onClick={() => { act({ type: 'knight', op: 'promote', vertex: mode.v }); idle(); }}>
                  {t('act.promote')} <CostIcons cost={COSTS.promote} />
                </button>
              )}
              {(() => {
                const m = L.knightMoves?.[String(mode.v)];
                return m && m.move.length + m.displace.length > 0 ? <button onClick={() => setMode({ ...mode, moving: true })}>{t('act.move')}</button> : null;
              })()}
              {L.chase?.includes(mode.v) && (
                <button onClick={() => { act({ type: 'knight', op: 'chase', vertex: mode.v }); idle(); }}>{t('act.chase')}</button>
              )}
              <button onClick={idle}>{t('act.cancel')}</button>
            </div>
            {canBuild && promoteWhy && <p className="context-why">{promoteWhy}</p>}
          </div>
        )}
        {task && L.taskSkip && (
          <div className="panel context">
            <div className="context-actions">
              <button onClick={() => act({ type: task.type })}>{t('act.skip')}</button>
            </div>
          </div>
        )}
        {mode.k === 'card' && (
          <div className="panel context">
            <p><b>{t(`prog.${mode.card}`)}</b> {t(`progd.${mode.card}`)}</p>
            <div className="context-actions">
              {mode.card === 'smith' && ((mode.data.vs as number[]) ?? []).length === 1 && (
                <button className="primary" onClick={() => playProgress('smith', { vertices: mode.data.vs })}>{t('act.done')}</button>
              )}
              {mode.step === 1 && mode.card === 'diplomat' && (
                <button onClick={() => playProgress('diplomat', { edge: mode.data.edge })}>{t('act.skip')}</button>
              )}
              {mode.step === 1 && mode.card === 'deserter' && (
                <button onClick={() => playProgress('deserter', { vertex: mode.data.vertex })}>{t('act.skip')}</button>
              )}
              <button onClick={idle}>{t('act.cancel')}</button>
            </div>
          </div>
        )}
      </main>
      {layout === 'tall' && (
        <Grip className="grip-h board-grip" axis="y" dir={-1} label={t('lay.boardSize')} min={140} snapZero={70}
          value={() => trayH}
          max={() => Math.max(0, ((document.querySelector('.game .table') as HTMLElement | null)?.offsetHeight ?? 0) + trayH - 190)}
          onChange={(v, done) => { if (done) { setLiveTray(null); setPhone({ trayH: v }); } else setLiveTray(v); }}
          onReset={() => { setLiveTray(null); setPhone({ trayH: 0 }); }} />
      )}
      {layout === 'tall' && trayH > 0 && drawerIds.length > 0 && (
        <Tray ids={drawerIds} tab={phone.tab} panels={panelNodes} onTab={(id) => setPhone({ tab: id })} />
      )}
      {/* Sideways, the room above the hand (the guide's place in a lesson) shows the latest log lines; folding the hand shows more. */}
      {layout === 'wide' && !tut && <RecentLog g={g} room={room} onOpen={() => openDrawer('log')} />}
      {sideColumn && (
        <DeskColumn col="right" className="side" ids={deskRight} panels={panelNodes} editing={editing} drag={desk.drag} onGrip={desk.grip}
          onStep={(id, dir) => desk.step(id, { left: deskLeft, right: deskRight }, dir)}
          head={tut && <Coach tut={tut} />}
          after={(id, last) => (id === 'players' && !last ? <div className="splitter h players-split" data-tip={t('ui.resize')} {...panels.handle('players')} /> : null)} />
      )}
      {compact && drawer && (
        <div className="drawer" role="dialog" aria-label={t('ui.more')}>
          <div className="drawer-head">
            <SoundToggles />
            <span className="drawer-tools">
              {rulesBtn}
              {customizeBtn}
              <button className="mini" onClick={() => setDrawerOpen(false)} disabled={drawerFocus && !drawerOpen}>{t('ui.close')}</button>
            </span>
          </div>
          {editing && (
            <PhoneEditor pinned={phone.pinned} unseen={d3 ? 'dice' : undefined} drawer={phone.drawer} present={new Set<string>([...present, ...pinnable])}
              onPins={(p) => setPhone({ pinned: p })} onOrder={(d) => setPhone({ drawer: d })}
              onReset={() => setLayout(updatePhone(saved, phoneKey, DEFAULTS[phoneKey]))} onDone={() => setEditing(false)} />
          )}
          {drawerIds.map((id) => <div key={id} className="drawer-slot" data-drawer={id}>{panelNodes[id]}</div>)}
        </div>
      )}
      {compact && tut && <Coach tut={tut} />}
      <Dock
        g={g}
        you={you}
        color={myColor}
        mode={mode}
        setMode={setMode}
        onCard={onCard}
        openTrade={() => setDialog({ k: 'trade' })}
        openFish={() => setDialog({ k: 'fish' })}
        openBoot={() => setDialog({ k: 'boot' })}
        openGoldBuy={() => setDialog({ k: 'goldBuy' })}
        setupShip={setupShip}
        setSetupShip={setSetupShip}
        held={rollFx.held}
        d3={d3}
        tray={d3 && !compact}
        pocket={d3 && compact && !tut}
        heldCards={cardFx.held}
        mini={handMini}
        onFold={compact && !tut ? (m) => setPhone({ handMini: m }) : undefined}
      />
      <FlyLayer flights={rollFx.flights} onLand={rollFx.landed} />
      {cardFx.current && <CardReveal key={cardFx.current.id} note={cardFx.current} you={you} names={seatNames} onDone={cardFx.done} />}
      <DragLabel drag={desk.drag} />
      <div className="sr-only" aria-live="polite">{desk.said}</div>
      {rulesOpen && <RulesQuick settings={room.settings} players={g.players.length} onClose={() => setRulesOpen(false)} />}

      {task?.type === 'discard' && <DiscardDialog key={`d${g.log.length}`} g={g} count={task.count!} />}
      {task?.type === 'pick' && <PickDialog key={`p${g.log.length}`} g={g} count={task.count!} reason={task.reason} />}
      {task?.type === 'progressPick' && <ProgressPickDialog g={g} />}
      {task?.type === 'progressDiscard' && <ProgressDiscardDialog g={g} />}
      {task?.type === 'give' && <GiveDialog key={`g${g.log.length}`} g={g} room={room} task={task} />}
      {task?.type === 'take' && <TakeDialog key={`t${g.log.length}`} g={g} room={room} task={task} />}
      {task?.type === 'takeProgress' && <TakeProgressDialog room={room} task={task} />}
      {task?.type === 'caravanBid' && <CaravanBidDialog key={`cb${g.log.length}`} g={g} room={room} />}
      {task?.type === 'steal' && (
        <Chooser title={t('dlg.steal')} options={playerOptions(room, L.stealTargets ?? [])}
          onPick={(id) => act({ type: 'steal', victim: id })} />
      )}
      {dialog?.k === 'goldBuy' && (
        <Chooser title={t('act.goldBuy')} hint={t('ui.goldBuysLeft', { n: 2 - turn.goldBuys })} top={<HandRow g={g} />} options={resOptions(RESOURCES)}
          onClose={() => setDialog(null)}
          onPick={(id) => { act({ type: 'goldBuy', res: RESOURCES.indexOf(id as Res) }); setDialog(null); }} />
      )}
      {g.winner >= 0 && !tut && <GameOver g={g} room={room} you={you} />}

      {dialog?.k === 'trade' && turn.phase === 'main' && noTasks && (
        <TradeDialog g={g} room={room} you={you} init={dialog.init} onClose={() => setDialog(null)} />
      )}
      {dialog?.k === 'fish' && <FishDialog g={g} room={room} onClose={() => setDialog(null)} onRoad={idle} />}
      {dialog?.k === 'kick' && (
        <Modal title={t('ui.kickTitle', { p: name(dialog.seat) })} onClose={() => setDialog(null)}>
          <p>{t('ui.kickGame', { p: name(dialog.seat) })}</p>
          <div className="modal-actions">
            <button onClick={() => setDialog(null)}>{t('act.cancel')}</button>
            <button className="primary" onClick={() => { kickPlayer(dialog.seat); setDialog(null); }}>{t('ui.kick')}</button>
          </div>
        </Modal>
      )}
      {dialog?.k === 'boot' && (
        <Chooser title={t('act.giveBoot')} onClose={() => setDialog(null)}
          options={playerOptions(room, g.players.filter((p) => p.seat !== you && p.vp >= g.players[you].vp).map((p) => p.seat))}
          onPick={(id) => { act({ type: 'giveBoot', to: id }); setDialog(null); }} />
      )}
      {dialog?.k === 'victim' && (
        <Chooser title={t('dlg.victim')} options={playerOptions(room, dialog.victims)} onClose={() => setDialog(null)}
          onPick={(id) => { act({ type: 'robber', hex: dialog.hex, victim: id }); setDialog(null); }} />
      )}
      {dialog?.k === 'two' && (
        <TwoResDialog g={g} onClose={() => setDialog(null)} onDone={(res) => { act({ type: 'playDev', card: dialog.card, res }); setDialog(null); }} />
      )}
      {dialog?.k === 'res' && (
        <Chooser title={t(dialog.src === 'dev' ? `dev.${dialog.card}` : `prog.${dialog.card}`)} hint={t('dlg.chooseRes')}
          top={<HandRow g={g} />} options={resOptions(dialog.types)} onClose={() => setDialog(null)}
          onPick={(id) => {
            const res = RES.indexOf(id as Res);
            act(dialog.src === 'dev' ? { type: 'playDev', card: dialog.card, res } : { type: 'progress', card: dialog.card, res });
            setDialog(null);
          }} />
      )}
      {dialog?.k === 'player' && (
        <Chooser title={t(`prog.${dialog.card}`)} hint={t('dlg.choosePlayer')} options={playerOptions(room, dialog.seats)}
          onClose={() => setDialog(null)} onPick={(id) => { act({ type: 'progress', card: dialog.card, player: id }); setDialog(null); }} />
      )}
      {dialog?.k === 'alchemist' && (
        <AlchemistDialog onClose={() => setDialog(null)} onDone={(red, yellow) => { act({ type: 'progress', card: 'alchemist', red, yellow }); setDialog(null); }} />
      )}
    </div>
  );
}

/** Seconds left before the server picks for the given seat, counting down locally between updates. */
function useCountdown(timers: Record<string, number> | undefined, seat: number | undefined): number | null {
  const start = seat === undefined ? undefined : timers?.[String(seat)];
  const [left, setLeft] = useState<number | null>(start ?? null);
  const since = useRef(Date.now());
  useEffect(() => {
    since.current = Date.now();
    setLeft(start ?? null);
    if (start === undefined) return;
    const id = setInterval(() => setLeft(Math.max(0, start - Math.floor((Date.now() - since.current) / 1000))), 1000);
    return () => clearInterval(id);
  }, [start, timers]);
  return left;
}
