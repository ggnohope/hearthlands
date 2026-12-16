/**
 * Cozy fantasy tiles: painted gradients, ink outlines and small jokes. Each terrain has a few
 * variants so neighbouring tiles rarely look alike; tileHref picks one by hex id.
 */
import type { ReactNode } from 'react';
import { R, hexPoints } from '../shared';

export const INK = '#3a2618';

/** A small speckle texture laid over every tile so the flat fills read as painted paper. */
const GRAIN = 'data:image/png;base64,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';
const SH = 'rgba(58,38,24,.2)';
const K = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const KT = { ...K, strokeWidth: 1.6 };

/** Painted base colours per terrain: light (sunlit centre), base, dark (rim). */
export const GROUND: Record<string, [string, string, string]> = {
  forest: ['#a8d07f', '#7fae5f', '#5a8a44'],
  pasture: ['#dcee9f', '#b6d672', '#8fb456'],
  fields: ['#f9e092', '#eec459', '#d4a33a'],
  hills: ['#f1b68e', '#da8b5e', '#b56a43'],
  mountains: ['#c4bfd9', '#9b94b8', '#776f99'],
  desert: ['#f8e9c3', '#ecd29a', '#d5b575'],
  gold: ['#f8de90', '#e8bb52', '#c4932c'],
  sea: ['#6eaeb7', '#4b8e9d', '#3a7585'],
  lake: ['#c3e09a', '#a3cb7a', '#80aa5c'],
  fog: ['#d8daea', '#aeb2ca', '#8a8fab'],
  swamp: ['#a9c48d', '#83a26a', '#62804d'],
  oasis: ['#f8e9c3', '#ecd29a', '#d5b575'],
  castle: ['#cfe0a4', '#acc681', '#86a35f'],
};

// ---------------------------------------------------------------- shared bits

function Shadow({ x = 0, y, rx, ry = 4 }: { x?: number; y: number; rx: number; ry?: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={SH} />;
}

function Sparkle({ x, y, s = 1, c = '#fffbe6' }: { x: number; y: number; s?: number; c?: string }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -8 Q1 -1 8 0 Q1 1 0 8 Q-1 1 -8 0 Q-1 -1 0 -8 Z" fill={c} />;
}

function Zzz({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" opacity={0.75}>
      <path d="M0 0 h6 l-6 7 h6" />
      <path d="M9 -9 h4.5 l-4.5 5 h4.5" />
    </g>
  );
}

function Tuft({ x, y, c = '#7fa94e' }: { x: number; y: number; c?: string }) {
  return <path d={`M${x - 5} ${y} q1 -7 3 -8 M${x} ${y} v-9 M${x + 5} ${y} q-1 -7 -3 -8`} stroke={c} strokeWidth={2.2} strokeLinecap="round" fill="none" />;
}

function Flowers({ pts, c = '#fff4f0', d = '#f2a6a0' }: { pts: [number, number][]; c?: string; d?: string }) {
  return (
    <>
      {pts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={2.6} fill={i % 2 ? d : c} />
          <circle cx={x} cy={y} r={1} fill="#f0b84a" />
        </g>
      ))}
    </>
  );
}

function Smoke({ x, y, s = 1, heart = false }: { x: number; y: number; s?: number; heart?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fbf3e4" opacity={0.85}>
      <circle cx={0} cy={0} r={4} />
      <circle cx={4} cy={-8} r={5} />
      {heart ? (
        <path d="M0 -20 c-3 -5 -10 -2 -7 4 l7 7 l7 -7 c3 -6 -4 -9 -7 -4 Z" transform="translate(7 -6)" />
      ) : (
        <circle cx={1} cy={-18} r={6.5} />
      )}
    </g>
  );
}

// ---------------------------------------------------------------- forest

function PuffTree({ x, y, s = 1, c = '#5f9a4e' }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={20} rx={15} />
      <path d="M-3 20 L-2 4 L2 4 L3 20 Z" fill="#8a5a36" {...K} />
      <path d="M-18 6 C-26 4 -24 -10 -15 -10 C-16 -22 -2 -26 3 -18 C10 -26 24 -18 18 -7 C26 -3 22 10 12 8 C6 13 -10 12 -18 6 Z" fill={c} {...K} />
      <path d="M-14 -6 C-14 -14 -6 -18 -1 -14" stroke="#fff6d6" strokeOpacity={0.55} strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d="M-15 5 C-6 10 6 10 13 5" stroke={INK} strokeOpacity={0.25} strokeWidth={3} fill="none" strokeLinecap="round" />
    </g>
  );
}

