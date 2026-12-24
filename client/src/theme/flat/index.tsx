/**
 * The original flat look: soft pastel tiles, flat shapes, solid offset shadows.
 */
import type { ReactNode } from 'react';
import type { Theme } from '../types';
import { R, hexPoints, shade } from '../shared';

const INK = '#3e3326';
const CREAM = '#fbf3e4';
const SHADOW = 'rgba(62,51,38,.16)';

// Saturated player colours that none of the pastel tiles share; pieces also get a light outline on
// the board (art.Haloed). Check every colour on every terrain in /?gallery.
const PLAYER_COLORS: Record<string, string> = {
  red: '#d13447',
  blue: '#2e64d6',
  orange: '#f47312',
  green: '#178a57',
  purple: '#8446d2',
  brown: '#74482a',
};

const TRACK_COLORS = ['#e9b949', '#4f7cac', '#5e9e5e'];

// ------------------------------------------------------------------ terrain tiles

const T = {
  forest: { base: '#a8c98f', edge: '#8fb377' },
  pasture: { base: '#cfe39a', edge: '#b4cf7c' },
  fields: { base: '#f3d98a', edge: '#e0c06b' },
  hills: { base: '#edb28d', edge: '#d99a73' },
  mountains: { base: '#c6c3d3', edge: '#a9a5bd' },
  desert: { base: '#f1dfae', edge: '#ddc68f' },
  gold: { base: '#f6de93', edge: '#e2c46b' },
  sea: { base: '#8cc5bf', edge: '#8cc5bf' },
  lake: { base: '#b9d796', edge: '#9fc27c' },
  fog: { base: '#c9d3d6', edge: '#b3c0c4' },
  swamp: { base: '#a7bf8c', edge: '#8fa874' },
  oasis: { base: '#f1dfae', edge: '#ddc68f' },
  castle: { base: '#cfc8b6', edge: '#b4ac98' },
} as const;

function terrainColor(t: string): string {
  return (T as Record<string, { base: string }>)[t]?.base ?? '#ddd';
}

function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="#eef3f4">
      <ellipse cx={0} cy={4} rx={28} ry={10} />
      <circle cx={-10} cy={-2} r={11} />
      <circle cx={6} cy={-6} r={14} />
      <circle cx={19} cy={1} r={9} />
    </g>
  );
}

function Pine({ x, y, s = 1, c = '#4f8c5e' }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={20} rx={15} ry={4} fill={SHADOW} />
      <rect x={-3} y={8} width={6} height={12} rx={2} fill="#8b5e3c" />
      <path d="M0 -26 L16 -2 L8 -2 L20 13 L-20 13 L-8 -2 L-16 -2 Z" fill={c} stroke={c} strokeWidth={5} strokeLinejoin="round" />
      <path d="M0 -26 L-16 -2 L-8 -2 L-20 13 L-4 13 Z" fill="#ffffff" opacity={0.14} />
    </g>
  );
}

function RoundTree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={19} rx={14} ry={4} fill={SHADOW} />
      <rect x={-3} y={4} width={6} height={15} rx={2} fill="#8b5e3c" />
      <circle cx={0} cy={-6} r={15} fill="#6da66b" />
      <circle cx={-5} cy={-11} r={5} fill="#ffffff" opacity={0.18} />
    </g>
  );
}

function Sheep({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx={0} cy={15} rx={17} ry={4} fill={SHADOW} />
      <rect x={-9} y={5} width={3.5} height={10} rx={1.5} fill="#5a4a3f" />
      <rect x={5} y={5} width={3.5} height={10} rx={1.5} fill="#5a4a3f" />
      <g fill="#fffaf0">
        <circle cx={-9} cy={-1} r={8} />
        <circle cx={0} cy={-6} r={9} />
        <circle cx={9} cy={-1} r={8} />
        <circle cx={-3} cy={5} r={8} />
        <circle cx={5} cy={5} r={7} />
      </g>
      <circle cx={-4} cy={-8} r={3} fill="#ffffff" />
      <ellipse cx={15} cy={-3} rx={6} ry={7} fill="#5a4a3f" />
      <ellipse cx={11} cy={-8} rx={3} ry={1.6} fill="#5a4a3f" transform="rotate(-25 11 -8)" />
      <circle cx={17} cy={-4} r={1.2} fill={CREAM} />
    </g>
  );
}

function Tuft({ x, y }: { x: number; y: number }) {
  return (
    <path d={`M${x - 6} ${y} q2 -9 4 -10 M${x} ${y} v-11 M${x + 6} ${y} q-2 -9 -4 -10`} stroke="#9cc463" strokeWidth={2.6} strokeLinecap="round" fill="none" />
  );
}

function Sheaf({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const stalks = [-10, -6, -2, 2, 6, 10];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={17} rx={14} ry={4} fill={SHADOW} />
      {stalks.map((dx) => (
        <g key={dx}>
          <path d={`M${dx * 0.3} 16 L${dx} -10`} stroke="#c9902f" strokeWidth={2.2} strokeLinecap="round" />
          <ellipse cx={dx} cy={-14} rx={3} ry={6.5} fill="#e2ad45" transform={`rotate(${dx * 1.6} ${dx} -14)`} />
        </g>
      ))}
      <rect x={-7} y={2} width={14} height={4.5} rx={2} fill="#a9752f" />
    </g>
  );
}

