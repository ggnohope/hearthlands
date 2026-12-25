import { useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { t } from '../../../shared/i18n';
import { moveDesk, setLayout, type DeskKey, type LayoutPrefs, type PanelId } from './store';

type Col = 'left' | 'right';
interface Drop { col: Col; before: PanelId | null }
export interface DeskDrag { id: PanelId; x: number; y: number; drop: Drop | null }

/** Where a panel would land if dropped at (x, y): the column under the pointer and the slot it goes above. */
function dropAt(id: PanelId, x: number, y: number): Drop | null {
  for (const colEl of document.querySelectorAll<HTMLElement>('[data-col]')) {
    const r = colEl.getBoundingClientRect();
    if (x < r.left - 16 || x > r.right + 16) continue;
    const slots = [...colEl.querySelectorAll<HTMLElement>(':scope > [data-slot]')].filter((s) => s.dataset.slot !== id);
    let before: PanelId | null = null;
    for (const s of slots) {
      const sr = s.getBoundingClientRect();
      if (y < sr.top + sr.height / 2) {
        before = s.dataset.slot as PanelId;
        break;
      }
    }
    return { col: colEl.dataset.col as Col, before };
  }
  return null;
}

/**
 * Desktop drag and drop of panels between and within the two columns. Only in customize mode, so a
 * stray drag mid-game never rearranges anything. Arrow buttons do the same for keyboard users.
 */
export function useDeskDrag(prefs: LayoutPrefs, present: ReadonlySet<PanelId>, key: DeskKey = 'desk') {
  const [drag, setDrag] = useState<DeskDrag | null>(null);
  const [said, setSaid] = useState('');

  const announce = (next: LayoutPrefs, id: PanelId) => {
    const col: Col = next[key].left.includes(id) ? 'left' : 'right';
    const n = next[key][col].filter((x) => present.has(x)).indexOf(id) + 1;
    setSaid(t('lay.moved', { panel: t(`panel.${id}`), col: t(`lay.${col}`), n }));
  };

  const grip = (id: PanelId) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    let last: Drop | null = null;
    const move = (ev: PointerEvent) => {
      last = dropAt(id, ev.clientX, ev.clientY);
      setDrag({ id, x: ev.clientX, y: ev.clientY, drop: last });
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
      setDrag(null);
      if (last) {
        const next = moveDesk(prefs, id, last.col, last.before, key);
        setLayout(next);
        announce(next, id);
      }
    };
    const cancel = () => {
      last = null;
      up();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    setDrag({ id, x: e.clientX, y: e.clientY, drop: null });
  };

  /** Keyboard and touch alternative: up, down, or over to the other column. */
  const step = (id: PanelId, shown: Record<Col, PanelId[]>, dir: 'up' | 'down' | 'other') => {
    const col: Col = shown.left.includes(id) ? 'left' : 'right';
    const list = shown[col];
    const i = list.indexOf(id);
    let next: LayoutPrefs;
    if (dir === 'other') next = moveDesk(prefs, id, col === 'left' ? 'right' : 'left', null, key);
    else if (dir === 'up') {
      if (i <= 0) return;
      next = moveDesk(prefs, id, col, list[i - 1], key);
    } else {
      if (i < 0 || i >= list.length - 1) return;
      next = moveDesk(prefs, id, col, list[i + 2] ?? null, key);
    }
    setLayout(next);
    announce(next, id);
  };

  return { drag, grip, step, said };
}

interface ColumnProps {
  col: Col;
  className: string;
  /** Panels shown in this column, in order (absent ones already filtered out). */
  ids: PanelId[];
  panels: Partial<Record<PanelId, ReactNode>>;
  editing: boolean;
  drag: DeskDrag | null;
  onGrip: (id: PanelId) => (e: ReactPointerEvent<HTMLElement>) => void;
  onStep: (id: PanelId, dir: 'up' | 'down' | 'other') => void;
  /** Rendered first and never movable (the tutorial guide). */
  head?: ReactNode;
  /** Rendered after a panel when not editing (the players/log resize handle). */
  after?: (id: PanelId, last: boolean) => ReactNode;
}

export function DeskColumn({ col, className, ids, panels, editing, drag, onGrip, onStep, head, after }: ColumnProps) {
  const line = (before: PanelId | null) =>
    drag?.drop && drag.drop.col === col && drag.drop.before === before ? <div key={`line-${before}`} className="drop-line" aria-hidden="true" /> : null;
  return (
    <div className={`${className}${editing ? ' editing' : ''}`} data-col={editing ? col : undefined}>
      {head}
      {ids.map((id, i) => (
        <SlotFrag key={id}>
          {editing && line(id)}
          <div className={`slot${editing ? ' editing' : ''}${drag?.id === id ? ' lifting' : ''}`} data-slot={id}>
            {editing && (
              <div className="slot-bar">
                <span className="slot-grip" onPointerDown={onGrip(id)} title={t('lay.hint')}>
                  <svg viewBox="0 0 10 16" width={10} height={16} aria-hidden="true">
                    {[3, 8, 13].map((y) => <g key={y}><circle cx={2.5} cy={y} r={1.5} /><circle cx={7.5} cy={y} r={1.5} /></g>)}
                  </svg>
                  <b>{t(`panel.${id}`)}</b>
                </span>
                <button className="mini" onClick={() => onStep(id, 'up')} disabled={i === 0} aria-label={`${t(`panel.${id}`)}: ${t('lay.up')}`} data-tip={t('lay.up')}>↑</button>
                <button className="mini" onClick={() => onStep(id, 'down')} disabled={i === ids.length - 1} aria-label={`${t(`panel.${id}`)}: ${t('lay.down')}`} data-tip={t('lay.down')}>↓</button>
                <button className="mini" onClick={() => onStep(id, 'other')} aria-label={`${t(`panel.${id}`)}: ${t(col === 'left' ? 'lay.toRight' : 'lay.toLeft')}`}
                  data-tip={t(col === 'left' ? 'lay.toRight' : 'lay.toLeft')}>{col === 'left' ? '→' : '←'}</button>
              </div>
            )}
            {panels[id]}
          </div>
          {!editing && after?.(id, i === ids.length - 1)}
        </SlotFrag>
      ))}
      {editing && line(null)}
      {editing && ids.length === 0 && <div className="drop-zone">{t('lay.empty')}</div>}
    </div>
  );
}

function SlotFrag({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** The label that follows the pointer while a panel is dragged. */
export function DragLabel({ drag }: { drag: DeskDrag | null }) {
  if (!drag) return null;
  return <div className="drag-label" style={{ left: drag.x, top: drag.y }}>{t(`panel.${drag.id}`)}</div>;
}
