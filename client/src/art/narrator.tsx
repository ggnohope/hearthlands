import type { Txt } from '../shared/types';

const INK = '#3a2618';
const K = { stroke: INK, strokeWidth: 2.1, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const KT = { ...K, strokeWidth: 1.5 };

export const NARRATOR_NAME: Txt = { vi: 'Bà Cú', en: 'Granny Owl' };

/** Granny Owl, who guides the lessons: spectacles, a knitted scarf and a cup of tea, perched on a book. */
export function NarratorPortrait({ size = 72, mood = 'idle' }: { size?: number; mood?: 'idle' | 'happy' | 'oops' }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="narrator">
      <circle cx={50} cy={50} r={48} fill="#2f6670" />
      <circle cx={30} cy={22} r={1.5} fill="#fff6d6" />
      <circle cx={78} cy={30} r={1.2} fill="#fff6d6" />
      <circle cx={70} cy={14} r={1} fill="#fff6d6" />
      <path d="M62 18 a8 8 0 1 0 8 10 a6 6 0 1 1 -8 -10 Z" fill="#fbe7a6" />
      {/* book */}
      <path d="M18 86 Q50 78 82 86 V94 Q50 88 18 94 Z" fill="#b23a30" {...K} />
      <path d="M20 86 Q50 80 80 86" stroke="#fbf1d9" strokeWidth={3} fill="none" />
      {/* body */}
      <path d="M27 84 Q22 50 38 38 Q50 30 62 38 Q78 50 73 84 Z" fill="#a9785a" {...K} />
      <path d="M36 84 Q34 60 50 56 Q66 60 64 84 Z" fill="#f3e2c2" {...KT} />
      <path d="M42 66 q3 2 6 0 M52 66 q3 2 6 0 M46 74 q3 2 6 0" stroke="#c9a77f" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      {/* ear tufts */}
      <path d="M32 42 L28 26 L42 36 Z M68 42 L72 26 L58 36 Z" fill="#a9785a" {...K} />
      {/* face disc + spectacles */}
      <circle cx={41} cy={46} r={9.5} fill="#f8ecd2" {...KT} />
      <circle cx={59} cy={46} r={9.5} fill="#f8ecd2" {...KT} />
      {mood === 'happy' ? (
        <path d="M37 47 q4 -5 8 0 M55 47 q4 -5 8 0" stroke={INK} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      ) : mood === 'oops' ? (
        <>
          <circle cx={41} cy={46} r={3.2} fill={INK} />
          <circle cx={59} cy={47} r={2.4} fill={INK} />
          <path d="M53 35 l10 2" stroke={INK} strokeWidth={2} strokeLinecap="round" />
          <path d="M74 36 q3 5 0 7 q-3 -2 0 -7 Z" fill="#9fd3de" stroke={INK} strokeWidth={1} />
        </>
      ) : (
        <>
          <circle cx={41} cy={46} r={3} fill={INK} />
          <circle cx={59} cy={46} r={3} fill={INK} />
          <circle cx={42} cy={45} r={1} fill="#fff" />
          <circle cx={60} cy={45} r={1} fill="#fff" />
        </>
      )}
      <circle cx={41} cy={46} r={10.5} fill="none" stroke="#c9922c" strokeWidth={2} />
      <circle cx={59} cy={46} r={10.5} fill="none" stroke="#c9922c" strokeWidth={2} />
      <path d="M51 46 h-2" stroke="#c9922c" strokeWidth={2} />
      <path d="M47 52 L50 58 L53 52 Z" fill="#f0b041" {...KT} />
      {mood === 'happy' && (
        <>
          <ellipse cx={34} cy={55} rx={3.5} ry={2} fill="#f2a6a0" opacity={0.8} />
          <ellipse cx={66} cy={55} rx={3.5} ry={2} fill="#f2a6a0" opacity={0.8} />
        </>
      )}
      {/* scarf */}
      <path d="M31 60 Q50 68 69 60 L68 66 Q50 74 32 66 Z" fill="#d2513f" {...KT} />
      <path d="M60 66 L64 82 L70 80 L66 64" fill="#d2513f" {...KT} />
      <path d="M38 63 l2 4 M46 65 l1 4 M54 65 l-1 4 M62 63 l-2 4" stroke="#fbe7a6" strokeWidth={1.5} />
      {/* teacup */}
      <g transform="translate(22 70)">
        <path d="M-7 0 H7 Q7 9 0 9 Q-7 9 -7 0 Z" fill="#fbf1d9" {...KT} />
        <path d="M7 2 q5 0 4 4 q-1 3 -5 2" fill="none" stroke={INK} strokeWidth={1.5} />
        <path d="M-2 -3 q-2 -4 1 -7 M2 -3 q-2 -4 1 -7" stroke="#fbf1d9" strokeWidth={1.4} fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}