function Bricks({ x, y }: { x: number; y: number }) {
  const rows = [
    [-15, 6, 2],
    [-10, -2, 2],
    [-5, -10, 1],
  ];
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={2} cy={15} rx={22} ry={4} fill={SHADOW} />
      {rows.map(([x0, y0, count], r) =>
        Array.from({ length: count + 1 }, (_, i) => (
          <rect key={`${r}-${i}`} x={x0 + i * 15} y={y0} width={13} height={7} rx={1.5} fill="#c2694a" stroke="#f6d3bc" strokeWidth={1.2} />
        )),
      )}
    </g>
  );
}

function Kiln({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={14} rx={20} ry={4.5} fill={SHADOW} />
      <rect x={5} y={-24} width={7} height={16} rx={1.5} fill="#9a4f36" />
      <path d="M-18 14 Q-18 -14 0 -14 Q18 -14 18 14 Z" fill="#b85c3e" />
      <path d="M-6 14 Q-6 2 0 2 Q6 2 6 14 Z" fill="#5c3526" />
      <circle cx={10} cy={-30} r={4} fill="#ffffff" opacity={0.6} />
      <circle cx={15} cy={-37} r={3} fill="#ffffff" opacity={0.45} />
    </g>
  );
}

function Peak({ x, y, w, h, snow = true }: { x: number; y: number; w: number; h: number; snow?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${-w} 0 L0 ${-h} L${w} 0 Z`} fill="#9c97b3" strokeLinejoin="round" stroke="#9c97b3" strokeWidth={4} />
      <path d={`M0 ${-h} L${w} 0 L${w * 0.15} 0 Z`} fill="#87829f" />
      {snow && (
        <path
          d={`M${-w * 0.34} ${-h * 0.66} L0 ${-h} L${w * 0.34} ${-h * 0.66} L${w * 0.14} ${-h * 0.58} L0 ${-h * 0.68} L${-w * 0.16} ${-h * 0.56} Z`}
          fill="#faf8ff"
        />
      )}
    </g>
  );
}

function Rocks({ x, y, c = '#7f7a95' }: { x: number; y: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={8} rx={18} ry={4} fill={SHADOW} />
      <path d="M-16 8 L-12 -4 L-4 -7 L0 8 Z" fill={c} />
      <path d="M-2 8 L2 -8 L12 -6 L16 8 Z" fill={shade(c, 0.25)} />
      <path d="M2 -8 L6 -9 L12 -6 L7 -4 Z" fill="#ffffff" opacity={0.35} />
    </g>
  );
}

function Cactus({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={18} rx={13} ry={3.5} fill={SHADOW} />
      <rect x={-5} y={-20} width={10} height={38} rx={5} fill="#7fae72" />
      <path d="M-5 2 H-12 Q-14 2 -14 0 V-10" stroke="#7fae72" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 -4 H11 Q13 -4 13 -6 V-14" stroke="#6a9a60" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x={-2} y={-16} width={2} height={30} rx={1} fill="#ffffff" opacity={0.18} />
    </g>
  );
}

function Nugget({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={9} rx={15} ry={3.5} fill={SHADOW} />
      <path d="M-13 8 L-9 -4 L1 -8 L11 -3 L13 8 Z" fill="#e9b840" />
      <path d="M1 -8 L11 -3 L13 8 L4 8 Z" fill="#d19e2a" />
      <path d="M-8 -3 L0 -6 L-3 0 Z" fill="#fff4c4" />
    </g>
  );
}

function Sparkle({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -8 Q1 -1 8 0 Q1 1 0 8 Q-1 1 -8 0 Q-1 -1 0 -8 Z"
      fill="#fffbe6"
    />
  );
}

function Wave({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M-18 0 q4.5 -6 9 0 t9 0 t9 0 t9 0"
      stroke="#b0dcd6"
      strokeWidth={3.5}
      strokeLinecap="round"
      fill="none"
    />
  );
}

const DECOR: Record<string, ReactNode> = {
  forest: (
    <>
      <path d="M-70 30 q20 -8 40 0 M30 -20 q18 -7 36 0 M-20 82 q15 -6 30 0" stroke="#94bb7b" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Pine x={-44} y={-54} />
      <RoundTree x={2} y={-70} s={0.9} />
      <Pine x={44} y={-50} s={1.05} c="#5d9a62" />
      <Pine x={-66} y={6} s={0.85} c="#5d9a62" />
      <RoundTree x={64} y={8} s={0.85} />
      <Pine x={-36} y={58} />
      <Pine x={36} y={60} s={0.9} c="#5d9a62" />
    </>
  ),
  pasture: (
    <>
      <Tuft x={-62} y={14} />
      <Tuft x={58} y={30} />
      <Tuft x={22} y={-68} />
      <Tuft x={-24} y={78} />
      <Tuft x={44} y={74} />
      <path d="M-78 44 h34 M-74 38 v14 M-61 38 v14 M-48 38 v14" stroke="#c49a6c" strokeWidth={3} strokeLinecap="round" />
      <Sheep x={-38} y={-50} />
      <Sheep x={44} y={-36} s={0.9} flip />
      <Sheep x={10} y={58} s={0.85} />
    </>
  ),
  fields: (
    <>
      {[-60, -32, -4, 24, 52, 80, 108].map((k) => (
        <path key={k} d={`M-110 ${k} L110 ${k - 64}`} stroke="#e8c567" strokeWidth={7} strokeLinecap="round" />
      ))}
      <Sheaf x={-40} y={-50} />
      <Sheaf x={42} y={-44} s={0.9} />
      <Sheaf x={-6} y={62} s={0.85} />
    </>
  ),
  hills: (
    <>
      <ellipse cx={-20} cy={84} rx={60} ry={28} fill="#e29a72" />
      <ellipse cx={70} cy={40} rx={34} ry={20} fill="#e29a72" />
      <ellipse cx={-74} cy={-6} rx={26} ry={14} fill="#e29a72" />
      <Bricks x={-40} y={-50} />
      <Kiln x={42} y={-46} />
      <Bricks x={4} y={60} />
    </>
  ),
  mountains: (
    <>
      <Peak x={-4} y={-24} w={52} h={62} />
      <Peak x={38} y={-28} w={34} h={42} />
      <Peak x={-64} y={44} w={30} h={40} snow={false} />
      <Peak x={64} y={52} w={28} h={36} snow={false} />
      <Rocks x={-8} y={66} />
    </>
  ),
  desert: (
    <>
      <path d="M-90 -6 Q-50 -34 -8 -14 T86 -22" stroke="#e6cc8e" strokeWidth={6} strokeLinecap="round" fill="none" />
      <path d="M-80 52 Q-36 30 4 50 T90 44" stroke="#e6cc8e" strokeWidth={6} strokeLinecap="round" fill="none" />
      <Cactus x={-40} y={-52} />
      <Cactus x={48} y={44} s={0.75} />
      <Rocks x={40} y={-56} c="#cdb88a" />
    </>
  ),
  gold: (
    <>
      <path d="M-16 -56 V-80 Q0 -94 16 -80 V-56 Z" fill="#5c4a2e" />
      <path d="M-20 -54 V-80 Q0 -98 20 -80 V-54" stroke="#a9752f" strokeWidth={5} fill="none" strokeLinejoin="round" />
      <Nugget x={-46} y={-38} />
      <Nugget x={48} y={-40} s={0.9} />
      <Nugget x={-30} y={60} s={0.85} />
      <Nugget x={36} y={58} />
      <Sparkle x={-62} y={-60} />
      <Sparkle x={64} y={-6} s={0.8} />
      <Sparkle x={2} y={80} s={0.7} />
      <Sparkle x={-66} y={22} s={0.6} />
    </>
  ),
  sea: (
    <>
      <Wave x={-30} y={-46} />
      <Wave x={30} y={18} s={0.9} />
      <Wave x={-22} y={56} s={0.8} />
    </>
  ),
  swamp: (
    <>
      <ellipse cx={-30} cy={-40} rx={30} ry={13} fill="#7fae9e" />
      <ellipse cx={34} cy={20} rx={34} ry={14} fill="#7fae9e" />
      <ellipse cx={-18} cy={58} rx={26} ry={10} fill="#7fae9e" />
      {[[-62, 6], [56, -38], [10, -64], [52, 62], [-58, 52]].map(([x, y]) => (
        <g key={`${x},${y}`}>
          <path d={`M${x} ${y} v-18 M${x + 6} ${y} v-24 M${x + 12} ${y} v-16`} stroke="#6a8a4a" strokeWidth={3} strokeLinecap="round" />
          <rect x={x + 3.5} y={y - 32} width={5} height={11} rx={2.5} fill="#8b5e3c" />
        </g>
      ))}
    </>
  ),
  oasis: (
    <>
      <ellipse cx={0} cy={-4} rx={50} ry={30} fill="#7fbfc0" />
      <path d="M-30 -10 q8 -6 16 0 t16 0" stroke="#a9dcd8" strokeWidth={3} strokeLinecap="round" fill="none" />
      {[[-48, -40, 1], [44, -30, 0.9], [8, 50, 1.05]].map(([x, y, s]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <ellipse cx={0} cy={30} rx={13} ry={3.5} fill={SHADOW} />
          <path d="M0 30 Q4 10 0 -6" stroke="#9a6a45" strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d="M0 -6 q-16 -6 -24 6 M0 -6 q16 -6 24 6 M0 -6 q-8 -16 -20 -14 M0 -6 q8 -16 20 -14" stroke="#5d9a62" strokeWidth={6} fill="none" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  castle: (
    <>
      <path d="M-60 40 h120 v18 h-120 Z" fill="#b5ad9b" />
      <rect x={-46} y={-30} width={92} height={70} fill="#e4ddcc" stroke="#9c937f" strokeWidth={3} />
      {[-46, -16, 14, 44].map((x) => <rect key={x} x={x - 4} y={-40} width={10} height={12} fill="#e4ddcc" stroke="#9c937f" strokeWidth={3} />)}
      <rect x={-64} y={-52} width={26} height={92} fill="#d6cebb" stroke="#9c937f" strokeWidth={3} />
      <rect x={38} y={-52} width={26} height={92} fill="#d6cebb" stroke="#9c937f" strokeWidth={3} />
      <path d="M-68 -52 L-51 -74 L-34 -52 Z M34 -52 L51 -74 L68 -52 Z" fill="#c2694a" />
      <path d="M-14 40 V12 Q0 -2 14 12 V40 Z" fill="#6b5a44" />
      <line x1={51} y1={-74} x2={51} y2={-92} stroke="#6b5a44" strokeWidth={3} />
      <path d="M52 -92 L68 -86 L52 -80 Z" fill="#f0b041" />
    </>
  ),
  fog: (
    <>
      <Cloud x={-34} y={-46} />
      <Cloud x={30} y={-6} s={1.15} />
      <Cloud x={-20} y={50} s={0.95} />
      <text x={0} y={14} textAnchor="middle" fontSize={44} fontWeight={800} fill="#a7b4b8" fontFamily="Baloo 2, sans-serif">?</text>
    </>
  ),
  lake: (
    <>
      <ellipse cx={0} cy={4} rx={72} ry={62} fill="#7fbfc0" />
      <path d="M-34 -24 q6 -6 12 0 t12 0" stroke="#a9dcd8" strokeWidth={3} strokeLinecap="round" fill="none" />
      <path d="M12 40 q6 -6 12 0 t12 0" stroke="#a9dcd8" strokeWidth={3} strokeLinecap="round" fill="none" />
      {[
        [-44, 26, 9],
        [46, -20, 8],
        [32, -46, 6],
      ].map(([x, y, r]) => (
        <path key={x} d={`M${x} ${y} m${r} 0 a${r} ${r} 0 1 1 -${r * 0.4} -${r * 0.9} L${x} ${y} Z`} fill="#7db36a" />
      ))}
      <path d="M-70 -40 v-16 M-64 -38 v-20 M-58 -40 v-14" stroke="#6a9a60" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
};

/** SVG defs with one reusable symbol per terrain; tiles reference them with <use>. */
function TileDefs() {
  return (
    <defs>
      <clipPath id="hex-clip">
        <polygon points={hexPoints(R - 4)} />
      </clipPath>
      {Object.entries(T).map(([name, c]) => (
        <g id={`tile-${name}`} key={name}>
          <polygon points={hexPoints(R - 2)} fill={c.base} stroke={c.edge} strokeWidth={4} strokeLinejoin="round" />
          <g clipPath="url(#hex-clip)">{DECOR[name]}</g>
        </g>
      ))}
    </defs>
  );
}

function NumberToken({ n, x, y, hot }: { n: number; x: number; y: number; hot?: boolean }) {
  const red = n === 6 || n === 8;
  const pips = 6 - Math.abs(7 - n);
  return (
    <g transform={`translate(${x} ${y})`} className={hot ? 'token-hot' : undefined}>
      <circle cx={2.5} cy={3.5} r={27} fill={SHADOW} />
      <circle r={27} fill="#fff7e6" stroke={hot ? '#f0b041' : '#e3cfae'} strokeWidth={hot ? 5 : 2.5} />
      <text y={6} textAnchor="middle" className="token-num" fill={red ? '#c2524a' : INK}>
        {n}
      </text>
      {Array.from({ length: pips }, (_, i) => (
        <circle key={i} cx={(i - (pips - 1) / 2) * 5.5} cy={16} r={2} fill={red ? '#c2524a' : INK} />
      ))}
    </g>
  );
}

// ------------------------------------------------------------------ pieces

function Settlement({ c }: { c: string }) {
  const d = shade(c);
  return (
    <g>
      <ellipse cx={0} cy={14} rx={17} ry={4.5} fill={SHADOW} />
      <path d="M-13 13 V-1 L0 -13 L13 -1 V13 Z" fill={c} stroke={d} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M-17 0 L0 -16 L17 0" fill="none" stroke={d} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={-4} y={3} width={8} height={10} rx={1.5} fill={CREAM} />
    </g>
  );
}

function FlatWall() {
  return (
    <g>
      <rect x={-30} y={5} width={60} height={13} rx={3} fill="#b7ae9e" stroke="#8c8273" strokeWidth={2} />
      <path d="M-20 5 v13 M-6 5 v13 M8 5 v13 M22 5 v13 M-30 11.5 h60" stroke="#8c8273" strokeWidth={1.4} />
    </g>
  );
}

function City({ c, wall, metro }: { c: string; wall?: boolean; metro?: string | null }) {
  if (metro === 'trade' || metro === 'politics' || metro === 'science') {
    const Metro = { trade: MetroTrade, politics: MetroPolitics, science: MetroScience }[metro];
    return (
      <g transform="scale(1.1)">
        <ellipse cx={1} cy={17} rx={32} ry={5} fill={SHADOW} />
        {wall && <FlatWall />}
        <Metro c={c} />
      </g>
    );
  }
  const d = shade(c);
  return (
    <g>
      <ellipse cx={1} cy={17} rx={wall ? 30 : 25} ry={5} fill={SHADOW} />
      {wall && <FlatWall />}
      <path d="M-22 14 V0 L-11 -10 L0 0 V-19 H22 V14 Z" fill={c} stroke={d} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M-25 2 L-11 -12 L2 1" fill="none" stroke={d} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-2 -19 H24" stroke={d} strokeWidth={4.5} strokeLinecap="round" />
      <rect x={-15} y={3} width={7} height={7} rx={1} fill={CREAM} />
      <rect x={6} y={-12} width={7} height={7} rx={1} fill={CREAM} />
      <rect x={6} y={3} width={8} height={11} rx={1.5} fill={CREAM} />
    </g>
  );
}

/** Trade metropolis: market hall with a golden dome and a striped awning. */
function MetroTrade({ c }: { c: string }) {
  const d = shade(c), gold = TRACK_COLORS[0], gd = shade(gold);
  return (
    <g strokeLinejoin="round">
      <path d="M-11 -11 Q-11 -31 0 -32 Q11 -31 11 -11 Z" fill={gold} stroke={gd} strokeWidth={2.5} />
      <line x1={0} y1={-32} x2={0} y2={-36} stroke={gd} strokeWidth={2.2} />
      <circle cx={0} cy={-39.5} r={3.8} fill={gold} stroke={gd} strokeWidth={2} />
      <rect x={-24} y={-11} width={48} height={25} rx={3} fill={c} stroke={d} strokeWidth={2.5} />
      <path d="M-27 -11 H27" stroke={d} strokeWidth={4.5} strokeLinecap="round" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M${-20 + 8 * i} -3 h8 l-0.8 6 h-6.4 Z`} fill={i % 2 ? gold : CREAM} />
      ))}
      <path d="M-20 -3 H20 L19 3 H-19 Z" fill="none" stroke={d} strokeWidth={1.6} />
      <rect x={-18} y={6} width={6} height={6} rx={1} fill={CREAM} />
      <rect x={12} y={6} width={6} height={6} rx={1} fill={CREAM} />
      <path d="M-4.5 14 V8 Q0 4 4.5 8 V14 Z" fill={CREAM} />
      <rect x={24} y={5} width={10} height={9} rx={1.5} fill="#d4a373" stroke="#a5784c" strokeWidth={1.6} />
      <path d="M24 9.5 H34" stroke="#a5784c" strokeWidth={1.2} />
    </g>
  );
}

