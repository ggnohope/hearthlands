import type { ReactNode } from 'react';
import { INK } from './tiles';

const K = { stroke: INK, strokeWidth: 1.1, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Card glyphs in a 24-unit box, inked like the board. */
export const ICONS: Record<string, ReactNode> = {
  brick: (
    <g {...K}>
      <rect x={-10} y={1} width={9.5} height={6.5} rx={1.4} fill="#c96c4c" />
      <rect x={0.5} y={1} width={9.5} height={6.5} rx={1.4} fill="#b85c40" />
      <rect x={-5} y={-6.5} width={10} height={6.5} rx={1.4} fill="#d97c58" />
      <path d="M-3 -4 h4" stroke="#f6c9ad" />
    </g>
  ),
  lumber: (
    <g {...K}>
      <rect x={-10} y={-5} width={17} height={10} rx={2.5} fill="#9a6a45" />
      <ellipse cx={7} cy={0} rx={4} ry={5} fill="#f0d2a4" />
      <path d="M7 -2.4 a2.4 2.4 0 1 1 -0.1 0" fill="none" stroke="#9a6a45" />
      <path d="M-4 -5 Q-4 -10 0 -10 Q-1 -6 -4 -5 Z" fill="#7fbf63" />
    </g>
  ),
  wool: (
    <g {...K}>
      <circle cx={-1} cy={1} r={8} fill="#fffaf0" />
      <path d="M-7 -2 Q-1 -5 5 -2 M-8 3 Q-1 0 6 3 M-5 7 Q0 5 4 7" fill="none" stroke="#d8c8ae" />
      <path d="M5 -6 L11 -11 M7 -4 L12 -7" stroke="#9a6a45" strokeWidth={1.6} />
    </g>
  ),
  grain: (
    <g {...K}>
      <path d="M-5 10 L0 -4 L5 10" fill="none" stroke="#b07a2e" />
      {[-7, -2, 3].map((y) => (
        <g key={y}>
          <ellipse cx={-3.2} cy={y} rx={2.4} ry={4} fill="#e8b84a" transform={`rotate(-30 -3.2 ${y})`} />
          <ellipse cx={3.2} cy={y} rx={2.4} ry={4} fill="#e8b84a" transform={`rotate(30 3.2 ${y})`} />
        </g>
      ))}
      <ellipse cx={0} cy={-10} rx={2.2} ry={3.6} fill="#e8b84a" />
      <path d="M-5 5 H5" stroke="#d4513f" strokeWidth={2} />
    </g>
  ),
  ore: (
    <g {...K}>
      <path d="M-10 7 L-7 -4 L-1 -8 L2 7 Z" fill="#8f88ad" />
      <path d="M0 7 L3 -6 L9 -3 L10 7 Z" fill="#6f6894" />
      <path d="M-6 -3 L-2 -6 L-3 -1 Z" fill="#e8e4ff" stroke="none" />
      <path d="M5 -9 l0.8 2 l2 0.8 l-2 0.8 l-0.8 2 l-0.8 -2 l-2 -0.8 l2 -0.8 Z" fill="#fff" stroke="none" />
    </g>
  ),
  paper: (
    <g {...K}>
      <path d="M-8 -8 H5 Q8 -8 8 -5 V8 H-5 Q-8 8 -8 5 Z" fill="#fff6e2" />
      <path d="M5 -8 Q2 -8 2 -5 V-3 H8" fill="#e8d3a8" />
      <path d="M-5 -2 h6 M-5 1.5 h8 M-5 5 h5" stroke="#b9a37a" />
    </g>
  ),
  cloth: (
    <g {...K}>
      <path d="M-10 -6 Q0 -10 10 -6 V6 Q0 2 -10 6 Z" fill="#a46fb0" />
      <path d="M-10 -1 Q0 -5 10 -1 M-10 3 Q0 -1 10 3" stroke="#ecd6ef" fill="none" />
    </g>
  ),
  coin: (
    <g {...K}>
      <circle r={9} fill="#e3ad2f" />
      <circle r={6} fill="#f6d36b" />
      <path d="M0 -3.5 L1 -1 L3.5 -1 L1.5 0.6 L2.2 3.2 L0 1.7 L-2.2 3.2 L-1.5 0.6 L-3.5 -1 L-1 -1 Z" fill="#c7921f" stroke="none" />
    </g>
  ),
  gold: (
    <g {...K}>
      <path d="M-10 6 L-7 -3 L1 -7 L9 -2 L10 6 Z" fill="#f2c94c" />
      <path d="M1 -7 L9 -2 L10 6 L3 6 Z" fill="#d9a83a" />
      <path d="M-6 -2 L0 -5 L-2 0 Z" fill="#fff4c4" stroke="none" />
    </g>
  ),
  fish: (
    <g {...K}>
      <path d="M-10 0 Q-2 -8 6 0 Q-2 8 -10 0 Z" fill="#6aaec0" />
      <path d="M6 0 L11 -5 V5 Z" fill="#6aaec0" />
      <circle cx={-5.5} cy={-1} r={1.1} fill={INK} stroke="none" />
      <path d="M-8 2.5 q1.5 1 3 0" fill="none" />
    </g>
  ),
  any: (
    <text y={4.5} textAnchor="middle" fontSize={13} fontWeight={800} fill={INK} fontFamily="Fraunces Variable, serif">?</text>
  ),
};