function WizardPine({ x, y, s = 1, c = '#3f7a4a', lean = 1 }: { x: number; y: number; s?: number; c?: string; lean?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s * lean} ${s})`}>
      <Shadow y={18} rx={14} />
      <path d="M-2.5 18 V8 H2.5 V18 Z" fill="#8a5a36" {...K} />
      <path d="M2 -36 Q10 -34 8 -28 Q4 -24 9 -16 Q6 -14 13 -4 Q9 -3 17 9 L-17 9 Q-9 -3 -13 -4 Q-6 -14 -9 -16 Q-4 -24 -3 -28 Q-2 -34 2 -36 Z" fill={c} {...K} />
      <path d="M-3 -26 Q-6 -14 -11 -3" stroke="#d8f0b8" strokeOpacity={0.4} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    </g>
  );
}

function MushroomHouse({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={18} rx={18} />
      <path d="M-11 18 C-12 6 -10 -2 -8 -4 H8 C10 -2 12 6 11 18 Z" fill="#f6ead2" {...K} />
      <path d="M-4 18 V10 Q0 5 4 10 V18 Z" fill="#9a6a45" {...K} strokeWidth={1.6} />
      <circle cx={-6} cy={4} r={2.6} fill="#ffd77a" {...KT} />
      <path d="M8 -12 V-24 H13 V-10" fill="#c2694a" {...KT} />
      <path d="M-22 -2 C-22 -18 -8 -26 2 -25 C14 -24 23 -15 22 -2 C10 2 -10 2 -22 -2 Z" fill="#d4513f" {...K} />
      <circle cx={-10} cy={-12} r={3.2} fill="#fff6e6" />
      <circle cx={3} cy={-18} r={2.4} fill="#fff6e6" />
      <circle cx={12} cy={-8} r={2.8} fill="#fff6e6" />
      <Smoke x={11} y={-30} s={0.6} />
    </g>
  );
}

function StumpWithOwl({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={14} rx={15} />
      <path d="M-12 14 L-10 -2 H10 L12 14 Z" fill="#9a6a45" {...K} />
      <ellipse cx={0} cy={-2} rx={10} ry={3.5} fill="#e8c79a" {...KT} />
      <path d="M-8 -4 C-9 -16 -4 -20 0 -20 C4 -20 9 -16 8 -4 Z" fill="#b08661" {...K} />
      <path d="M-6 -17 L-7 -22 L-3 -19 M6 -17 L7 -22 L3 -19" fill="#b08661" {...KT} />
      <path d="M-5 -13 q2 1.5 4 0 M1 -13 q2 1.5 4 0" stroke={INK} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <path d="M-1 -10 L0 -8 L1 -10 Z" fill="#f0b041" />
      <Zzz x={8} y={-24} s={0.8} />
    </g>
  );
}

// ---------------------------------------------------------------- pasture

function Sheep({ x, y, s = 1, flip = false, scarf = '#d4513f' }: { x: number; y: number; s?: number; flip?: boolean; scarf?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <Shadow y={14} rx={15} />
      <path d="M-8 6 V14 M-2 7 V14 M5 7 V14 M10 6 V13" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <path d="M-15 2 C-20 -2 -16 -11 -9 -9 C-8 -16 2 -17 4 -11 C10 -15 17 -9 14 -3 C19 1 14 9 8 7 C4 11 -4 11 -7 7 C-12 10 -18 7 -15 2 Z" fill="#fffaf0" {...K} />
      <ellipse cx={15} cy={-5} rx={5.5} ry={6.5} fill="#4a3a30" {...KT} />
      <ellipse cx={11} cy={-11} rx={3.4} ry={1.7} fill="#4a3a30" transform="rotate(-30 11 -11)" />
      <circle cx={17} cy={-6} r={1.2} fill="#fffaf0" />
      <path d="M9 -1 Q12 3 17 1 L20 8 L16 9 L14 3" fill={scarf} {...KT} />
      <path d="M10 0.5 L12 2 M13 1.5 L15 2.5" stroke="#fff3d6" strokeWidth={1.2} />
    </g>
  );
}

function NappingSheep({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={8} rx={17} />
      <path d="M-15 4 C-20 0 -16 -6 -10 -5 C-8 -10 2 -11 5 -6 C11 -8 17 -3 14 2 C18 6 12 10 6 8 C1 11 -6 10 -9 8 C-13 10 -18 8 -15 4 Z" fill="#fffaf0" {...K} />
      <path d="M-8 -6 V-14 M-2 -8 V-15 M4 -7 V-14 M9 -5 V-12" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <ellipse cx={-17} cy={4} rx={5.5} ry={5} fill="#4a3a30" {...KT} />
      <path d="M-19 5 q1.5 1.5 3 0" stroke="#fffaf0" strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <Zzz x={-26} y={-6} s={0.8} />
    </g>
  );
}

function Fence({ x, y, w = 40 }: { x: number; y: number; w?: number }) {
  const posts = Array.from({ length: Math.round(w / 12) + 1 }, (_, i) => i * 12);
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M-2 -4 H${w + 2} M-2 3 H${w + 2}`} stroke="#9a6a45" strokeWidth={3} strokeLinecap="round" />
      {posts.map((px) => (
        <path key={px} d={`M${px} 8 V-9`} stroke={INK} strokeWidth={5} strokeLinecap="round" />
      ))}
      {posts.map((px) => (
        <path key={`p${px}`} d={`M${px} 8 V-9`} stroke="#b88a5c" strokeWidth={2.5} strokeLinecap="round" />
      ))}
    </g>
  );
}

// ---------------------------------------------------------------- fields

function WheatRows() {
  return (
    <>
      {[-70, -44, -18, 8, 34, 60, 86].map((k) => (
        <path key={k} d={`M-110 ${k + 10} Q-30 ${k - 20} 110 ${k - 40}`} stroke="#d9a63c" strokeOpacity={0.55} strokeWidth={6} strokeLinecap="round" fill="none" />
      ))}
    </>
  );
}

function Windmill({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={22} rx={16} />
      <path d="M-10 22 L-7 -10 H7 L10 22 Z" fill="#f2e3c4" {...K} />
      <path d="M-3 22 V14 Q0 10 3 14 V22 Z" fill="#9a6a45" {...KT} />
      <circle cx={0} cy={2} r={2.4} fill="#ffd77a" {...KT} />
      <path d="M-10 -9 Q0 -22 10 -9 Z" fill="#c2694a" {...K} />
      <g transform="translate(0 -13) rotate(18)">
        <path d="M0 0 L-3 -26 H3 Z M0 0 L26 -3 V3 Z M0 0 L3 26 H-3 Z M0 0 L-26 3 V-3 Z" fill="#fbf3e4" {...KT} />
        <path d="M-3 -26 H-11 V-8 H-2 M26 -3 V-11 H8 V-2 M3 26 H11 V8 H2 M-26 3 V11 H-8 V2" fill="#f6d78c" fillOpacity={0.8} {...KT} />
        <rect x={-10} y={-20} width={5} height={5} fill="#d4513f" opacity={0.85} />
        <circle r={3} fill="#9a6a45" {...KT} />
      </g>
    </g>
  );
}