/** Politics metropolis: castle keep between two turrets, flying the council banner. */
function MetroPolitics({ c }: { c: string }) {
  const d = shade(c), blue = TRACK_COLORS[1];
  return (
    <g strokeLinejoin="round">
      <rect x={-28} y={-5} width={12} height={19} rx={1.5} fill={c} stroke={d} strokeWidth={2.2} />
      <path d="M-30 -4 L-22 -20 L-14 -4 Z" fill={d} stroke={d} strokeWidth={2} />
      <rect x={16} y={-5} width={12} height={19} rx={1.5} fill={c} stroke={d} strokeWidth={2.2} />
      <path d="M14 -4 L22 -20 L30 -4 Z" fill={d} stroke={d} strokeWidth={2} />
      <path d="M-14 14 V-24 H-10 V-28 H-4 V-24 H4 V-28 H10 V-24 H14 V14 Z" fill={c} stroke={d} strokeWidth={2.5} />
      <line x1={0} y1={-24} x2={0} y2={-42} stroke={d} strokeWidth={2.5} strokeLinecap="round" />
      <path d="M1 -42 L14 -37.5 L1 -33 Z" fill={blue} stroke={d} strokeWidth={1.5} />
      <path d="M-6 -19 H6 V-4 L0 -8 L-6 -4 Z" fill={blue} stroke={shade(blue)} strokeWidth={1.4} />
      <path d="M-3.5 -11 V-15 L-1.7 -13 L0 -16 L1.7 -13 L3.5 -15 V-11 Z" fill={CREAM} />
      <path d="M-5 14 V5 Q0 0 5 5 V14 Z" fill={CREAM} />
      <rect x={-24} y={1} width={4} height={6} rx={1} fill={CREAM} />
      <rect x={20} y={1} width={4} height={6} rx={1} fill={CREAM} />
    </g>
  );
}

