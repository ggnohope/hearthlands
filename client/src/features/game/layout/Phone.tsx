import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { t } from '../../../shared/i18n';
import { MAX_PINS, PINNABLE, type PanelId, type PinId } from './store';

/**
 * A grip that resizes along one axis on touch and mouse: drag to change, double-tap (or
 * double-click) to reset. `value` is the size it controls; `dir` says whether dragging towards
 * larger coordinates grows (1) or shrinks (-1) it.
 */
export function Grip({ axis, dir, value, min, max, snapZero, onChange, onReset, className, label }: {
  axis: 'x' | 'y';
  dir: 1 | -1;
  value: () => number;
  min: number;
  max: () => number;
  /** Below this the size snaps to 0 (for a tray that can be closed by dragging it away). */
  snapZero?: number;
  onChange: (v: number, done: boolean) => void;
  onReset: () => void;
  className: string;
  label: string;
}) {
  const lastTap = useRef(0);
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    el.classList.add('dragging');
    const start = axis === 'x' ? e.clientX : e.clientY;
    const from = value();
    let moved = false;
    let v = from;
    const move = (ev: PointerEvent) => {
      const d = (axis === 'x' ? ev.clientX : ev.clientY) - start;
      if (Math.abs(d) > 4) moved = true;
      v = Math.round(Math.min(max(), Math.max(snapZero ? 0 : min, from + dir * d)));
      if (snapZero && v < snapZero) v = 0;
      else if (snapZero && v < min) v = min;
      onChange(v, false);
    };
    const up = () => {
      el.classList.remove('dragging');
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (moved) onChange(v, true);
      else {
        const now = Date.now();
        if (now - lastTap.current < 350) onReset();
        lastTap.current = now;
      }
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  return (
    <div className={`grip ${className}`} role="separator" aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'} aria-label={label}
      data-tip={label} onPointerDown={down} onKeyDown={(e) => {
        const k = e.key;
        const growKeys = axis === 'x' ? (dir > 0 ? 'ArrowRight' : 'ArrowLeft') : dir > 0 ? 'ArrowDown' : 'ArrowUp';
        const shrinkKeys = axis === 'x' ? (dir > 0 ? 'ArrowLeft' : 'ArrowRight') : dir > 0 ? 'ArrowUp' : 'ArrowDown';
        if (k !== growKeys && k !== shrinkKeys && k !== 'Home') return;
        e.preventDefault();
        if (k === 'Home') return onReset();
        const v = Math.min(max(), Math.max(snapZero ? 0 : min, value() + (k === growKeys ? 40 : -40)));
        onChange(snapZero && v < snapZero ? 0 : v, true);
      }} tabIndex={0}>
      <i />
    </div>
  );
}

/** Upright phones: panels under the board, one at a time behind tabs, shown when the board is dragged smaller. */
export function Tray({ ids, tab, panels, onTab }: { ids: PanelId[]; tab: PanelId; panels: Partial<Record<PanelId, ReactNode>>; onTab: (id: PanelId) => void }) {
  const current = ids.includes(tab) ? tab : ids[0];
  return (
    <section className="tray" aria-label={t('ui.more')}>
      <div className="tray-tabs" role="tablist">
        {ids.map((id) => (
          <button key={id} role="tab" aria-selected={id === current} onClick={() => onTab(id)}>{t(`panel.${id}`)}</button>
        ))}
      </div>
      <div className="tray-body" role="tabpanel">{current && panels[current]}</div>
    </section>
  );
}

/** The customize-layout editor at the top of the phone drawer: pins and drawer order. */
export function PhoneEditor({ pinned, unseen, drawer, present, onPins, onOrder, onReset, onDone }: {
  pinned: PinId[];
  /** A pin this look has no use for (3D keeps the dice in their tray): it takes no place here, and stays for the 2D looks. */
  unseen?: PinId;
  drawer: PanelId[];
  present: ReadonlySet<string>;
  onPins: (p: PinId[]) => void;
  onOrder: (d: PanelId[]) => void;
  onReset: () => void;
  onDone: () => void;
}) {
  const shown = drawer.filter((id) => present.has(id));
  const swap = (i: number, j: number) => {
    const a = shown[i], b = shown[j];
    const next = [...drawer];
    const ia = next.indexOf(a), ib = next.indexOf(b);
    next[ia] = b;
    next[ib] = a;
    onOrder(next);
  };
  const pins = PINNABLE.filter((p) => present.has(p));
  return (
    <section className="panel phone-editor" aria-label={t('lay.customize')}>
      <h3>{t('lay.customize')}</h3>
      <p className="hint">{t('lay.hintPhone')}</p>
      <div className="pin-row" role="group" aria-label={t('lay.pin')}>
        {pins.map((p) => {
          const on = pinned.includes(p);
          const full = !on && pinned.filter((x) => x !== unseen).length >= MAX_PINS;
          return (
            <button key={p} className="pin-toggle" aria-pressed={on} disabled={full} data-tip={full ? t('lay.pinsFull') : on ? t('lay.unpin') : t('lay.pin')}
              onClick={() => onPins(on ? pinned.filter((x) => x !== p) : [...pinned, p])}>
              {t(`panel.${p}`)}
            </button>
          );
        })}
      </div>
      <ol className="order-list">
        {shown.map((id, i) => (
          <li key={id}>
            <span>{t(`panel.${id}`)}</span>
            <button className="mini" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={`${t(`panel.${id}`)}: ${t('lay.up')}`}>↑</button>
            <button className="mini" disabled={i === shown.length - 1} onClick={() => swap(i, i + 1)} aria-label={`${t(`panel.${id}`)}: ${t('lay.down')}`}>↓</button>
          </li>
        ))}
      </ol>
      <div className="modal-actions">
        <button onClick={onReset}>{t('lay.reset')}</button>
        <button className="primary" onClick={onDone}>{t('lay.done')}</button>
      </div>
    </section>
  );
}
