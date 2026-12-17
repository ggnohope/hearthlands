import { useEffect, useRef, useState } from 'react';

interface Tip { text: string; x: number; y: number; below: boolean }

/**
 * One tooltip for the whole app: any element with data-tip="..." gets it, after a short hover with a
 * mouse or a long press on a touch screen (the press then does not count as a tap). New lines in the
 * text become separate lines; the first line is shown as the title.
 */
export default function TooltipHost() {
  const [tip, setTip] = useState<Tip | null>(null);
  const timer = useRef(0);
  const swallowClick = useRef(false);

  useEffect(() => {
    let current: HTMLElement | null = null;
    let pressAt: { x: number; y: number } | null = null;
    let touching = false;
    const show = (el: HTMLElement) => {
      const text = el.dataset.tip;
      if (!text || !el.isConnected) return;
      const r = el.getBoundingClientRect();
      const below = r.top < 90;
      setTip({ text, x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below });
    };
    const hide = () => {
      window.clearTimeout(timer.current);
      current = null;
      setTip(null);
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const el = (e.target as Element).closest?.<HTMLElement>('[data-tip]') ?? null;
      if (el === current) return;
      hide();
      if (!el) return;
      current = el;
      timer.current = window.setTimeout(() => show(el), 320);
    };
    const down = (e: PointerEvent) => {
      hide();
      touching = e.pointerType === 'touch';
      if (!touching) return;
      const el = (e.target as Element).closest?.<HTMLElement>('[data-tip]') ?? null;
      if (!el) return;
      pressAt = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        swallowClick.current = true;
        show(el);
      }, 450);
    };
    const move = (e: PointerEvent) => {
      if (pressAt && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 8) {
        pressAt = null;
        window.clearTimeout(timer.current);
      }
    };
    const up = () => {
      pressAt = null;
      if (!swallowClick.current) window.clearTimeout(timer.current);
    };
    // A long press on a phone opens the browser's own menu (copy, share…) too: not on something with a tooltip.
    const menu = (e: MouseEvent) => {
      if (touching && (e.target as Element).closest?.('[data-tip]')) e.preventDefault();
    };
    const click = (e: MouseEvent) => {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerup', up);
    document.addEventListener('click', click, true);
    document.addEventListener('contextmenu', menu);
    document.addEventListener('scroll', hide, true);
    window.addEventListener('blur', hide);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('click', click, true);
      document.removeEventListener('contextmenu', menu);
      document.removeEventListener('scroll', hide, true);
      window.removeEventListener('blur', hide);
    };
  }, []);

  if (!tip) return null;
  const [title, ...lines] = tip.text.split('\n');
  // Keep the bubble on screen: centre it on the element, clamped to the viewport edges.
  const x = Math.min(window.innerWidth - 150, Math.max(150, tip.x));
  return (
    <div className={`tip floating${tip.below ? ' below' : ''}`} role="tooltip" style={{ left: x, top: tip.y }}>
      <b>{title}</b>
      {lines.map((l, i) => <span key={i}>{l}</span>)}
    </div>
  );
}