/** Science metropolis: observatory dome with a telescope and the academy's pennant. */
function MetroScience({ c }: { c: string }) {
  const d = shade(c), green = TRACK_COLORS[2];
  return (
    <g strokeLinejoin="round">
      <rect x={-29} y={-2} width={22} height={16} rx={2} fill={c} stroke={d} strokeWidth={2.2} />
      <path d="M-31 -2 Q-18 -15 -5 -2" fill="none" stroke={d} strokeWidth={4} strokeLinecap="round" />
      <line x1={-18} y1={-9} x2={-18} y2={-22} stroke={d} strokeWidth={2} strokeLinecap="round" />
      <path d="M-17 -22 L-7 -18.5 L-17 -15 Z" fill={green} stroke={d} strokeWidth={1.4} />
      <path d="M-25 14 V6 Q-22.5 3 -20 6 V14 Z" fill={CREAM} />
      <path d="M-16 14 V6 Q-13.5 3 -11 6 V14 Z" fill={CREAM} />
      <rect x={-6} y={-12} width={26} height={26} rx={2} fill={c} stroke={d} strokeWidth={2.5} />
      <path d="M-9 -11 Q-9 -34 7 -35 Q23 -34 23 -11 Z" fill={CREAM} stroke={d} strokeWidth={2.5} />
      <path d="M4 -34.5 Q2.5 -24 2.5 -11 H9.5 Q9.5 -24 10 -34.5 Z" fill={d} />
      <g transform="rotate(-34 7 -24)">
        <rect x={5} y={-28} width={23} height={6} rx={2} fill={green} stroke={shade(green)} strokeWidth={1.6} />
        <rect x={26} y={-29.5} width={5} height={9} rx={1.5} fill={green} stroke={shade(green)} strokeWidth={1.6} />
      </g>
      <path d="M30 -48 l1.6 3.4 3.6 .5 -2.6 2.5 .6 3.6 -3.2 -1.7 -3.2 1.7 .6 -3.6 -2.6 -2.5 3.6 -.5 Z" fill={TRACK_COLORS[0]} stroke={INK} strokeWidth={1} />
      <circle cx={7} cy={-2} r={3} fill={CREAM} />
      <path d="M3 14 V8 Q7 4 11 8 V14 Z" fill={CREAM} />
    </g>
  );
}