function Scarecrow({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={20} rx={10} />
      <path d="M0 20 V-6" stroke="#8a5a36" strokeWidth={3.5} strokeLinecap="round" />
      <path d="M-18 -2 H18" stroke="#8a5a36" strokeWidth={3} strokeLinecap="round" />
      <path d="M-9 -4 H9 L7 10 H-7 Z" fill="#6f8fbf" {...K} />
      <path d="M-4 0 h3 v3 h-3 Z" fill="#e8b84a" />
      <path d="M-19 -4 l-3 4 M19 -4 l3 4" stroke="#e8c567" strokeWidth={2} strokeLinecap="round" />
      <circle cx={0} cy={-12} r={7} fill="#f2d39a" {...K} />
      <path d="M-3 -12 l2 2 M-1 -12 l-2 2 M2 -12 l2 2 M4 -12 l-2 2" stroke={INK} strokeWidth={1.2} />
      <path d="M-12 -17 H12 L6 -20 L3 -30 H-4 L-6 -20 Z" fill="#7a5a3a" {...K} />
      <g transform="translate(4 -33)">
        <path d="M-6 0 C-6 -6 4 -7 6 -2 L10 -3 L7 0 Z" fill="#2f2a33" {...KT} />
        <circle cx={2} cy={-3} r={0.9} fill="#fff" />
      </g>
    </g>
  );
}

function HayBale({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={12} rx={18} />
      <rect x={-17} y={-10} width={34} height={22} rx={8} fill="#e8c567" {...K} />
      <path d="M-11 -10 V12 M11 -10 V12" stroke="#b9862e" strokeWidth={2.2} />
      <path d="M-14 -2 h6 M-4 4 h8 M6 -4 h6" stroke="#c99a3c" strokeWidth={1.6} strokeLinecap="round" />
      <g transform="translate(6 -13)">
        <ellipse cx={0} cy={0} rx={6} ry={4} fill="#b9b3c4" {...KT} />
        <circle cx={-5} cy={-3} r={2.2} fill="#f2b3b0" {...KT} />
        <path d="M6 1 q5 0 4 -4" stroke={INK} strokeWidth={1.2} fill="none" />
        <Zzz x={-4} y={-14} s={0.55} />
      </g>
    </g>
  );
}

// ---------------------------------------------------------------- hills

function Kiln({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={16} rx={20} />
      <path d="M5 -10 V-24 H12 V-8" fill="#9a4f36" {...K} />
      <path d="M-19 16 C-19 -6 -10 -16 0 -16 C10 -16 19 -6 19 16 Z" fill="#c4654a" {...K} />
      <path d="M-11 -6 q4 -5 9 -6" stroke="#f1b68e" strokeOpacity={0.7} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <path d="M-6 16 V7 Q0 0 6 7 V16 Z" fill="#ffb347" {...KT} />
      <path d="M-3 16 V10 Q0 7 3 10 V16 Z" fill="#fff0a8" />
      <Smoke x={8} y={-28} s={0.8} heart />
    </g>
  );
}

function BrickStack({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const rows: [number, number, number][] = [[-15, 6, 3], [-10, -2, 2], [-5, -10, 1]];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow x={2} y={15} rx={22} />
      {rows.map(([x0, y0, n], r) =>
        Array.from({ length: n }, (_, i) => (
          <rect key={`${r}-${i}`} x={x0 + i * 10} y={y0} width={10} height={8} rx={1.5} fill={(r + i) % 2 ? '#b85c40' : '#c96c4c'} {...KT} />
        )),
      )}
    </g>
  );
}

function MinerMole({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={10} rx={16} ry={5} fill="#7a4a30" {...KT} />
      <path d="M-10 10 C-11 -6 -5 -10 0 -10 C5 -10 11 -6 10 10 Z" fill="#6b5446" {...K} />
      <ellipse cx={0} cy={0} rx={5} ry={3.5} fill="#e8b3a8" {...KT} />
      <circle cx={0} cy={-1} r={1.8} fill="#d4513f" />
      <path d="M-5 -5 h2 M3 -5 h2" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
      <path d="M-11 -7 Q0 -20 11 -7 Z" fill="#f0b041" {...K} />
      <circle cx={0} cy={-13} r={2.6} fill="#fff6c2" {...KT} />
      <path d="M-14 6 l-4 -2 M14 6 l4 -2" stroke={INK} strokeWidth={1.4} strokeLinecap="round" />
    </g>
  );
}

// ---------------------------------------------------------------- mountains

