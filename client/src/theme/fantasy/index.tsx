/**
 * Cozy fantasy: storybook tiles with ink outlines, chubby pieces with a sense of humour
 * (knights doze off when inactive, the robber is a raccoon, the pirate's captain is a cat).
 */
import type { Theme } from '../types';
import { R, hexPoints, shade, tint, hash01 } from '../shared';
import { FantasyTileDefs, GROUND, INK, variantCount } from './tiles';
import { ICONS } from './icons';

const PAPER = '#f6e9cc';
/** The light outline that lifts pieces off the tiles (also --piece-halo in theme.css). */
const HALO = '#fff8e8';
const SH = 'rgba(58,38,24,.22)';
const K = { stroke: INK, strokeWidth: 2.1, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const KT = { ...K, strokeWidth: 1.5 };
const dark = (c: string) => shade(c, 0.45, '#2a1a10');

// Deep, saturated player colours: the tiles are light and earthy (greens, wheat, terracotta, lavender,
// teal), so pieces must differ from them in depth as well as hue. A piece also gets a light outline on
// the board (art.Haloed). Check every colour on every terrain in /?gallery.
const PLAYER: Record<string, string> = {
  red: '#c42a3c',
  blue: '#2557c8',
  orange: '#f0700e',
  green: '#13804f',
  purple: '#7a3ec6',
  brown: '#6b4226',
};

const TRACK = ['#e4ae2c', '#3f6fae', '#4f9a52'];

const RES: Record<string, string> = {
  brick: '#eda482',
  lumber: '#a3cc87',
  wool: '#e9f2cb',
  grain: '#f7dd8e',
  ore: '#c3bddb',
  paper: '#f5e9cb',
  cloth: '#dcbde2',
  coin: '#f2d47e',
  any: '#f8eed6',
};

function Shadow({ y, rx, ry = 4.5 }: { y: number; rx: number; ry?: number }) {
  return <ellipse cx={1} cy={y} rx={rx} ry={ry} fill={SH} />;
}

function Star({ x, y, r = 4 }: { x: number; y: number; r?: number }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return <polygon points={pts} fill="#f6c94c" stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />;
}

// ---------------------------------------------------------------- tokens

function NumberToken({ n, x, y, hot }: { n: number; x: number; y: number; hot?: boolean }) {
  const red = n === 6 || n === 8;
  const pips = 6 - Math.abs(7 - n);
  const ink = red ? '#b23a30' : INK;
  return (
    <g transform={`translate(${x} ${y})`} className={hot ? 'token-hot' : undefined}>
      <circle cx={2} cy={3.5} r={27} fill={SH} />
      <circle r={27} fill="#fbf1d9" stroke={hot ? '#f2a93b' : INK} strokeWidth={hot ? 4.5 : 2.2} />
      <circle r={22} fill="none" stroke={INK} strokeOpacity={0.25} strokeWidth={1.2} strokeDasharray="2 3" />
      <text y={6} textAnchor="middle" className="token-num" fill={ink}>{n}</text>
      {Array.from({ length: pips }, (_, i) => (
        <circle key={i} cx={(i - (pips - 1) / 2) * 5.5} cy={15.5} r={1.9} fill={ink} />
      ))}
    </g>
  );
}

// ---------------------------------------------------------------- buildings

function Settlement({ c }: { c: string }) {
  return (
    <g transform="scale(1.15)">
      <Shadow y={15} rx={18} />
      <path d="M5 -9 V-19 H10 V-5" fill="#a9785a" {...KT} />
      <path d="M-12 15 V-1 Q0 -3 12 -1 V15 Z" fill="#f6e8c8" {...K} />
      <path d="M-18 2 Q-12 -9 -1 -18 Q1 -19 3 -17 Q12 -9 18 2 Q0 -3 -18 2 Z" fill={c} {...K} />
      <path d="M-10 -5 Q-5 -11 0 -14" stroke={tint(c, 0.45)} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <path d="M-4 15 V8 Q0 3 4 8 V15 Z" fill={dark(c)} {...KT} />
      <circle cx={7.5} cy={6.5} r={2.6} fill="#ffd77a" {...KT} />
    </g>
  );
}

function Wall() {
  return (
    <g>
      <path d="M-31 20 V9 H31 V20 Z" fill="#c9bea6" {...K} />
      {[-31, -21, -11, -1, 9, 19].map((x) => <rect key={x} x={x} y={5} width={6} height={5} fill="#c9bea6" {...KT} />)}
      <path d="M-31 14.5 H31 M-24 9 V14.5 M-12 14.5 V20 M0 9 V14.5 M12 14.5 V20 M24 9 V14.5" stroke={INK} strokeWidth={1} opacity={0.5} />
    </g>
  );
}

function City({ c, wall, metro }: { c: string; wall?: boolean; metro?: string | null }) {
  if (metro === 'trade' || metro === 'politics' || metro === 'science') {
    const Metro = { trade: MetroTrade, politics: MetroPolitics, science: MetroScience }[metro];
    return (
      <g transform="scale(1.15)">
        <Metro c={c} />
        {wall && <Wall />}
      </g>
    );
  }
  return (
    <g transform="scale(1.1)">
      <Shadow y={18} rx={wall ? 31 : 26} ry={5} />
      {/* tower */}
      <path d="M2 18 V-14 H18 V18 Z" fill="#efe2c4" {...K} />
      <path d="M-1 -13 Q10 -40 21 -13 Z" fill={c} {...K} />
      <path d="M4 -17 Q8 -28 11 -31" stroke={tint(c, 0.45)} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <path d="M10 -34 V-48" stroke={INK} strokeWidth={1.8} />
      <path d="M10 -48 L23 -44 L10 -40 Z" fill={c} {...KT} />
      <rect x={7} y={-6} width={6} height={8} rx={3} fill="#ffd77a" {...KT} />
      {/* house */}
      <path d="M-22 18 V2 Q-11 0 2 2 V18 Z" fill="#f6e8c8" {...K} />
      <path d="M-27 4 Q-20 -6 -11 -13 Q-9 -14 -7 -12 Q2 -5 6 4 Q-10 1 -27 4 Z" fill={c} {...K} />
      <path d="M-14 18 V11 Q-10 6 -6 11 V18 Z" fill={dark(c)} {...KT} />
      <circle cx={-18} cy={9} r={2.4} fill="#ffd77a" {...KT} />
      {wall && <Wall />}
    </g>
  );
}

/** Trade metropolis: a guildhall under a golden dome, with an awning and goods at the door. */
function MetroTrade({ c }: { c: string }) {
  const gold = TRACK[0];
  return (
    <g>
      <Shadow y={19} rx={36} ry={5} />
      <path d="M-35 19 Q-37 10 -31 7 Q-29 4 -27 7 Q-23 10 -25 19 Z" fill="#ead39c" {...KT} />
      <path d="M-31 7 Q-29 9 -27 7" stroke={INK} strokeWidth={1} fill="none" />
      <path d="M-26 19 V-2 H26 V19 Z" fill="#f3e3c2" {...K} />
      <path d="M-11 -13 Q-11 -34 0 -36 Q11 -34 11 -13 Z" fill={gold} {...K} />
      <path d="M-5 -17 Q-6 -27 -1.5 -31" stroke={tint(gold, 0.55)} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <path d="M0 -36 V-41" stroke={INK} strokeWidth={1.8} />
      <circle cx={0} cy={-45} r={4.6} fill="#f6c94c" {...KT} />
      <path d="M-1.6 -45 H1.6 M0 -46.8 V-43.2" stroke={INK} strokeWidth={1.2} strokeLinecap="round" />
      <path d="M-30 -1 L-22 -13 H22 L30 -1 Z" fill={c} {...K} />
      <path d="M-24 -5 L-19 -10" stroke={tint(c, 0.45)} strokeWidth={2.2} strokeLinecap="round" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M${-20 + 8 * i} 3 h8 l-0.8 6 h-6.4 Z`} fill={i % 2 ? c : '#fbf1d9'} />
      ))}
      <path d="M-20 3 H20 L19 9 Q14 12 9.6 9 Q5 12 0 9 Q-5 12 -9.6 9 Q-14 12 -19 9 Z" fill="none" {...KT} />
      <path d="M-5 19 V14 Q0 9 5 14 V19 Z" fill={dark(c)} {...KT} />
      <rect x={-21} y={12} width={6} height={6} rx={2} fill="#ffd77a" {...KT} />
      <rect x={15} y={12} width={6} height={6} rx={2} fill="#ffd77a" {...KT} />
      <rect x={24} y={9} width={11} height={10} rx={1.5} fill="#c99560" {...KT} />
      <path d="M24 14 H35 M29.5 9 V19" stroke={INK} strokeWidth={1} opacity={0.6} />
      <rect x={27} y={2} width={7} height={7} rx={1.2} fill="#d9ab73" {...KT} />
    </g>
  );
}

/** Politics metropolis: a keep with crenellations, two turrets and the council banner. */
function MetroPolitics({ c }: { c: string }) {
  const blue = TRACK[1];
  return (
    <g>
      <Shadow y={19} rx={34} ry={5} />
      <path d="M-29 19 V-6 H-16 V19 Z" fill="#e9dcbf" {...K} />
      <path d="M-31 -5 L-22.5 -24 L-14 -5 Z" fill={c} {...K} />
      <path d="M16 19 V-6 H29 V19 Z" fill="#e9dcbf" {...K} />
      <path d="M14 -5 L22.5 -24 L31 -5 Z" fill={c} {...K} />
      <path d="M-26 -10 L-23 -17 M18 -10 L21 -17" stroke={tint(c, 0.45)} strokeWidth={2} strokeLinecap="round" />
      <path d="M-15 19 V-26 H15 V19 Z" fill="#f3e6c9" {...K} />
      <path d="M-16 -25 V-33 H-10 V-29 H-3 V-33 H3 V-29 H10 V-33 H16 V-25 Z" fill="#f3e6c9" {...K} />
      <path d="M0 -33 V-49" stroke={INK} strokeWidth={1.8} />
      <path d="M0 -49 L14 -45 L0 -41 Z" fill={blue} {...KT} />
      <path d="M-7 -22 H7 V-5 L0 -9 L-7 -5 Z" fill={blue} {...KT} />
      <path d="M-4 -14 V-18.5 L-2 -16 L0 -19.5 L2 -16 L4 -18.5 V-14 Z" fill="#f6c94c" stroke={INK} strokeWidth={0.9} strokeLinejoin="round" />
      <path d="M-6 19 V7 Q0 0 6 7 V19 Z" fill={dark(c)} {...KT} />
      <path d="M-3 4 V19 M0 2.5 V19 M3 4 V19 M-6 11 H6 M-6 15 H6" stroke={tint(c, 0.3)} strokeWidth={0.9} opacity={0.8} />
      <rect x={-24.5} y={1} width={4} height={7} rx={2} fill="#ffd77a" {...KT} />
      <rect x={20.5} y={1} width={4} height={7} rx={2} fill="#ffd77a" {...KT} />
    </g>
  );
}

/** Science metropolis: an observatory dome with a telescope beside the academy wing. */
function MetroScience({ c }: { c: string }) {
  const green = TRACK[2];
  return (
    <g>
      <Shadow y={19} rx={34} ry={5} />
      <path d="M-31 19 V0 H-6 V19 Z" fill="#f1e2c3" {...K} />
      <path d="M-35 1 Q-18.5 -15 -2 1 Z" fill={c} {...K} />
      <path d="M-28 -2 Q-24 -6 -20 -8" stroke={tint(c, 0.45)} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <path d="M-19 -8 V-22" stroke={INK} strokeWidth={1.6} />
      <path d="M-19 -22 L-8 -19 L-19 -16 Z" fill={green} {...KT} />
      <path d="M-26 19 V9 Q-23 5 -20 9 V19 Z" fill="#ffd77a" {...KT} />
      <path d="M-16 19 V9 Q-13 5 -10 9 V19 Z" fill="#ffd77a" {...KT} />
      <path d="M-6 19 V-13 H20 V19 Z" fill="#efe1c2" {...K} />
      <path d="M-9 -12 Q-9 -36 7 -37 Q23 -36 23 -12 Z" fill={c} {...K} />
      <path d="M4 -36.6 Q2.5 -25 2.5 -12 H9.5 Q9.5 -25 10 -36.6 Z" fill={dark(c)} {...KT} />
      <g transform="rotate(-34 7 -26)">
        <rect x={5} y={-30} width={24} height={7} rx={2} fill="#c9a06a" {...KT} />
        <rect x={27} y={-31.5} width={5} height={10} rx={1.5} fill="#e7c48a" {...KT} />
      </g>
      <Star x={30} y={-47} r={4.6} />
      <circle cx={30} cy={-34} r={1.6} fill="#f6c94c" />
      <circle cx={7} cy={-2} r={3.2} fill="#ffd77a" {...KT} />
      <path d="M3 19 V12 Q7 7 11 12 V19 Z" fill={dark(c)} {...KT} />
    </g>
  );
}

function Road({ c, x1, y1, x2, y2 }: { c: string; x1: number; y1: number; x2: number; y2: number }) {
  return (
    <g strokeLinecap="round">
      <line x1={x1 + 1.5} y1={y1 + 3} x2={x2 + 1.5} y2={y2 + 3} stroke={SH} strokeWidth={15} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={HALO} strokeWidth={20} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={15} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={10.5} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={tint(c, 0.55)} strokeWidth={2.5} strokeDasharray="3 8" />
    </g>
  );
}

function Bridge({ c }: { c: string }) {
  return (
    <g>
      <path d="M-42 10 Q0 -14 42 10" stroke={INK} strokeWidth={18} fill="none" strokeLinecap="round" />
      <path d="M-42 10 Q0 -14 42 10" stroke="#c99c66" strokeWidth={13} fill="none" strokeLinecap="round" />
      <path d="M-30 8 L-30 -2 M-15 2 V-8 M0 0 V-10 M15 2 V-8 M30 8 V-2" stroke={INK} strokeWidth={1.4} opacity={0.6} />
      <path d="M-40 -2 Q0 -26 40 -2" stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />
      <path d="M-40 -2 Q0 -26 40 -2" stroke={c} strokeWidth={3} fill="none" strokeLinecap="round" />
    </g>
  );
}

function Ship({ c }: { c: string }) {
  return (
    <g>
      <ellipse cx={0} cy={14} rx={20} ry={4} fill="rgba(20,50,60,.3)" />
      <path d="M0 6 V-24" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M2 -22 Q14 -14 13 0 H2 Z" fill="#fbf3e4" {...KT} />
      <path d="M5 -12 h5 v5 h-5 Z" fill={tint(c, 0.5)} stroke={INK} strokeWidth={1} />
      <path d="M-2 -18 Q-12 -10 -11 0 H-2 Z" fill="#fff9ee" {...KT} />
      <path d="M0 -24 L-10 -27 L0 -30 Z" fill={c} {...KT} />
      <path d="M-20 1 H20 Q18 12 8 13 H-8 Q-18 12 -20 1 Z" fill={c} {...K} />
      <path d="M-16 4 H16" stroke={tint(c, 0.45)} strokeWidth={2} strokeLinecap="round" />
      <circle cx={-8} cy={8} r={2} fill="#ffd77a" stroke={INK} strokeWidth={1} />
      <circle cx={0} cy={8.5} r={2} fill="#ffd77a" stroke={INK} strokeWidth={1} />
    </g>
  );
}

function Knight({ c, level, active }: { c: string; level: number; active: boolean }) {
  return (
    <g opacity={active ? 1 : 0.86}>
      <Shadow y={17} rx={15} ry={4} />
      {active && <circle r={22} fill="#f6c94c" opacity={0.28} />}
      {/* cloak / body */}
      <path d="M-14 17 Q-15 0 -8 -4 H8 Q15 0 14 17 Z" fill={c} {...K} />
      <path d="M-6 17 V4 M6 17 V4" stroke={dark(c)} strokeWidth={1.4} opacity={0.5} />
      {/* helmet */}
      <path d="M-11 -2 Q-12 -20 0 -20 Q12 -20 11 -2 Z" fill="#c9cfd8" {...K} />
      <path d="M-11 -9 H11" stroke={INK} strokeWidth={1.6} />
      {active ? (
        <>
          <circle cx={-4} cy={-6} r={1.5} fill={INK} />
          <circle cx={4} cy={-6} r={1.5} fill={INK} />
          <path d="M16 12 L22 -14" stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <path d="M16 12 L22 -14" stroke="#e8edf3" strokeWidth={2} strokeLinecap="round" />
          <path d="M13 6 H21" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M-6 -6 q2 1.6 4 0 M2 -6 q2 1.6 4 0" stroke={INK} strokeWidth={1.4} fill="none" strokeLinecap="round" />
          <g transform="translate(10 -26)" fill="none" stroke={INK} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="M0 0 h5 l-5 6 h5" />
            <path d="M8 -7 h4 l-4 4.5 h4" />
          </g>
        </>
      )}
      {/* plume */}
      <path d="M0 -20 Q-2 -30 6 -32 Q4 -26 8 -24 Q2 -24 0 -20 Z" fill={c} {...KT} />
      {Array.from({ length: level }, (_, i) => (
        <Star key={i} x={(i - (level - 1) / 2) * 9} y={9} r={3.6} />
      ))}
    </g>
  );
}

// ---------------------------------------------------------------- characters

function Robber() {
  return (
    <g>
      <Shadow y={24} rx={18} ry={5} />
      {/* striped tail */}
      <path d="M10 18 Q26 14 24 -2" stroke={INK} strokeWidth={9} fill="none" strokeLinecap="round" />
      <path d="M10 18 Q26 14 24 -2" stroke="#8d8798" strokeWidth={6} fill="none" strokeLinecap="round" />
      <path d="M21 10 l5 -1 M23 3 l5 0" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
      {/* sack */}
      <path d="M-24 22 Q-28 6 -18 4 Q-14 -2 -12 4 Q-4 8 -8 22 Z" fill="#c9a26a" {...K} />
      <path d="M-18 5 l4 -1" stroke={INK} strokeWidth={1.6} />
      {/* body */}
      <path d="M-12 23 Q-14 2 0 0 Q14 2 12 23 Z" fill="#8d8798" {...K} />
      <ellipse cx={0} cy={14} rx={6} ry={7} fill="#d9d4de" />
      {/* head */}
      <path d="M-13 -8 L-12 -20 L-6 -14 Q0 -16 6 -14 L12 -20 L13 -8 Q14 2 0 3 Q-14 2 -13 -8 Z" fill="#8d8798" {...K} />
      <path d="M-11 -9 Q-6 -13 0 -9 Q6 -13 11 -9 Q9 -4 4 -5 Q0 -7 -4 -5 Q-9 -4 -11 -9 Z" fill="#2f2a33" />
      <circle cx={-5} cy={-8} r={1.6} fill="#fffaf0" />
      <circle cx={5} cy={-8} r={1.6} fill="#fffaf0" />
      <ellipse cx={0} cy={-2} rx={2} ry={1.5} fill={INK} />
    </g>
  );
}

function Pirate() {
  return (
    <g>
      <ellipse cx={0} cy={17} rx={26} ry={4.5} fill="rgba(20,40,50,.35)" />
      <path d="M0 6 V-32" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <path d="M3 -30 Q22 -18 20 -2 H3 Z" fill="#2f2a33" {...KT} />
      <path d="M-3 -26 Q-18 -16 -17 -2 H-3 Z" fill="#3c3542" {...KT} />
      <g transform="translate(11 -16)" stroke="#f3ead8" strokeWidth={1.6} strokeLinecap="round" fill="none">
        <path d="M-4 0 H4 M-2 -3 V3 M2 -3 V3" />
        <circle cx={-6} cy={0} r={1.6} fill="#f3ead8" />
      </g>
      <path d="M-26 2 H26 Q23 15 12 16 H-12 Q-23 15 -26 2 Z" fill="#5a4a5e" {...K} />
      {/* the captain */}
      <g transform="translate(-10 -4)">
        <path d="M-7 6 Q-8 -6 0 -6 Q8 -6 7 6 Z" fill="#e8a24a" {...KT} />
        <path d="M-6 -3 L-5 -10 L-1 -6 M6 -3 L5 -10 L1 -6" fill="#e8a24a" {...KT} />
        <path d="M-7 -6 Q0 -14 7 -6 Z" fill="#2f2a33" {...KT} />
        <circle cx={-2.5} cy={0} r={1.2} fill={INK} />
        <path d="M1 -1.5 h3.5" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      </g>
    </g>
  );
}

function Camel() {
  return (
    <g>
      <Shadow y={12} rx={17} ry={3.5} />
      <path d="M-12 10 v-9 M-7 10 v-8 M5 10 v-8 M10 10 v-9" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
      <path d="M-15 1 Q-14 -11 -6 -9 Q-2 -18 3 -10 Q8 -14 12 -6 L14 -14 Q18 -19 22 -15 L21 -10 L16 -9 L14 3 Q0 7 -15 1 Z" fill="#d9ad6e" {...KT} />
      <path d="M-6 -6 Q0 -9 6 -6 V0 H-6 Z" fill="#d2513f" {...KT} />
      <path d="M-6 -3 H6" stroke="#f6c94c" strokeWidth={1.2} />
      <path d="M17 -18 L18 -22 H22 L21 -17 Z" fill="#c23a30" {...KT} />
      <circle cx={19.5} cy={-12.5} r={0.9} fill={INK} />
    </g>
  );
}

function Barbarian() {
  return (
    <g>
      <ellipse cx={0} cy={12} rx={8} ry={2.4} fill={SH} />
      <path d="M-7 12 L-5 -1 H5 L7 12 Z" fill="#7a5a3a" {...KT} />
      <circle cx={0} cy={-6} r={6} fill="#8cb86a" {...KT} />
      <path d="M-6 -7 Q0 -15 6 -7 Z" fill="#a9a5b5" {...KT} />
      <path d="M-6 -9 q-4 -2 -5 -7 M6 -9 q4 -2 5 -7" stroke={INK} strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <path d="M-6 -9 q-4 -2 -5 -7 M6 -9 q4 -2 5 -7" stroke="#f3ead8" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <circle cx={-2} cy={-5} r={0.9} fill={INK} />
      <circle cx={2} cy={-5} r={0.9} fill={INK} />
      <path d="M7 6 L12 -4" stroke="#8a5a36" strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

function PathKnight({ c, moved }: { c: string; moved?: boolean }) {
  return (
    <g opacity={moved ? 0.72 : 1}>
      <Shadow y={16} rx={12} ry={3} />
      <path d="M0 -14 L12 -9 V1 Q12 10 0 15 Q-12 10 -12 1 V-9 Z" fill={c} {...K} />
      <path d="M0 -9 V10 M-6 -1 H6" stroke="#fbf3e4" strokeWidth={2.6} strokeLinecap="round" />
      <path d="M0 -14 Q-3 -22 4 -24 Q3 -19 6 -17 Z" fill="#f6c94c" {...KT} />
    </g>
  );
}

function MerchantTent({ c }: { c: string }) {
  return (
    <g>
      <Shadow y={14} rx={18} ry={4} />
      <path d="M-14 14 V-2 M14 14 V-2" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      <rect x={-14} y={4} width={28} height={10} rx={1.5} fill="#c99c66" {...KT} />
      <path d="M-18 -2 L-14 -14 H14 L18 -2 Q15 2 12 -2 Q9 2 6 -2 Q3 2 0 -2 Q-3 2 -6 -2 Q-9 2 -12 -2 Q-15 2 -18 -2 Z" fill={c} {...K} />
      <path d="M-8 -14 L-10 -2 M0 -14 V-2 M8 -14 L10 -2" stroke="#fbf3e4" strokeWidth={2.4} />
      <circle cx={-6} cy={2} r={2.4} fill="#f2c94c" stroke={INK} strokeWidth={1} />
      <circle cx={4} cy={2} r={2.4} fill="#d2513f" stroke={INK} strokeWidth={1} />
    </g>
  );
}

// ---------------------------------------------------------------- board furniture

function River({ d }: { d: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeOpacity={0.55} strokeWidth={30} />
      <path d={d} stroke="#4f93a3" strokeWidth={25} />
      <path d={d} stroke="#7cbac2" strokeWidth={13} />
      <path d={d} stroke="#d4f0ee" strokeWidth={2.5} strokeDasharray="10 22" />
    </g>
  );
}

function Harbor({ cx, cy, a, b, type }: { cx: number; cy: number; a: { x: number; y: number }; b: { x: number; y: number }; type: string }) {
  return (
    <g>
      {[a, b].map((p, i) => {
        const x2 = p.x + (cx - p.x) * 0.66, y2 = p.y + (cy - p.y) * 0.66;
        return (
          <g key={i} strokeLinecap="round">
            <line x1={p.x} y1={p.y} x2={x2} y2={y2} stroke={INK} strokeWidth={9} />
            <line x1={p.x} y1={p.y} x2={x2} y2={y2} stroke="#b88a5c" strokeWidth={6} />
            <line x1={p.x} y1={p.y} x2={x2} y2={y2} stroke={INK} strokeOpacity={0.4} strokeWidth={6} strokeDasharray="1.2 5" />
          </g>
        );
      })}
      <circle cx={cx + 2} cy={cy + 3} r={22} fill="rgba(20,50,60,.3)" />
      <circle cx={cx} cy={cy} r={22} fill="#fbf1d9" stroke={INK} strokeWidth={2.2} />
      <circle cx={cx} cy={cy} r={18.5} fill="none" stroke="#b88a5c" strokeWidth={2.2} strokeDasharray="3 2.4" />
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
      <circle cx={cx} cy={cy} r={21} fill="#d6eeee" stroke={INK} strokeWidth={2} />
      <path d={`M${cx - 15} ${cy - 2} Q${cx} ${cy - 12} ${cx + 15} ${cy - 2}`} stroke="#6aaec0" strokeWidth={1.4} fill="none" strokeDasharray="2 2" />
      <g transform={`translate(${cx} ${cy - 7}) scale(0.85)`}>{ICONS.fish}</g>
      <text x={cx} y={cy + 14} textAnchor="middle" className="harbor-text small">{n}</text>
    </g>
  );
}

function Conquered() {
  return (
    <g>
      <polygon points={hexPoints(R - 6)} fill="rgba(52,34,62,.42)" />
      <circle r={27} fill="#4a3a52" stroke={INK} strokeWidth={2.2} />
      <path d="M-4 14 V-14" stroke="#f3ead8" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M-3 -14 L13 -9 L-3 -3 Z" fill="#8cb86a" stroke={INK} strokeWidth={1.2} />
    </g>
  );
}

function LakeTag() {
  return (
    <g>
      <path d="M-40 -13 H40 L34 0 L40 13 H-40 L-34 0 Z" fill="#fbf1d9" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      <text y={6} textAnchor="middle" className="token-small">2 3 11 12</text>
    </g>
  );
}

/** A soft glow of shallow water under the island. */
function Backdrop({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <defs>
        <radialGradient id="fshallows" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8fd0cf" stopOpacity={0.55} />
          <stop offset="70%" stopColor="#6db6ba" stopOpacity={0.25} />
          <stop offset="100%" stopColor="#6db6ba" stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse cx={x + w / 2} cy={y + h / 2} rx={w * 0.62} ry={h * 0.62} fill="url(#fshallows)" />
    </g>
  );
}

// ---------------------------------------------------------------- the guide

/** Granny Owl: spectacles, a knitted scarf and a cup of tea, perched on a book. */
function Narrator({ mood = 'idle' }: { mood?: 'idle' | 'happy' | 'oops' }) {
  return (
    <g>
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
    </g>
  );
}

const fantasy: Theme = {
  id: 'fantasy',
  cssId: 'fantasy',
  name: { vi: 'Kỳ ảo', en: 'Fantasy' },
  blurb: { vi: 'Như một cuốn truyện cổ tích: giấy da, màu ấm, chi tiết vẽ tay.', en: 'Like a storybook: parchment, warm colours, hand-drawn detail.' },
  palette: { player: PLAYER, track: TRACK, res: RES, ink: INK, paper: PAPER, shadow: SH },
  terrainColor: (t) => GROUND[t]?.[1] ?? '#ddd',
  TileDefs: FantasyTileDefs,
  tileHref: (terrain, hexId) => `#ftile-${terrain}-${Math.floor(hash01(hexId + 1) * variantCount(terrain))}`,
  Backdrop,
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
  narratorName: { vi: 'Bà Cú', en: 'Granny Owl' },
};

export default fantasy;