function Ship({ c }: { c: string }) {
  const d = shade(c);
  return (
    <g>
      <ellipse cx={0} cy={12} rx={18} ry={3.5} fill="rgba(40,70,70,.25)" />
      <line x1={0} y1={3} x2={0} y2={-20} stroke={d} strokeWidth={2.5} strokeLinecap="round" />
      <path d="M2 -19 L15 -2 H2 Z" fill={CREAM} stroke={d} strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M-2 -15 L-11 -2 H-2 Z" fill={CREAM} stroke={d} strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M-18 1 H18 L11 11 H-11 Z" fill={c} stroke={d} strokeWidth={2.2} strokeLinejoin="round" />
    </g>
  );
}

function Knight({ c, level, active }: { c: string; level: number; active: boolean }) {
  const d = shade(c);
  return (
    <g opacity={active ? 1 : 0.72}>
      <ellipse cx={0} cy={17} rx={15} ry={4} fill={SHADOW} />
      <circle r={17} fill={active ? c : CREAM} stroke={active ? '#f0b041' : c} strokeWidth={active ? 4.5 : 3.5} strokeDasharray={active ? undefined : '5 3.5'} />
      <path d="M-8 7 V-1 Q-8 -10 0 -10 Q8 -10 8 -1 V7 Z" fill={active ? CREAM : c} />
      <rect x={-6.5} y={-2.5} width={13} height={3} rx={1.2} fill={active ? d : CREAM} />
      <path d="M0 -10 Q4 -17 9 -16" stroke={active ? CREAM : c} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      {Array.from({ length: level }, (_, i) => (
        <circle key={i} cx={(i - (level - 1) / 2) * 9} cy={-23} r={3.6} fill={c} stroke={CREAM} strokeWidth={1.8} />
      ))}
    </g>
  );
}

