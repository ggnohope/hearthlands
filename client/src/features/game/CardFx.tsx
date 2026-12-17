import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameJ, NoteJ } from '../../shared/types';
import { t } from '../../shared/i18n';
import { play } from '../../shared/sound';
import GameCard from './GameCard';
import { reducedMotion, shown } from './RollFx';

/**
 * A development or progress card you receive is shown large in the middle of the screen first, so
 * you see what it is, then flies into your hand (it is held out of the hand until it lands). A card
 * that goes straight to points flies to your score, and a card taken from you flies to the player
 * who took it. Only you see it: the server names the card to you alone.
 */

type CardNote = Extract<NoteJ, { k: 'card' | 'cardLost' }>;
/** Cards held out of the hand while they are shown, by `kind:id`. */
export type HeldCards = Record<string, number>;

const POP_MS = 420, SHOW_MS = 1500, FLY_MS = 640;

export function useCardFx(g: GameJ) {
  const [queue, setQueue] = useState<CardNote[]>([]);
  const seen = useRef(-1);
  // A layout effect, so a new card is held back before the hand is painted with it.
  useLayoutEffect(() => {
    const notes = g.me?.notes ?? [];
    const last = notes.length ? notes[notes.length - 1].id : 0;
    if (seen.current < 0 || last < seen.current) {
      seen.current = last; // older notes are history, and a restarted game starts over
      setQueue([]);
      return;
    }
    const fresh = notes.filter((n): n is CardNote => n.id > seen.current && (n.k === 'card' || n.k === 'cardLost'));
    seen.current = last;
    if (fresh.length) setQueue((q) => [...q, ...fresh]);
  }, [g.me?.notes]);

  const held: HeldCards = {};
  for (const n of queue) if (n.k === 'card' && !n.vp) held[`${n.kind}:${n.card}`] = (held[`${n.kind}:${n.card}`] ?? 0) + 1;
  const done = (id: number) => setQueue((q) => q.filter((n) => n.id !== id));
  return { current: queue[0] ?? null, held, done };
}

/** Where the card goes once it has been seen. */
function target(n: CardNote, you: number): Element | null {
  const first = (...sel: string[]) => sel.flatMap((s) => [...document.querySelectorAll(s)]).find(shown) ?? null;
  if (n.k === 'cardLost') return first(`[data-seat="${n.to}"]`);
  if (n.vp) return first(`[data-seat="${you}"] .vp`, `[data-seat="${you}"]`);
  return first('.dock [data-fx="card-slot"]', '.dock .play-cards', '.dock', `[data-seat="${you}"]`);
}

export function CardReveal({ note, you, names, onDone }: { note: CardNote; you: number; names: string[]; onDone: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    let live = true;
    const finish = () => {
      if (!live) return;
      live = false;
      onDone(note.id);
    };
    const still = reducedMotion();
    play('card');
    const pop = el.animate(
      still
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
          { transform: 'perspective(700px) rotateY(85deg) scale(0.55)', opacity: 0 },
          { transform: 'perspective(700px) rotateY(-6deg) scale(1.06)', opacity: 1, offset: 0.7 },
          { transform: 'perspective(700px) rotateY(0deg) scale(1)', opacity: 1 },
        ],
      { duration: POP_MS, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'both' },
    );
    const away = window.setTimeout(() => {
      const to = target(note, you);
      if (!to || still) {
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'both' }).onfinish = finish;
        return;
      }
      const a = el.getBoundingClientRect(), b = to.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      const s = Math.max(0.18, Math.min(0.9, b.width / a.width));
      const fly = el.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1 },
          { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 40}px) scale(${(1 + s) / 2})`, opacity: 1, offset: 0.4 },
          { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.6 },
        ],
        { duration: FLY_MS, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' },
      );
      fly.onfinish = () => {
        to.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
        if (note.k === 'card') play('collect');
        finish();
      };
    }, POP_MS + SHOW_MS);
    // Never keep a card out of the hand, whatever happens to the animation.
    const failsafe = window.setTimeout(finish, POP_MS + SHOW_MS + FLY_MS + 1500);
    return () => {
      live = false;
      clearTimeout(away);
      clearTimeout(failsafe);
      pop.cancel();
    };
  }, [note.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = note.k === 'cardLost' ? t('fx.cardLost', { p: names[note.to] ?? '?' })
    : note.vp ? t('fx.vpCard')
    : note.from !== undefined ? t('fx.cardFrom', { p: names[note.from] ?? '?' })
    : t('fx.newCard');
  return (
    <div className="card-reveal" aria-live="polite">
      <div ref={ref} className={`card-reveal-card${note.k === 'cardLost' ? ' lost' : ''}`}>
        <p className="card-reveal-title">{title}</p>
        <GameCard id={note.card} kind={note.kind} full />
      </div>
    </div>
  );
}
