import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { BoardProps } from '../features/game/Board';
import { describe, harborAt, harborText, oddsOf, tilesAround, useTokenSwap, yields, yieldText } from '../features/game/boardInfo';
import { reducedMotion } from '../features/game/RollFx';
import { t } from '../shared/i18n';
import { ResIcon } from '../theme/art';
import { Engine, type Feature, type Hit } from './engine';
import { refuse3D, startTier, useQuality } from './quality';
import './board3d.css';

/**
 * The table in 3D. Takes the same props as the 2D Board and calls the same handlers, so nothing above it knows
 * which one is shown. The picture fills the window behind the panels; the board is fitted to the space they leave.
 */

const LONG_PRESS = 450;
const sameF = (a: Feature | null | undefined, b: Feature | null | undefined) => !!a && !!b && a.kind === b.kind && a.id === b.id;

export default function Board3D(props: BoardProps) {
  const { g, colors, mine, names, targets, onPick, onPiece, focus, coarse, tight, rollHot } = props;
  const me = g.me?.seat ?? 0;
  const wrap = useRef<HTMLDivElement>(null),
    stage = useRef<HTMLDivElement>(null),
    anchors = useRef<HTMLDivElement>(null),
    keys = useRef<HTMLDivElement>(null),
    card = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [life, setLife] = useState(0);
  const [ready, setReady] = useState(false);
  const quality = useQuality();
  const swap = useTokenSwap(g.board.hexes);
  const adj = useMemo(() => tilesAround(g.board), [g.board]);

  /** Target under the pointer (or the keyboard); on touch, the one tapped first and waiting to be confirmed. */
  const [hover, setHover] = useState<Hit | null>(null);
  const [asked, setAsked] = useState(false);
  const [info, setInfo] = useState<{ x: number; y: number; f: Feature } | null>(null);
  const infoTimer = useRef(0);

  // ------------------------------------------------------------------ the engine

  useEffect(() => {
    // A canvas of its own for every start: one whose graphics context was given up cannot be used again.
    const el = document.createElement('canvas');
    el.className = 'b3-canvas';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', t('b3.board'));
    let e: Engine;
    try {
      e = new Engine(el, startTier(), reducedMotion());
    } catch {
      refuse3D();
      return;
    }
    stage.current!.prepend(el);
    engine.current = e;
    e.onDraw = () => {
      setReady(true);
      lay();
    };
    e.trayRect = () => {
      const box = document.querySelector('[data-tray]'),
        r = box?.getBoundingClientRect();
      return box && r?.width && getComputedStyle(box).visibility !== 'hidden' ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
    };
    const measure = () => {
      const w = wrap.current?.getBoundingClientRect(),
        s = stage.current?.getBoundingClientRect();
      if (!w || !s || !s.width) return;
      e.size(s.width, s.height);
      e.setFrame(w.left, w.top, w.width, w.height);
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(wrap.current!);
    seen.observe(stage.current!);
    // The browser may take the graphics card away (sleep, another tab): start again once it can be had back.
    const lost = (ev: Event) => {
      ev.preventDefault();
      setLife((n) => n + 1);
    };
    el.addEventListener('webglcontextlost', lost);
    const wheel = (ev: WheelEvent) => {
      ev.preventDefault();
      hideInfo();
      e.zoom(Math.exp(-Math.sign(ev.deltaY) * Math.min(0.14, Math.abs(ev.deltaY) * 0.0018 + 0.03)), ev.clientX, ev.clientY);
    };
    const st = stage.current!;
    st.addEventListener('wheel', wheel, { passive: false });
    void e.start().catch(() => refuse3D());
    return () => {
      seen.disconnect();
      st.removeEventListener('wheel', wheel);
      el.removeEventListener('webglcontextlost', lost);
      window.clearTimeout(infoTimer.current);
      e.dispose();
      el.remove();
      engine.current = null;
    };
  }, [life]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => engine.current?.setTier(startTier()), [quality]);

  const roll = useMemo(() => [...g.log].reverse().find((e) => e.k === 'rolled')?.id ?? 0, [g.log]);
  const sum = g.turn.dice && g.turn.phase === 'main' ? g.turn.dice[0] + g.turn.dice[1] : 0;
  useEffect(() => {
    engine.current?.set({
      g,
      colors,
      me: colors[me],
      mine,
      targets,
      focus,
      flash: rollHot ? { hexes: rollHot.hexes, blocked: rollHot.blocked } : null,
      sum,
      swap,
      hover,
      dice: { key: `${roll}:${g.turn.dice?.join() ?? ''}`, values: g.turn.dice, event: g.turn.eventDie },
    });
  }, [g, colors, me, mine, targets, focus, rollHot, sum, swap, hover, roll, life]);

  // ------------------------------------------------------------------ what the page lays over the picture

  const list = useMemo(() => {
    const out: Hit[] = [];
    targets.vertices?.forEach((id) => out.push({ kind: 'vertex', id }));
    targets.edges?.forEach((id) => out.push({ kind: 'edge', id }));
    targets.hexes?.forEach((id) => out.push({ kind: 'hex', id }));
    targets.knights?.forEach((id) => out.push({ kind: 'vertex', id, piece: 'knight' }));
    targets.ships?.forEach((id) => out.push({ kind: 'edge', id, piece: 'ship' }));
    targets.pathKnights?.forEach((id) => out.push({ kind: 'edge', id, piece: 'pathKnight' }));
    return out;
  }, [targets]);
  const listRef = useRef(list);
  listRef.current = list;
  const hoverRef = useRef(hover);
  hoverRef.current = hover;

  /** Moves the anchors, the keyboard targets and the preview card to where the camera now shows their spots. */
  const lay = () => {
    const e = engine.current;
    if (!e) return;
    const put = (el: HTMLElement | null | undefined, p: [number, number] | null) => {
      if (el && p) el.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`;
    };
    anchors.current?.querySelectorAll<HTMLElement>('[data-hex]').forEach((el) => put(el, e.hexScreen(Number(el.dataset.hex))));
    if (keys.current) listRef.current.forEach((h, i) => put(keys.current!.children[i] as HTMLElement, e.place(h)));
    const h = hoverRef.current,
      c = card.current;
    if (h && c) {
      const p = e.place(h, 0.2),
        w = wrap.current!.getBoundingClientRect();
      if (p) {
        const half = c.offsetWidth / 2 + 8,
          x = Math.min(w.right - half, Math.max(w.left + half, p[0])),
          above = p[1] - e.tilePx * 0.42 - c.offsetHeight > w.top;
        c.style.transform = `translate(${x.toFixed(1)}px, ${(above ? p[1] - e.tilePx * 0.42 : p[1] + e.tilePx * 0.3).toFixed(1)}px) translate(-50%, ${above ? '-100%' : '0'})`;
      }
    }
  };
  useEffect(lay);

  // A target that is gone (built, or the turn moved on) cannot stay chosen.
  const alive = hover && list.some((h) => sameF(h, hover) && h.piece === hover.piece);
  useEffect(() => {
    if (hover && !alive) {
      setHover(null);
      setAsked(false);
    }
  }, [alive, hover]);

  // Small screens: come closer to a handful of corners, and go back when they are gone.
  const near = tight && (targets.vertices?.length ?? 0) > 0 && targets.vertices!.length <= 8 ? targets.vertices!.join() : '';
  const wasNear = useRef(false);
  useEffect(() => {
    if (near) engine.current?.focusOn(near.split(',').map(Number), 1.5);
    else if (wasNear.current) engine.current?.home();
    wasNear.current = !!near;
  }, [near]);

  // ------------------------------------------------------------------ pointer

  const act = (h: Hit) => {
    setHover(null);
    setAsked(false);
    if (h.piece) onPiece(h.piece, h.id);
    else onPick(h.kind, h.id);
  };
  const hideInfo = () => {
    window.clearTimeout(infoTimer.current);
    setInfo(null);
  };
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; moved: boolean; pan: boolean } | null>(null);
  const pinch = useRef<{ d: number; x: number; y: number } | null>(null);
  const pressed = useRef(false);
  const downAt = useRef(0);

  const onDown = (e: PointerEvent) => {
    hideInfo();
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pressed.current = false;
    downAt.current = e.timeStamp;
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      drag.current = null;
      return;
    }
    drag.current = { x: e.clientX, y: e.clientY, moved: false, pan: e.button !== 0 || e.shiftKey };
    if (e.pointerType === 'touch') {
      const [x, y] = [e.clientX, e.clientY];
      // Long press: show what is under the finger instead of acting on it.
      infoTimer.current = window.setTimeout(() => {
        const f = drag.current && !drag.current.moved && engine.current?.featureAt(x, y);
        if (f) {
          pressed.current = true;
          setInfo({ x, y, f });
        }
      }, LONG_PRESS);
    }
  };
  const onMove = (e: PointerEvent) => {
    const en = engine.current;
    if (!en) return;
    if (pts.current.has(e.pointerId)) pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pz = pinch.current;
    if (pz && pts.current.size >= 2) {
      const [a, b] = [...pts.current.values()],
        d = Math.hypot(a.x - b.x, a.y - b.y),
        x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2;
      if (pz.d > 0 && d > 0) en.zoom(d / pz.d, x, y);
      en.pan(x - pz.x, y - pz.y);
      pinch.current = { d, x, y };
      return;
    }
    const dr = drag.current;
    if (dr) {
      if (pressed.current) return;
      const dx = e.clientX - dr.x,
        dy = e.clientY - dr.y;
      if (!dr.moved) {
        if (Math.hypot(dx, dy) < 6) return;
        dr.moved = true;
        stage.current?.setPointerCapture(e.pointerId);
        hideInfo();
      }
      dr.x = e.clientX;
      dr.y = e.clientY;
      if (dr.pan) en.pan(dx, dy);
      else en.rotate(dx * 0.3, dy * 0.22);
      return;
    }
    // A mouse lying still must not take away what a finger has just chosen.
    if (e.pointerType === 'touch' || asked) return;
    const h = en.hit(e.clientX, e.clientY, !!coarse);
    if (!(sameF(h, hover) && h?.piece === hover?.piece) && (h || hover)) setHover(h);
    if (stage.current) stage.current.style.cursor = h ? 'pointer' : '';
    // Rest the pointer anywhere to read what is there; a build preview already says it.
    const f = h && !h.piece && preview(h) ? null : en.featureAt(e.clientX, e.clientY);
    if (sameF(f, info?.f)) return;
    window.clearTimeout(infoTimer.current);
    if (info) setInfo(null);
    if (f) {
      const [x, y] = [e.clientX, e.clientY];
      infoTimer.current = window.setTimeout(() => setInfo({ x, y, f }), 420);
    }
  };
  const onUp = (e: PointerEvent) => {
    pts.current.delete(e.pointerId);
    if (e.pointerType === 'touch' && !pressed.current) window.clearTimeout(infoTimer.current);
    if (pinch.current) {
      if (pts.current.size < 2) pinch.current = null;
      drag.current = null;
      return;
    }
    // A busy moment can let the long press go off before the finger's quick lift is heard of: that was a tap.
    if (pressed.current && e.timeStamp - downAt.current < LONG_PRESS) {
      pressed.current = false;
      hideInfo();
    }
    const dr = drag.current;
    drag.current = null;
    if (!dr || dr.moved || dr.pan || pressed.current || e.type === 'pointercancel') return;
    const h = engine.current?.hit(e.clientX, e.clientY, !!coarse) ?? null;
    if (!h) {
      if (asked) {
        setHover(null);
        setAsked(false);
      }
      return;
    }
    // A finger hides what it points at: the first tap shows what would happen, the second (or the button) does it.
    if (e.pointerType === 'touch' && !h.piece && targets.ghost && !(asked && sameF(h, hover))) {
      setHover(h);
      setAsked(true);
      return;
    }
    act(h);
  };
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    hideInfo();
    if (!drag.current && !asked) setHover(null);
  };

  // ------------------------------------------------------------------ words

  const gh = targets.ghost;
  /** What building here brings, shown while the spot is under the pointer. */
  const preview = (h: Hit) => {
    if (h.kind !== 'vertex' || h.piece || (gh?.kind !== 'settlement' && gh?.kind !== 'city')) return null;
    const y = yields(g, adj, h.id),
      hb = harborAt(g, h.id);
    return { title: t(`b3.new.${gh.kind}`), y, odds: oddsOf(y), harbor: hb ? harborText(hb.type) : null };
  };
  const pv = hover && preview(hover);
  const label = (h: Hit) => {
    if (h.kind === 'hex') {
      const d = describe(g, names, adj, h);
      return d ? [d.title, ...d.lines.filter(Boolean)].join(', ') : t('terrain.sea');
    }
    const d = describe(g, names, adj, h);
    const near =
      h.kind === 'edge'
        ? g.board.hexes
            .filter((x) => {
              const e = g.board.edges[h.id],
                a = g.board.vertices[e.a],
                b = g.board.vertices[e.b];
              return x.n > 0 && Math.hypot(x.x - (a.x + b.x) / 2, x.y - (a.y + b.y) / 2) < 0.95;
            })
            .map((x) => `${x.n} ${t(`terrain.${x.t}`)}`)
            .join(', ')
        : yieldText(g, adj, h.id);
    return [d?.title ?? t('insp.spot'), near].filter(Boolean).join(': ');
  };
  const infoCard = (() => {
    if (!info || pv) return null;
    const d = describe(g, names, adj, info.f);
    if (!d) return null;
    const flipX = info.x > window.innerWidth - 270,
      flipY = info.y > window.innerHeight - 150;
    return (
      <div
        className="tip board-tip"
        role="tooltip"
        style={{
          left: info.x,
          top: info.y,
          transform: `translate(${flipX ? 'calc(-100% - 14px)' : '14px'}, ${flipY ? 'calc(-100% - 14px)' : '14px'})`,
        }}
      >
        <b>{d.title}</b>
        {d.lines.filter(Boolean).map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
    );
  })();
  const what = gh ? t(`b3.do.${gh.kind}`) : '';

  return (
    <div className="board-wrap b3" ref={wrap}>
      <div
        ref={stage}
        className={`b3-stage${ready ? ' ready' : ''}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onLeave}
        onContextMenu={(e) => e.preventDefault()}
      >
        {!ready && (
          <p className="b3-wait" role="status">
            {t('b3.loading')}
          </p>
        )}
        {rollHot && (
          <div className="roll-fx" ref={anchors} key={rollHot.key} aria-hidden="true">
            {rollHot.hexes.map((id) => (
              <i key={id} data-hex={id} />
            ))}
          </div>
        )}
        {/* The same targets for the keyboard and for screen readers. */}
        <div className="b3-keys" ref={keys} role="group" aria-label={t('b3.targets')}>
          {list.map((h) => (
            <button
              key={`${h.piece ?? h.kind}${h.id}`}
              data-target={`${h.piece ?? h.kind}-${h.id}`}
              aria-label={label(h)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setHover(h)}
              onBlur={() => setHover((x) => (sameF(x, h) && !asked ? null : x))}
              onClick={() => act(h)}
            />
          ))}
        </div>
        {pv && (
          <div className="b3-card" ref={card}>
            <b>{pv.title}</b>
            <em>{t('b3.point')}</em>
            {pv.y.map((y, i) => (
              <span key={i} className="b3-yield">
                <i className={y.n === 6 || y.n === 8 ? 'red' : ''}>{y.n}</i>
                <ResIcon r={y.res} size={24} />
              </span>
            ))}
            {pv.odds > 0 && <span className="b3-odds">{t('b3.odds', { n: pv.odds })}</span>}
            {pv.harbor && <span className="b3-odds">{pv.harbor}</span>}
          </div>
        )}
        {infoCard}
      </div>
      {asked && hover && (
        <div className="b3-ask" role="group">
          <button
            onClick={() => {
              setHover(null);
              setAsked(false);
            }}
          >
            {t('act.cancel')}
          </button>
          <button className="primary" onClick={() => act(hover)}>
            {what || t('act.done')}
          </button>
        </div>
      )}
      <div className="zoom">
        <button onClick={() => engine.current?.zoom(1.25)} aria-label={t('act.zoomIn')} data-tip={t('act.zoomIn')}>
          <Glyph d="M12 5 V19 M5 12 H19" />
        </button>
        <button onClick={() => engine.current?.zoom(1 / 1.25)} aria-label={t('act.zoomOut')} data-tip={t('act.zoomOut')}>
          <Glyph d="M5 12 H19" />
        </button>
        <button onClick={() => engine.current?.top()} aria-label={t('b3.top')} data-tip={t('b3.top')}>
          <Glyph d="M12 3.5 L19.5 7.8 V16.2 L12 20.5 L4.5 16.2 V7.8 Z" />
        </button>
        <button onClick={() => engine.current?.home()} aria-label={t('b3.home')} data-tip={t('b3.home')}>
          <Glyph d="M5 12 A7 7 0 1 1 7.5 17.4 M5 7.5 V12 H9.5" />
        </button>
      </div>
    </div>
  );
}

const Glyph = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 24 24"
    width={22}
    height={22}
    fill="none"
    stroke="currentColor"
    strokeWidth={2.2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