function Robber() {
  return (
    <g>
      <ellipse cx={0} cy={23} rx={17} ry={5} fill="rgba(40,30,20,.28)" />
      <path d="M-15 22 Q-17 -2 -8 -8 L8 -8 Q17 -2 15 22 Z" fill="#4a4255" />
      <path d="M-15 22 Q-17 -2 -8 -8 L-2 -8 Q-8 4 -6 22 Z" fill="#ffffff" opacity={0.08} />
      <circle cx={0} cy={-15} r={12} fill="#4a4255" />
      <ellipse cx={0} cy={-13} rx={7.5} ry={6.5} fill="#2e2836" />
      <circle cx={-2.8} cy={-13} r={1.7} fill="#f6e7c8" />
      <circle cx={2.8} cy={-13} r={1.7} fill="#f6e7c8" />
    </g>
  );
}

function Pirate() {
  return (
    <g>
      <ellipse cx={0} cy={16} rx={24} ry={4} fill="rgba(20,40,40,.3)" />
      <line x1={0} y1={4} x2={0} y2={-28} stroke="#2e2836" strokeWidth={3} strokeLinecap="round" />
      <path d="M2 -27 L20 -4 H2 Z" fill="#2e2836" />
      <path d="M-2 -22 L-15 -4 H-2 Z" fill="#2e2836" />
      <circle cx={9} cy={-11} r={3} fill="#f6e7c8" />
      <path d="M-24 2 H24 L15 15 H-15 Z" fill="#4a4255" />
    </g>
  );
}

function Camel() {
  return (
    <g>
      <ellipse cx={0} cy={11} rx={16} ry={3.5} fill={SHADOW} />
      <path d="M-13 9 v-9 M-7 9 v-8 M5 9 v-8 M11 9 v-9" stroke="#8b5e3c" strokeWidth={3} strokeLinecap="round" />
      <path d="M-15 0 Q-14 -12 -6 -10 Q-2 -18 3 -10 Q8 -14 12 -6 L14 -14 Q18 -18 21 -14 L20 -10 L16 -9 L14 2 Q0 6 -15 0 Z" fill="#d2a465" stroke="#9a6a45" strokeWidth={1.6} strokeLinejoin="round" />
    </g>
  );
}

function Barbarian() {
  return (
    <g>
      <ellipse cx={0} cy={11} rx={8} ry={2.5} fill="rgba(40,30,20,.3)" />
      <path d="M-7 11 L-5 -2 L5 -2 L7 11 Z" fill="#5b4a5e" />
      <circle cx={0} cy={-7} r={6} fill="#5b4a5e" />
      <path d="M-6 -10 l-4 -5 M6 -10 l4 -5" stroke="#e8dcc4" strokeWidth={2.2} strokeLinecap="round" />
    </g>
  );
}