function Peak({ x, y, w, h, snow = true, c = '#8f88ad' }: { x: number; y: number; w: number; h: number; snow?: boolean; c?: string }) {
  const L = -w, Rr = w;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${L} 0 C${L * 0.7} ${-h * 0.3} ${L * 0.3} ${-h * 0.78} ${-w * 0.06} ${-h} Q0 ${-h - 5} ${w * 0.08} ${-h} C${w * 0.35} ${-h * 0.72} ${Rr * 0.68} ${-h * 0.32} ${Rr} 0 Z`} fill={c} {...K} />
      <path d={`M${w * 0.08} ${-h} C${w * 0.35} ${-h * 0.72} ${Rr * 0.68} ${-h * 0.32} ${Rr} 0 L${w * 0.16} 0 C${w * 0.3} ${-h * 0.4} ${w * 0.22} ${-h * 0.72} ${w * 0.08} ${-h} Z`} fill={INK} opacity={0.13} />
      <path d={`M${-w * 0.5} ${-h * 0.18} q${w * 0.12} ${-h * 0.1} ${w * 0.2} ${-h * 0.05} M${w * 0.3} ${-h * 0.3} q${w * 0.1} ${h * 0.06} ${w * 0.22} ${-h * 0.02}`} stroke={INK} strokeOpacity={0.35} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      {snow && (
        <path
          d={`M${-w * 0.36} ${-h * 0.64} C${-w * 0.24} ${-h * 0.8} ${-w * 0.12} ${-h * 0.95} ${-w * 0.04} ${-h} Q0 ${-h - 4} ${w * 0.07} ${-h} C${w * 0.16} ${-h * 0.92} ${w * 0.27} ${-h * 0.8} ${w * 0.38} ${-h * 0.64} Q${w * 0.3} ${-h * 0.56} ${w * 0.22} ${-h * 0.64} Q${w * 0.14} ${-h * 0.5} ${w * 0.04} ${-h * 0.62} Q${-w * 0.06} ${-h * 0.48} ${-w * 0.16} ${-h * 0.6} Q${-w * 0.28} ${-h * 0.54} ${-w * 0.36} ${-h * 0.64} Z`}
          fill="#fbf8ff"
          {...KT}
        />
      )}
    </g>
  );
}

function TinyPine({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -14 L7 0 H3 L9 9 H-9 L-3 0 H-7 Z" fill="#4f8a52" {...KT} />
      <path d="M0 9 V13" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
}

function MineMouth({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={12} rx={22} />
      <path d="M-14 12 V-2 Q0 -18 14 -2 V12 Z" fill="#2f2733" {...K} />
      <path d="M-17 12 V-4 M17 12 V-4 M-19 -4 H19" stroke="#9a6a45" strokeWidth={4.5} strokeLinecap="round" />
      <circle cx={13} cy={-12} r={4.5} fill="#ffd77a" opacity={0.45} />
      <rect x={10.5} y={-14} width={5} height={6} rx={1} fill="#ffcf5a" {...KT} />
      <g transform="translate(-24 8)">
        <path d="M-8 -6 H8 L6 4 H-6 Z" fill="#7d6e8f" {...KT} />
        <path d="M-6 -6 l3 -4 l4 3 l3 -3 l3 4" fill="#9b94b8" {...KT} />
        <circle cx={-4} cy={5} r={2.2} fill={INK} />
        <circle cx={4} cy={5} r={2.2} fill={INK} />
      </g>
    </g>
  );
}

function Goat({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-7 4 V10 M-3 4 V10 M4 4 V10 M7 4 V10" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      <path d="M-10 0 C-10 -6 8 -6 9 -1 C10 4 -9 6 -10 0 Z" fill="#fffaf0" {...K} />
      <path d="M8 -2 L12 -10 L16 -8 L14 -2 Z" fill="#fffaf0" {...KT} />
      <path d="M12 -10 q-3 -6 -7 -5 M14 -9 q2 -6 6 -5" stroke="#9a6a45" strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <path d="M14 -2 l1 4" stroke="#fffaf0" strokeWidth={2} strokeLinecap="round" />
      <circle cx={14} cy={-6.5} r={0.9} fill={INK} />
    </g>
  );
}

// ---------------------------------------------------------------- desert, gold

function Cactus({ x, y, s = 1, hat = false }: { x: number; y: number; s?: number; hat?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={18} rx={12} ry={3.5} />
      <path d="M-5 18 V-16 Q-5 -22 0 -22 Q5 -22 5 -16 V18 Z" fill="#6fa463" {...K} />
      <path d="M-5 2 H-10 Q-13 2 -13 -1 V-10 Q-13 -13 -10 -12 Q-8 -12 -8 -9 V-3 H-5" fill="#6fa463" {...K} />
      <path d="M5 -4 H9 Q12 -4 12 -7 V-14 Q12 -17 9 -16 Q7 -16 7 -13 V-8 H5" fill="#5f9456" {...K} />
      <path d="M-1 -16 V12" stroke="#b9dca6" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" />
      {hat ? (
        <g transform="translate(0 -22)">
          <ellipse cx={0} cy={0} rx={13} ry={3.5} fill="#e8c567" {...KT} />
          <path d="M-6 0 Q-6 -8 0 -8 Q6 -8 6 0 Z" fill="#e8c567" {...KT} />
          <path d="M-6 -2 H6" stroke="#d4513f" strokeWidth={2} />
        </g>
      ) : (
        <g transform="translate(1 -23)">
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={0} cy={-3} rx={2} ry={3} fill="#f2a6c8" transform={`rotate(${a})`} />)}
          <circle r={1.6} fill="#f0b84a" />
        </g>
      )}
    </g>
  );
}

function BuriedKettle({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-14 6 C-14 -8 14 -8 14 6 Z" fill="#7d9fb8" {...K} />
      <path d="M14 -2 L23 -9" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path d="M14 -2 L23 -9" stroke="#7d9fb8" strokeWidth={2.5} strokeLinecap="round" />
      <path d="M-8 -6 Q0 -18 8 -6" stroke={INK} strokeWidth={2.2} fill="none" />
      <circle cx={0} cy={-7} r={2.5} fill="#e8c567" {...KT} />
      <path d="M-22 6 Q0 1 22 6 Q12 10 0 9 Q-12 10 -22 6 Z" fill="#f6e6bd" />
    </g>
  );
}

function Coins({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const pts: [number, number][] = [[-10, 6], [-3, 7], [5, 6], [11, 7], [-6, 1], [2, 1], [8, 2], [-1, -4], [5, -4], [2, -9]];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={11} rx={18} />
      {pts.map(([cx, cy], i) => (
        <ellipse key={i} cx={cx} cy={cy} rx={5} ry={3.2} fill={i % 3 ? '#f2c94c' : '#e3ad2f'} {...KT} />
      ))}
    </g>
  );
}

function Chest({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow y={12} rx={18} />
      <path d="M-14 -6 Q-14 -22 0 -22 Q14 -22 14 -6 Z" fill="#9a6a45" {...K} transform="rotate(-24 -14 -6)" />
      <path d="M-12 -6 Q0 -16 12 -6 Z" fill="#f2c94c" {...KT} />
      <rect x={-15} y={-6} width={30} height={18} rx={2} fill="#9a6a45" {...K} />
      <path d="M-15 0 H15 M-8 -6 V12 M8 -6 V12" stroke="#e3ad2f" strokeWidth={2.5} />
      <rect x={-3} y={-2} width={6} height={6} rx={1} fill="#e3ad2f" {...KT} />
      <Sparkle x={-4} y={-16} s={0.6} />
    </g>
  );
}

function DragonOnHoard({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Coins x={0} y={6} s={1.3} />
      <path d="M-22 4 C-26 -6 -14 -12 -4 -8 C6 -14 22 -8 20 2 C18 10 -18 12 -22 4 Z" fill="#6fae7a" {...K} />
      <path d="M-4 -8 C-6 -14 -2 -18 2 -16 C4 -18 8 -16 6 -10" fill="#8fc496" {...KT} />
      <path d="M18 -2 C26 -4 30 -12 26 -16 C24 -18 20 -16 22 -12" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
      <path d="M18 -2 C26 -4 30 -12 26 -16 C24 -18 20 -16 22 -12" stroke="#6fae7a" strokeWidth={2.6} fill="none" strokeLinecap="round" />
      <g transform="translate(-20 -6)">
        <path d="M-8 4 C-12 -4 -4 -10 4 -6 C8 -4 8 4 4 6 Z" fill="#6fae7a" {...K} />
        <path d="M-4 -7 l-2 -5 l4 3 M2 -7 l2 -5 l-1 5" fill="#f2c94c" {...KT} />
        <path d="M-5 -1 q2 1.5 4 0" stroke={INK} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        <circle cx={-8} cy={2} r={0.9} fill={INK} />
      </g>
      <path d="M-2 0 q3 -2 6 0 M6 2 q3 -2 6 0" stroke="#4d8a5a" strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <Zzz x={-32} y={-18} s={0.9} />
    </g>
  );
}

function CaveGlow({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-26 14 Q-24 -16 0 -18 Q24 -16 26 14 Z" fill="#a98a5a" {...K} />
      <path d="M-14 14 Q-12 -6 0 -7 Q12 -6 14 14 Z" fill="#3a2a22" {...KT} />
      <ellipse cx={0} cy={10} rx={10} ry={4} fill="#f6c94c" opacity={0.9} />
      <Sparkle x={-4} y={2} s={0.5} />
      <Sparkle x={5} y={6} s={0.4} />
    </g>
  );
}

// ---------------------------------------------------------------- water

function WaveCurl({ x, y, s = 1, c = '#a7d6d5' }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <path transform={`translate(${x} ${y}) scale(${s})`} d="M-16 2 Q-10 -6 -4 0 Q0 4 4 -1 Q2 -6 -2 -5 M4 -1 Q10 -6 16 2" stroke={c} strokeWidth={3} strokeLinecap="round" fill="none" />
  );
}

function WhaleTail({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-14 8 Q0 4 14 8" stroke="#a7d6d5" strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d="M0 6 C-1 -2 -2 -6 -4 -9 C-10 -10 -16 -14 -18 -20 C-10 -18 -5 -16 0 -12 C5 -16 10 -18 18 -20 C16 -14 10 -10 4 -9 C2 -6 1 -2 0 6 Z" fill="#46637a" {...K} />
      <circle cx={-14} cy={-24} r={1.6} fill="#d7f0ef" />
      <circle cx={-10} cy={-28} r={1.2} fill="#d7f0ef" />
    </g>
  );
}

function PaperBoat({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-14 0 H14 L9 7 H-9 Z" fill="#fbf3e4" {...KT} />
      <path d="M-6 0 L1 -12 L8 0 Z" fill="#fff9ee" {...KT} />
      <WaveCurl x={0} y={10} s={0.8} />
    </g>
  );
}

function Frog({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={6} rx={16} ry={5.5} fill="#5f9a4e" {...KT} />
      <path d="M-9 6 C-10 -4 10 -4 9 6 Z" fill="#7cc06a" {...K} />
      <circle cx={-5} cy={-3} r={3.6} fill="#7cc06a" {...KT} />
      <circle cx={5} cy={-3} r={3.6} fill="#7cc06a" {...KT} />
      <circle cx={-5} cy={-3} r={1.4} fill={INK} />
      <circle cx={5} cy={-3} r={1.4} fill={INK} />
      <path d="M-4 3 q4 3 8 0" stroke={INK} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      <path d="M-6 -7 L-6 -12 L-3 -9 L0 -13 L3 -9 L6 -12 L6 -7 Z" fill="#f2c94c" {...KT} />
    </g>
  );
}

function Reeds({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-4 10 Q-6 -4 -8 -14 M0 10 V-18 M4 10 Q6 -2 9 -12" stroke="#5f8a45" strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <rect x={-2.5} y={-26} width={5} height={11} rx={2.5} fill="#8a5a36" {...KT} />
      <rect x={-10.5} y={-21} width={4.5} height={9} rx={2.2} fill="#8a5a36" {...KT} />
    </g>
  );
}

function PalmTree({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <Shadow y={24} rx={13} />
      <path d="M0 24 Q6 6 0 -10" stroke={INK} strokeWidth={6.5} fill="none" strokeLinecap="round" />
      <path d="M0 24 Q6 6 0 -10" stroke="#a0754a" strokeWidth={3.5} fill="none" strokeLinecap="round" />
      {['M0 -10 Q-12 -20 -24 -10', 'M0 -10 Q12 -20 24 -8', 'M0 -10 Q-6 -24 -18 -24', 'M0 -10 Q8 -24 20 -22', 'M0 -10 Q0 -22 4 -28'].map((d) => (
        <g key={d}>
          <path d={d} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
          <path d={d} stroke="#5f9a4e" strokeWidth={4} fill="none" strokeLinecap="round" />
        </g>
      ))}
      <circle cx={-2} cy={-9} r={2.6} fill="#8a5a36" {...KT} />
      <circle cx={3} cy={-8} r={2.6} fill="#8a5a36" {...KT} />
    </g>
  );
}

function Mist({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M-26 6 C-32 6 -32 -4 -24 -4 C-24 -12 -12 -14 -8 -8 C-4 -16 10 -16 12 -6 C20 -10 28 -2 22 6 Z"
      fill="#eef0f8"
      stroke="#8a8fab"
      strokeWidth={2}
      strokeLinejoin="round"
    />
  );
}

function StiltHut({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-9 16 L-7 2 M9 16 L7 2 M0 16 V2" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
      <path d="M-11 2 L-10 -12 H10 L11 2 Z" fill="#a98a5a" {...K} />
      <path d="M-15 -11 L1 -24 L16 -9 Z" fill="#7a8a4a" {...K} />
      <rect x={-3} y={-9} width={6} height={6} fill="#ffd77a" {...KT} />
      <circle cx={18} cy={-14} r={2} fill="#fff3a0" />
      <circle cx={-16} cy={-2} r={1.6} fill="#fff3a0" />
    </g>
  );
}

function Castle() {
  return (
    <g>
      <Shadow y={46} rx={64} ry={7} />
      <path d="M-40 44 V-14 H40 V44 Z" fill="#ece3cf" {...K} />
      {[-40, -24, -8, 8, 24].map((x) => <rect key={x} x={x} y={-22} width={10} height={9} fill="#ece3cf" {...KT} />)}
      <path d="M-12 44 V20 Q0 6 12 20 V44 Z" fill="#7a5a3a" {...K} />
      <path d="M-12 30 H12 M-6 22 V44 M0 18 V44 M6 22 V44" stroke={INK} strokeWidth={1.2} opacity={0.5} />
      <path d="M-62 44 V-18 H-38 V44 Z" fill="#e2d6bc" {...K} />
      <path d="M38 44 V-18 H62 V44 Z" fill="#e2d6bc" {...K} />
      <path d="M-66 -17 Q-50 -52 -34 -17 Z M34 -17 Q50 -52 66 -17 Z" fill="#5b7fb5" {...K} />
      <path d="M-50 -44 V-60 M50 -44 V-60" stroke={INK} strokeWidth={2} />
      <path d="M-50 -60 L-36 -55 L-50 -50 Z" fill="#f0b041" {...KT} />
      <path d="M50 -60 L64 -55 L50 -50 Z" fill="#d4513f" {...KT} />
      <rect x={-54} y={0} width={8} height={11} rx={4} fill="#ffd77a" {...KT} />
      <rect x={46} y={0} width={8} height={11} rx={4} fill="#ffd77a" {...KT} />
      {/* the knights' laundry, drying between the towers */}
      <path d="M-38 -10 Q0 4 38 -10" stroke={INK} strokeWidth={1.2} fill="none" />
      <path d="M-22 -6 h9 v8 h-3 v-3 h-3 v3 h-3 Z" fill="#f2a6a0" {...KT} />
      <path d="M-4 -3 h4 v7 h4 v3 h-8 Z" fill="#9fc7e8" {...KT} />
      <path d="M10 -4 h4 v7 h4 v3 h-8 Z" fill="#9fc7e8" {...KT} />
    </g>
  );
}

// ---------------------------------------------------------------- the decor sets

const DECOR: Record<string, ReactNode[]> = {
  forest: [
    <>
      <Tuft x={-66} y={34} /><Tuft x={60} y={-14} /><Tuft x={-20} y={84} />
      <WizardPine x={-44} y={-52} />
      <PuffTree x={4} y={-66} s={0.95} />
      <WizardPine x={46} y={-48} s={1.05} c="#4f8a52" lean={-1} />
      <MushroomHouse x={-60} y={14} s={0.95} />
      <PuffTree x={62} y={18} s={0.85} c="#6aa654" />
      <WizardPine x={-30} y={62} s={0.95} c="#4f8a52" />
      <PuffTree x={34} y={62} s={0.9} />
    </>,
    <>
      <Flowers pts={[[-70, 30], [56, -20], [-12, 86], [64, 44]]} />
      <PuffTree x={-40} y={-56} s={1.05} />
      <WizardPine x={10} y={-64} s={0.9} />
      <PuffTree x={52} y={-44} s={0.9} c="#6aa654" />
      <WizardPine x={-66} y={16} s={0.85} lean={-1} />
      <StumpWithOwl x={62} y={16} />
      <WizardPine x={-30} y={64} s={0.95} c="#4f8a52" />
      <PuffTree x={30} y={62} s={0.95} c="#6aa654" />
    </>,
    <>
      <WizardPine x={-46} y={-50} s={1.1} c="#4f8a52" />
      <WizardPine x={-14} y={-66} s={0.85} lean={-1} />
      <PuffTree x={36} y={-58} />
      <PuffTree x={-64} y={14} s={0.85} c="#6aa654" />
      <WizardPine x={64} y={12} s={0.9} />
      <MushroomHouse x={-24} y={62} s={0.8} />
      <WizardPine x={28} y={62} s={1} c="#4f8a52" lean={-1} />
    </>,
  ],
  pasture: [
    <>
      <Tuft x={-62} y={14} /><Tuft x={58} y={30} /><Tuft x={22} y={-70} /><Tuft x={-24} y={80} />
      <Flowers pts={[[-50, 40], [40, 44], [66, -6], [-6, -80], [16, 82]]} />
      <Fence x={-76} y={46} w={30} />
      <Sheep x={-34} y={-52} />
      <Sheep x={44} y={-38} s={0.9} flip scarf="#4f86b8" />
      <Sheep x={14} y={60} s={0.85} scarf="#f0b041" />
    </>,
    <>
      <Tuft x={60} y={20} /><Tuft x={-66} y={-8} /><Tuft x={-10} y={86} />
      <Flowers pts={[[-40, -70], [62, -30], [-60, 50], [30, 80]]} d="#c9a6e8" />
      <NappingSheep x={-26} y={-54} />
      <Sheep x={42} y={-44} s={0.85} flip />
      <PuffTree x={-60} y={22} s={0.75} c="#6aa654" />
      <Sheep x={20} y={58} s={0.9} scarf="#5fa05d" />
    </>,
  ],
  fields: [
    <>
      <WheatRows />
      <Windmill x={-36} y={-50} />
      <HayBale x={46} y={-44} s={0.9} />
      <HayBale x={-4} y={64} s={0.8} />
    </>,
    <>
      <WheatRows />
      <Scarecrow x={-38} y={-46} />
      <HayBale x={48} y={-36} s={0.85} />
      <Windmill x={12} y={60} s={0.8} />
    </>,
  ],
  hills: [
    <>
      <ellipse cx={-20} cy={86} rx={62} ry={28} fill="#c97a52" opacity={0.6} />
      <ellipse cx={70} cy={40} rx={34} ry={18} fill="#c97a52" opacity={0.6} />
      <BrickStack x={-40} y={-50} />
      <Kiln x={42} y={-44} />
      <BrickStack x={6} y={60} s={0.9} />
    </>,
    <>
      <ellipse cx={-70} cy={-4} rx={30} ry={16} fill="#c97a52" opacity={0.6} />
      <ellipse cx={30} cy={84} rx={58} ry={26} fill="#c97a52" opacity={0.6} />
      <Kiln x={-34} y={-46} s={0.95} />
      <MinerMole x={44} y={-40} />
      <BrickStack x={-6} y={60} />
    </>,
  ],
  mountains: [
    <>
      <Peak x={42} y={-30} w={34} h={44} c="#a39cbf" />
      <Peak x={-8} y={-24} w={50} h={66} />
      <Peak x={-60} y={46} w={28} h={40} snow={false} c="#a39cbf" />
      <TinyPine x={-70} y={-18} s={0.9} /><TinyPine x={-56} y={-14} s={0.7} /><TinyPine x={66} y={6} s={0.8} />
      <MineMouth x={44} y={58} />
      <TinyPine x={-14} y={76} s={0.8} />
    </>,
    <>
      <Peak x={-30} y={-26} w={44} h={56} c="#a39cbf" />
      <Peak x={34} y={-22} w={42} h={64} />
      <Goat x={34} y={-88} s={0.8} />
      <Peak x={60} y={56} w={24} h={32} snow={false} c="#a39cbf" />
      <TinyPine x={-68} y={10} s={0.8} /><TinyPine x={66} y={10} s={0.7} />
      <MineMouth x={-34} y={62} s={0.9} />
      <TinyPine x={16} y={74} s={0.85} />
    </>,
  ],
  desert: [
    <>
      <path d="M-90 -6 Q-50 -32 -8 -14 T86 -22" stroke="#d8b978" strokeWidth={5} strokeLinecap="round" fill="none" />
      <path d="M-80 52 Q-36 30 4 50 T90 44" stroke="#d8b978" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Cactus x={-40} y={-50} hat />
      <Cactus x={50} y={46} s={0.75} />
      <BuriedKettle x={38} y={-48} />
    </>,
    <>
      <path d="M-86 10 Q-40 -16 0 4 T90 -6" stroke="#d8b978" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Cactus x={36} y={-50} />
      <Cactus x={-46} y={50} s={0.8} hat />
      <path d="M-46 -60 h22 M-40 -66 l4 6 l4 -6" stroke="#b89a68" strokeWidth={2.4} strokeLinecap="round" fill="none" />
    </>,
  ],
  gold: [
    <>
      <CaveGlow x={0} y={-62} />
      <Chest x={-46} y={-30} s={0.9} />
      <Coins x={50} y={-34} />
      <Coins x={-30} y={60} s={0.9} />
      <Coins x={36} y={60} />
      <Sparkle x={-62} y={-60} /><Sparkle x={66} y={-6} s={0.8} /><Sparkle x={2} y={84} s={0.7} />
    </>,
    <>
      <DragonOnHoard x={-6} y={-54} s={0.95} />
      <Chest x={50} y={40} s={0.85} />
      <Coins x={-42} y={58} />
      <Sparkle x={-60} y={10} s={0.7} /><Sparkle x={64} y={-30} /><Sparkle x={10} y={82} s={0.6} />
    </>,
  ],
  sea: [
    <>
      <WaveCurl x={-30} y={-48} /><WaveCurl x={34} y={16} s={0.9} /><WaveCurl x={-24} y={58} s={0.8} />
    </>,
    <>
      <WaveCurl x={30} y={-52} s={0.9} /><WaveCurl x={-40} y={20} s={0.8} />
      <WhaleTail x={20} y={48} s={0.9} />
    </>,
    <>
      <WaveCurl x={-34} y={-36} s={0.8} /><WaveCurl x={40} y={50} s={0.9} />
      <PaperBoat x={-10} y={40} s={0.9} />
    </>,
  ],
  lake: [
    <>
      <ellipse cx={0} cy={6} rx={74} ry={64} fill="#5d9fae" stroke="#3a7585" strokeWidth={2.5} />
      <ellipse cx={-6} cy={-2} rx={56} ry={46} fill="#79b8c0" opacity={0.6} />
      {[[-46, 26, 9], [46, -24, 8], [32, -50, 6]].map(([x, y, r]) => (
        <path key={x} d={`M${x} ${y} m${r} 0 a${r} ${r} 0 1 1 -${r * 0.4} -${r * 0.9} L${x} ${y} Z`} fill="#7cb86a" stroke={INK} strokeWidth={1.4} />
      ))}
      <Frog x={-40} y={-38} s={0.95} />
      <Reeds x={58} y={34} />
    </>,
  ],
  fog: [
    <>
      <Mist x={-30} y={-48} />
      <Mist x={34} y={-6} s={1.15} />
      <Mist x={-18} y={52} s={0.95} />
      <Sparkle x={-56} y={4} s={0.7} c="#ffffff" /><Sparkle x={54} y={-52} s={0.6} c="#ffffff" /><Sparkle x={46} y={56} s={0.8} c="#ffffff" />
      <text x={0} y={16} textAnchor="middle" fontSize={48} fontWeight={800} fill="#ffffff" fillOpacity={0.8} stroke="#8a8fab" strokeWidth={2} fontFamily="Fraunces Variable, serif">?</text>
    </>,
  ],
  swamp: [
    <>
      <ellipse cx={-28} cy={-42} rx={30} ry={13} fill="#5d8a7a" stroke={INK} strokeOpacity={0.4} strokeWidth={2} />
      <ellipse cx={34} cy={22} rx={32} ry={13} fill="#5d8a7a" stroke={INK} strokeOpacity={0.4} strokeWidth={2} />
      <ellipse cx={-16} cy={60} rx={26} ry={10} fill="#5d8a7a" stroke={INK} strokeOpacity={0.4} strokeWidth={2} />
      <Reeds x={-62} y={8} /><Reeds x={58} y={-30} s={0.9} /><Reeds x={46} y={64} s={0.85} />
      <StiltHut x={10} y={-62} s={0.95} />
    </>,
  ],
  oasis: [
    <>
      <ellipse cx={0} cy={-2} rx={52} ry={30} fill="#5d9fae" stroke="#3a7585" strokeWidth={2.5} />
      <path d="M-30 -8 q8 -6 16 0 t16 0" stroke="#bfe3e2" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <PalmTree x={-50} y={-44} />
      <PalmTree x={46} y={-34} s={0.9} flip />
      <PalmTree x={8} y={50} s={1.05} />
    </>,
  ],
  castle: [<Castle />],
};

export function variantCount(terrain: string): number {
  return DECOR[terrain]?.length ?? 1;
}

/** One gradient and one symbol per terrain variant: #ftile-<terrain>-<n>. */
export function FantasyTileDefs() {
  return (
    <defs>
      <clipPath id="ftile-clip">
        <polygon points={hexPoints(R - 4)} />
      </clipPath>
      <pattern id="fgrain" width={72} height={72} patternUnits="userSpaceOnUse">
        <image href={GRAIN} width={72} height={72} />
      </pattern>
      {Object.entries(GROUND).map(([name, [light, base, dark]]) => (
        <radialGradient key={name} id={`fground-${name}`} cx="42%" cy="36%" r="72%">
          <stop offset="0%" stopColor={light} />
          <stop offset="62%" stopColor={base} />
          <stop offset="100%" stopColor={dark} />
        </radialGradient>
      ))}
      {Object.entries(GROUND).flatMap(([name, [, , dark]]) =>
        (DECOR[name] ?? [null]).map((decor, i) => (
          <g id={`ftile-${name}-${i}`} key={`${name}-${i}`}>
            <polygon points={hexPoints(R - 2)} fill={`url(#fground-${name})`} stroke={dark} strokeWidth={3} strokeLinejoin="round" />
            <polygon points={hexPoints(R - 4)} fill="url(#fgrain)" />
            <g clipPath="url(#ftile-clip)">{decor}</g>
            <polygon points={hexPoints(R - 10)} fill="none" stroke="#fffbe8" strokeOpacity={name === 'sea' ? 0.12 : 0.28} strokeWidth={4} strokeLinejoin="round" />
            <polygon points={hexPoints(R - 2)} fill="none" stroke={INK} strokeOpacity={name === 'sea' ? 0.18 : 0.45} strokeWidth={2.2} strokeLinejoin="round" />
          </g>
        )),
      )}
    </defs>
  );
}