function PathKnight({ c, moved }: { c: string; moved?: boolean }) {
  const d = shade(c);
  return (
    <g opacity={moved ? 0.75 : 1}>
      <ellipse cx={0} cy={15} rx={11} ry={3} fill={SHADOW} />
      <path d="M0 -15 L12 -10 V1 Q12 10 0 15 Q-12 10 -12 1 V-10 Z" fill={c} stroke={d} strokeWidth={2.2} strokeLinejoin="round" />
      <path d="M0 -9 V9 M-6 -1 H6" stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

function MerchantTent({ c }: { c: string }) {
  const d = shade(c);
  return (
    <g>
      <ellipse cx={0} cy={12} rx={16} ry={4} fill={SHADOW} />
      <path d="M-14 11 L0 -14 L14 11 Z" fill={c} stroke={d} strokeWidth={2.2} strokeLinejoin="round" />
      <path d="M0 -14 L-4 11 H4 Z" fill={CREAM} />
      <circle cx={0} cy={-16} r={2.5} fill={d} />
    </g>
  );
}

// ------------------------------------------------------------------ resource icons

const RES_COLORS: Record<string, string> = {
  brick: '#e29a72',
  lumber: '#7fb26f',
  wool: '#d5e8a3',
  grain: '#f3d98a',
  ore: '#aaa5c0',
  paper: '#efe2c2',
  cloth: '#c9a6cf',
  coin: '#e9c46a',
  any: '#fbf3e4',
};

const ICONS: Record<string, ReactNode> = {
  brick: (
    <g stroke={CREAM} strokeWidth={1.2}>
      <rect x={-10} y={1} width={9.5} height={6} rx={1} fill="#c2694a" />
      <rect x={0.5} y={1} width={9.5} height={6} rx={1} fill="#c2694a" />
      <rect x={-5} y={-6} width={10} height={6} rx={1} fill="#c2694a" />
    </g>
  ),
  lumber: (
    <g>
      <rect x={-10} y={-5} width={18} height={10} rx={2} fill="#9a6a45" />
      <ellipse cx={8} cy={0} rx={4} ry={5} fill="#e8c79a" stroke="#9a6a45" strokeWidth={1.4} />
      <circle cx={8} cy={0} r={1.6} fill="#9a6a45" />
      <path d="M-6 -2 h8 M-8 2 h6" stroke="#7d5232" strokeWidth={1.2} strokeLinecap="round" />
    </g>
  ),
  wool: (
    <g>
      <g fill="#ffffff" stroke="#d6cbb7" strokeWidth={0.8}>
        <circle cx={-4} cy={-1} r={5} />
        <circle cx={2} cy={-3} r={5} />
        <circle cx={1} cy={3} r={5} />
        <circle cx={-5} cy={4} r={4} />
      </g>
      <ellipse cx={8} cy={-1} rx={3.4} ry={4} fill="#5a4a3f" />
    </g>
  ),
  grain: (
    <g>
      <path d="M0 10 V-9" stroke="#b07a2e" strokeWidth={1.6} strokeLinecap="round" />
      {[-7, -2, 3].map((y) => (
        <g key={y}>
          <ellipse cx={-3} cy={y} rx={2.4} ry={4} fill="#d9a441" transform={`rotate(-30 -3 ${y})`} />
          <ellipse cx={3} cy={y} rx={2.4} ry={4} fill="#d9a441" transform={`rotate(30 3 ${y})`} />
        </g>
      ))}
      <ellipse cx={0} cy={-10} rx={2.2} ry={3.6} fill="#d9a441" />
    </g>
  ),
  ore: (
    <g>
      <path d="M-10 7 L-7 -4 L-1 -8 L2 7 Z" fill="#7f7a95" />
      <path d="M0 7 L3 -6 L9 -3 L10 7 Z" fill="#65607b" />
      <path d="M-6 -3 L-2 -6 L-3 -1 Z" fill="#ffffff" opacity={0.5} />
    </g>
  ),
  paper: (
    <g>
      <rect x={-8} y={-8} width={14} height={16} rx={2} fill="#fffaf0" stroke="#b9a37a" strokeWidth={1.2} />
      <rect x={4} y={-9} width={5} height={18} rx={2.5} fill="#d8c294" />
      <path d="M-5 -4 h7 M-5 0 h7 M-5 4 h5" stroke="#b9a37a" strokeWidth={1.2} strokeLinecap="round" />
    </g>
  ),
  cloth: (
    <g>
      <path d="M-10 -6 Q0 -10 10 -6 V6 Q0 2 -10 6 Z" fill="#9b6ea4" />
      <path d="M-10 -1 Q0 -5 10 -1" stroke="#e7d2ea" strokeWidth={1.4} fill="none" />
      <path d="M-10 3 Q0 -1 10 3" stroke="#e7d2ea" strokeWidth={1.4} fill="none" />
    </g>
  ),
  coin: (
    <g>
      <circle r={9} fill="#e3ad2f" />
      <circle r={6.5} fill="#f2c94c" stroke="#c7921f" strokeWidth={1.2} />
      <rect x={-1.5} y={-3.5} width={3} height={7} rx={1} fill="#c7921f" />
    </g>
  ),
  gold: (
    <g>
      <circle r={9.5} fill="#e9b840" stroke="#b9861f" strokeWidth={1.4} />
      <circle r={6.5} fill="#f6d36b" />
      <path d="M0 -4 L1.2 -1.2 L4 -1 L1.8 1 L2.5 4 L0 2.4 L-2.5 4 L-1.8 1 L-4 -1 L-1.2 -1.2 Z" fill="#b9861f" />
    </g>
  ),
  fish: (
    <g>
      <path d="M-9 0 Q-2 -7 5 0 Q-2 7 -9 0 Z" fill="#5f9fb0" />
      <path d="M5 0 L10 -5 V5 Z" fill="#5f9fb0" />
      <circle cx={-5} cy={-1} r={1.2} fill={CREAM} />
    </g>
  ),
  any: (
    <g>
      <text y={4} textAnchor="middle" fontSize={11} fontWeight={700} fill={INK} fontFamily="Baloo 2, sans-serif">
        ?
      </text>
    </g>
  ),
};

// ------------------------------------------------------------------ board furniture

function Road({ c, x1, y1, x2, y2 }: { c: string; x1: number; y1: number; x2: number; y2: number }) {
  return (
    <g>
      <line x1={x1 + 1.5} y1={y1 + 2.5} x2={x2 + 1.5} y2={y2 + 2.5} stroke="rgba(62,51,38,.2)" strokeWidth={14} strokeLinecap="round" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth={19} strokeLinecap="round" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={shade(c)} strokeWidth={14} strokeLinecap="round" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={8.5} strokeLinecap="round" />
    </g>
  );
}

function Bridge({ c }: { c: string }) {
  return (
    <g>
      <rect x={-40} y={-11} width={80} height={22} rx={5} fill="#c79a62" stroke="#7d5232" strokeWidth={3} />
      <path d="M-30 -11 v22 M-15 -11 v22 M0 -11 v22 M15 -11 v22 M30 -11 v22" stroke="#9a6a45" strokeWidth={2} />
      <rect x={-40} y={-15} width={80} height={6} rx={3} fill={c} stroke={shade(c)} strokeWidth={1.5} />
      <rect x={-40} y={9} width={80} height={6} rx={3} fill={c} stroke={shade(c)} strokeWidth={1.5} />
    </g>
  );
}

function River({ d }: { d: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke="#5fa3b8" strokeWidth={26} />
      <path d={d} stroke="#9fd3de" strokeWidth={11} />
    </g>
  );
}

function Harbor({ cx, cy, a, b, type }: { cx: number; cy: number; a: { x: number; y: number }; b: { x: number; y: number }; type: string }) {
  return (
    <g>
      {[a, b].map((p, i) => (
        <line key={i} x1={p.x} y1={p.y} x2={p.x + (cx - p.x) * 0.62} y2={p.y + (cy - p.y) * 0.62} stroke="#b0844f" strokeWidth={7} strokeLinecap="round" />
      ))}
      <circle cx={cx + 2} cy={cy + 3} r={21} fill="rgba(40,70,70,.22)" />
      <circle cx={cx} cy={cy} r={21} fill={CREAM} stroke="#b0844f" strokeWidth={3} />
      {type === 'any' ? (
        <text x={cx} y={cy + 6} textAnchor="middle" className="harbor-text">3:1</text>
      ) : (
        <>
          <g transform={`translate(${cx} ${cy - 6}) scale(0.85)`}>{ICONS[type] ?? ICONS.any}</g>
          <text x={cx} y={cy + 14} textAnchor="middle" className="harbor-text small">2:1</text>
        </>
      )}
    </g>
  );
}

function FishingGround({ cx, cy, n }: { cx: number; cy: number; n: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={20} fill="#d4ecef" stroke="#5f9fb0" strokeWidth={3} strokeDasharray="5 3" />
      <g transform={`translate(${cx} ${cy - 7}) scale(0.85)`}>{ICONS.fish}</g>
      <text x={cx} y={cy + 14} textAnchor="middle" className="harbor-text small">{n}</text>
    </g>
  );
}

function Conquered() {
  return (
    <g>
      <polygon points={hexPoints(R - 6)} fill="rgba(60,40,70,.32)" />
      <circle r={27} fill="#5b4a5e" stroke="#3b2f3d" strokeWidth={2.5} />
    </g>
  );
}

function LakeTag() {
  return (
    <g>
      <rect x={-34} y={-14} width={68} height={28} rx={14} fill="#fff7e6" stroke="#e3cfae" strokeWidth={2} />
      <text y={6} textAnchor="middle" className="token-small">2 3 11 12</text>
    </g>
  );
}

/** A lighthouse keeper's gull in a sailor cap. */
function Narrator({ mood = 'idle' }: { mood?: 'idle' | 'happy' | 'oops' }) {
  return (
    <g>
      <circle cx={50} cy={50} r={48} fill="#8cc5bf" />
      <path d="M8 74 q12 -8 24 0 t24 0 t24 0 t24 0" stroke="#b0dcd6" strokeWidth={4} fill="none" strokeLinecap="round" />
      <ellipse cx={52} cy={62} rx={24} ry={20} fill="#ffffff" />
      <path d="M30 60 Q20 66 26 78 Q40 72 44 62 Z" fill="#c6c3d3" />
      <circle cx={54} cy={38} r={16} fill="#ffffff" />
      <path d="M66 40 L82 44 L66 47 Z" fill={mood === 'oops' ? '#e29a72' : '#f0b041'} />
      {mood === 'happy' ? (
        <path d="M54 35 q4 -4 8 0" stroke={INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      ) : (
        <circle cx={58} cy={36} r={2.8} fill={INK} />
      )}
      <path d="M38 27 Q54 14 70 27 Z" fill="#4f86b8" />
      <rect x={36} y={25} width={36} height={6} rx={3} fill="#fbf3e4" />
    </g>
  );
}

const flat: Theme = {
  id: 'flat',
  cssId: 'flat',
  name: { vi: 'Phẳng', en: 'Flat' },
  blurb: { vi: 'Minh hoạ phẳng ấm áp: hình khối gọn, màu dịu.', en: 'Cozy flat illustration: clean shapes, soft colours.' },
  palette: { player: PLAYER_COLORS, track: TRACK_COLORS, res: RES_COLORS, ink: INK, paper: CREAM, shadow: SHADOW },
  terrainColor,
  TileDefs,
  tileHref: (terrain) => `#tile-${terrain}`,
  NumberToken,
  Settlement,
  City,
  Road,
  Bridge,
  Ship,
  Knight,
  Robber,
  Pirate,
  Camel,
  Barbarian,
  PathKnight,
  MerchantTent,
  River,
  Harbor,
  FishingGround,
  Conquered,
  LakeTag,
  icons: ICONS,
  Narrator,
  narratorName: { vi: 'Bác Hải Âu', en: 'Captain Gull' },
};

export default flat;
