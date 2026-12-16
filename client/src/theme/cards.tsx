/**
 * Card medallions, improvement-track glyphs and city buildings. Shared by every look: lines use the
 * look's ink and paper variables, fills a small fixed palette that reads on both parchment and flat
 * cream. Each drawing sits in a 24-unit box centred on 0,0, like the resource icons.
 */
import type { ReactNode } from 'react';

const K = { stroke: 'var(--ink)', strokeWidth: 1.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const PAPER = 'var(--paper-hi)';
const WOOD = '#b0844f';
const METAL = '#a9b0bf';
const GOLD = '#e4ae2c';
const RED = '#c9573f';
const GREEN = '#6fae5a';
const BLUE = '#4f7cac';
const SEA = '#7fb7c9';
const PURPLE = '#8f6bb3';
const STONE = '#c9bda6';

/** Medallion art for every development and progress card, keyed by card id. */
export const CARD_ART: Record<string, ReactNode> = {
  // ------------------------------------------------------------ development cards
  knight: (
    <g {...K}>
      <path d="M-8 9 L8 -7" strokeWidth={2.2} stroke={METAL} />
      <path d="M-8 9 L8 -7" fill="none" />
      <path d="M-6 6 L-3 9" strokeWidth={1.6} />
      <path d="M-6 -8 H6 V-1 Q6 6 0 9 Q-6 6 -6 -1 Z" fill={RED} />
      <path d="M0 -6 V6 M-4 -2 H4" stroke={PAPER} strokeWidth={1.6} />
    </g>
  ),
  vp: (
    <g {...K}>
      <path d="M-7 -9 H7 V-4 Q7 3 0 3 Q-7 3 -7 -4 Z" fill={GOLD} />
      <path d="M-7 -6 Q-11 -6 -10 -2 Q-9 1 -6 0 M7 -6 Q11 -6 10 -2 Q9 1 6 0" fill="none" />
      <path d="M-1.5 3 V6 H1.5 V3 M-5 9 H5 L4 6 H-4 Z" fill={GOLD} />
      <path d="M0 -7 l1.3 2.6 l2.8 0.4 l-2 2 l0.5 2.8 l-2.6 -1.4 l-2.6 1.4 l0.5 -2.8 l-2 -2 l2.8 -0.4 Z" fill={PAPER} strokeWidth={0.8} />
    </g>
  ),
  roadBuilding: (
    <g {...K}>
      <rect x={-11} y={-2} width={13} height={5} rx={2.2} fill={WOOD} transform="rotate(30 -4.5 0.5)" />
      <rect x={-2} y={-2} width={13} height={5} rx={2.2} fill={WOOD} transform="rotate(-30 4.5 0.5)" />
      <path d="M-1 -10 L3 -4" strokeWidth={1.6} />
      <path d="M-4 -10 H2 L1 -7 H-3 Z" fill={METAL} />
    </g>
  ),
  yearOfPlenty: (
    <g {...K}>
      <path d="M-10 -1 Q-10 9 0 9 Q10 9 10 -1 Z" fill={WOOD} />
      <path d="M-10 -1 H10" />
      <circle cx={-4} cy={-4} r={3.4} fill={RED} />
      <circle cx={3} cy={-5} r={3.4} fill={GREEN} />
      <path d="M-1 -2 L1 -10 M1 -10 Q4 -11 4 -8 M-1 -6 Q-4 -7 -4 -5" fill="none" stroke="#b07a2e" />
      <path d="M-6 3 Q0 6 6 3" fill="none" strokeWidth={0.9} />
    </g>
  ),
  monopoly: (
    <g {...K}>
      <rect x={-8} y={-2} width={10} height={11} rx={1.6} fill={PAPER} transform="rotate(-14 -3 3)" />
      <rect x={-3} y={-2} width={10} height={11} rx={1.6} fill={PAPER} transform="rotate(10 2 3)" />
      <path d="M-7 -5 L-7 -11 L-3.5 -7.5 L0 -11 L3.5 -7.5 L7 -11 L7 -5 Z" fill={GOLD} />
      <circle cx={0} cy={-8} r={0.9} fill={RED} stroke="none" />
    </g>
  ),

  // ------------------------------------------------------------ science
  alchemist: (
    <g {...K}>
      <path d="M-2.5 -10 H2.5 M-1.6 -10 V-4 Q-8 -2 -8 3.5 Q-8 9.5 0 9.5 Q8 9.5 8 3.5 Q8 -2 1.6 -4 V-10" fill={PAPER} />
      <path d="M-7.6 3 Q0 0 7.6 3 Q8 9.5 0 9.5 Q-8 9.5 -7.6 3 Z" fill={GREEN} />
      <circle cx={-2} cy={5} r={1} fill={PAPER} stroke="none" />
      <circle cx={2.5} cy={6.5} r={0.8} fill={PAPER} stroke="none" />
      <rect x={4} y={-11} width={7} height={7} rx={1.6} fill={RED} />
      <circle cx={7.5} cy={-7.5} r={0.9} fill={PAPER} stroke="none" />
    </g>
  ),
  inventor: (
    <g {...K}>
      <circle cx={-5} cy={3} r={5.2} fill={PAPER} />
      <circle cx={5} cy={-3} r={5.2} fill={PAPER} />
      <text x={-5} y={5.2} textAnchor="middle" fontSize={6.5} fontWeight={800} fill="var(--ink)" stroke="none">5</text>
      <text x={5} y={-0.8} textAnchor="middle" fontSize={6.5} fontWeight={800} fill="var(--ink)" stroke="none">9</text>
      <path d="M-8 -5 Q-6 -10 0 -10" fill="none" />
      <path d="M-1 -12 L1 -10 L-1 -8" fill="none" />
      <path d="M8 5 Q6 10 0 10" fill="none" />
      <path d="M1 8 L-1 10 L1 12" fill="none" />
    </g>
  ),
  crane: (
    <g {...K}>
      <path d="M-6 10 V-9 M-6 -9 L10 -9 M-6 -5 L-1 -9 M-10 10 H-2" fill="none" strokeWidth={1.6} stroke={WOOD} />
      <path d="M-6 10 V-9 L10 -9" fill="none" />
      <path d="M7 -9 V0" strokeWidth={0.9} />
      <path d="M7 0 Q9 0 9 2 Q9 4 7 4" fill="none" />
      <rect x={3} y={4} width={8} height={6} rx={1} fill={STONE} />
    </g>
  ),
  engineer: (
    <g {...K}>
      <path d="M-10 9 V-3 H-7 V-6 H-4 V-3 H-1 V-6 H2 V-3 H5 V-6 H8 V-3 H10 V9 Z" fill={STONE} />
      <path d="M-10 2 H10 M-4 -3 V2 M3 2 V9 M-6 2 V9" fill="none" strokeWidth={0.9} />
      <path d="M6 -11 L1 -6" strokeWidth={1.8} stroke={WOOD} />
      <rect x={4} y={-12} width={6} height={3} rx={0.8} fill={METAL} transform="rotate(45 7 -10.5)" />
    </g>
  ),
  irrigation: (
    <g {...K}>
      <path d="M-11 5 Q-7 2 -3 5 T5 5 T11 5 V10 H-11 Z" fill={SEA} />
      <path d="M0 3 V-10" stroke="#b07a2e" />
      {[-8, -4, 0].map((y) => (
        <g key={y}>
          <ellipse cx={-2.6} cy={y} rx={2} ry={3.3} fill={GOLD} transform={`rotate(-30 -2.6 ${y})`} />
          <ellipse cx={2.6} cy={y} rx={2} ry={3.3} fill={GOLD} transform={`rotate(30 2.6 ${y})`} />
        </g>
      ))}
    </g>
  ),
  medicine: (
    <g {...K}>
      <rect x={-3} y={-11} width={6} height={4} rx={1} fill={WOOD} />
      <path d="M-2 -7 V-5 Q-8 -3 -8 3 V8 Q-8 10 -6 10 H6 Q8 10 8 8 V3 Q8 -3 2 -5 V-7 Z" fill={PAPER} />
      <path d="M-1.8 -1 H1.8 V2.6 H5.4 V6.2 H1.8 V9.8 H-1.8 V6.2 H-5.4 V2.6 H-1.8 Z" fill={RED} strokeWidth={0.9} transform="translate(0 -1.6) scale(0.9)" />
    </g>
  ),
  mining: (
    <g {...K}>
      <path d="M-11 10 L-6 0 L-1 -3 L4 1 L10 10 Z" fill="#8f88ad" />
      <path d="M-4 3 L-1 1 L-2 5 Z" fill="#e8e4ff" stroke="none" />
      <path d="M-3 -10 Q4 -12 11 -6" fill="none" strokeWidth={2.4} stroke={METAL} />
      <path d="M-3 -10 Q4 -12 11 -6" fill="none" />
      <path d="M4 -10 L-2 4" strokeWidth={2} stroke={WOOD} />
    </g>
  ),
  printer: (
    <g {...K}>
      <path d="M-8 -10 H5 L8 -7 V10 H-8 Z" fill={PAPER} />
      <path d="M5 -10 V-7 H8" fill="none" />
      <path d="M-5 -5 H4 M-5 -2 H5 M-5 1 H2" strokeWidth={0.9} />
      <circle cx={2} cy={6} r={3.6} fill={RED} />
      <path d="M0.4 6 H3.6 M2 4.4 V7.6" stroke={PAPER} strokeWidth={1.1} />
    </g>
  ),
  smith: (
    <g {...K}>
      <path d="M-10 0 H7 Q10 0 10 -2 H4 V-4 H-8 Q-10 -4 -10 -2 Z" fill={METAL} />
      <path d="M-5 0 L-4 5 H3 L4 0 M-7 9 H6 L4 5 H-5 Z" fill="#7d8494" />
      <path d="M-3 -6 L4 -11" strokeWidth={1.8} stroke={WOOD} />
      <rect x={-7} y={-9} width={6} height={3.4} rx={0.8} fill={METAL} transform="rotate(-35 -4 -7.3)" />
      <path d="M7 -8 l1.5 -2 M9 -6 l2 -0.6 M8 -4 l1.6 1" stroke={GOLD} strokeWidth={1} />
    </g>
  ),

  // ------------------------------------------------------------ trade
  commercialHarbor: (
    <g {...K}>
      <circle cx={0} cy={-8} r={2.2} fill="none" />
      <path d="M0 -6 V9 M-5 -3 H5" fill="none" strokeWidth={1.8} stroke={BLUE} />
      <path d="M0 -6 V9 M-5 -3 H5" fill="none" />
      <path d="M-9 2 Q-9 9 0 9 Q9 9 9 2" fill="none" strokeWidth={1.8} stroke={BLUE} />
      <path d="M-9 2 Q-9 9 0 9 Q9 9 9 2" fill="none" />
      <path d="M-11 4 L-9 1 L-7 4 M7 4 L9 1 L11 4" fill="none" />
    </g>
  ),
  masterMerchant: (
    <g {...K}>
      <path d="M-3 -8 L-5 -11 H5 L3 -8 Q10 -3 9 4 Q8 10 0 10 Q-8 10 -9 4 Q-10 -3 -3 -8 Z" fill={WOOD} />
      <path d="M-3.5 -8 H3.5" />
      <circle cx={0} cy={2.5} r={4.4} fill={GOLD} />
      <path d="M0 0 V5 M-1.4 1 H1 Q1.8 1 1.8 1.8 Q1.8 2.5 1 2.5 H-1 Q-1.8 2.5 -1.8 3.3 Q-1.8 4 -1 4 H1.4" fill="none" strokeWidth={0.8} />
    </g>
  ),
  merchant: (
    <g {...K}>
      <path d="M-10 -2 L0 -10 L10 -2 Z" fill={GOLD} />
      <path d="M-5 -6 L-3.4 -2 M0 -10 V-2 M5 -6 L3.4 -2" strokeWidth={0.9} />
      <path d="M-8 -2 V9 H8 V-2" fill={PAPER} />
      <path d="M-3 9 V3 Q0 0 3 3 V9" fill={RED} />
      <circle cx={-5.6} cy={6.5} r={1.6} fill={GREEN} />
      <circle cx={5.6} cy={6.5} r={1.6} fill={GOLD} />
    </g>
  ),
  merchantFleet: (
    <g {...K}>
      <path d="M-10 3 H10 L7 9 H-7 Z" fill={WOOD} />
      <path d="M-1 3 V-11" fill="none" />
      <path d="M0 -10 Q8 -6 0 1 Z" fill={PAPER} />
      <path d="M-2 -8 Q-8 -4 -2 1 Z" fill={PAPER} />
      <circle cx={6} cy={-7} r={3.2} fill={GOLD} />
      <path d="M-11 11 Q-7 9 -3 11 T5 11 T11 11" fill="none" stroke={SEA} strokeWidth={1.4} />
    </g>
  ),
  resourceMonopoly: (
    <g {...K}>
      <rect x={-10} y={-7} width={8} height={11} rx={1.4} fill="#c96c4c" transform="rotate(-18 -6 -1.5)" />
      <rect x={-4} y={-9} width={8} height={11} rx={1.4} fill={GREEN} />
      <rect x={2} y={-7} width={8} height={11} rx={1.4} fill={GOLD} transform="rotate(18 6 -1.5)" />
      <path d="M-6 10 H6 M3 7 L6 10 L3 13" fill="none" strokeWidth={1.6} />
    </g>
  ),
  tradeMonopoly: (
    <g {...K}>
      <rect x={-9} y={-6} width={18} height={12} rx={1.6} fill={WOOD} />
      <path d="M-9 -2 H9 M-9 2 H9" strokeWidth={0.9} />
      <path d="M-9 -6 L9 6 M9 -6 L-9 6" strokeWidth={0.8} />
      <path d="M-2.5 -10 Q0 -12 2.5 -10 L0 -7 Z" fill={PURPLE} />
      <path d="M-6 10 H6 M3 7.5 L6 10 L3 12.5" fill="none" strokeWidth={1.6} />
    </g>
  ),

  // ------------------------------------------------------------ politics
  bishop: (
    <g {...K}>
      <path d="M-7 9 V-1 Q-7 -8 0 -11 Q7 -8 7 -1 V9 Z" fill={PAPER} />
      <path d="M-7 3 H7 M0 -11 V9" strokeWidth={0.9} stroke={GOLD} />
      <path d="M-7 3 H7" fill="none" />
      <path d="M-2.4 -4 H2.4 M0 -6.4 V-1.6" stroke={RED} strokeWidth={1.4} />
      <path d="M-7 9 H7" />
    </g>
  ),
  constitution: (
    <g {...K}>
      <path d="M-7 -9 H8 V7 Q8 10 5 10 H-8 V-6 Q-8 -9 -7 -9 Z" fill={PAPER} />
      <path d="M-8 -6 Q-11 -6 -11 -8 Q-11 -10 -8 -9" fill={PAPER} />
      <path d="M-4 -5 H5 M-4 -2 H5 M-4 1 H2" strokeWidth={0.9} />
      <circle cx={3} cy={6} r={3} fill={RED} />
      <path d="M1.6 8.4 L0.6 11.5 M4.4 8.4 L5.4 11.5" stroke={RED} strokeWidth={1.4} />
    </g>
  ),
  deserter: (
    <g {...K}>
      <path d="M-9 4 V-2 Q-9 -10 -2 -10 Q5 -10 5 -2 V4 Z" fill={METAL} />
      <path d="M-9 -1 H5 M-6 -4 H2" strokeWidth={1} />
      <path d="M-9 4 H5" />
      <path d="M2 8 H11 M8 5 L11 8 L8 11" fill="none" strokeWidth={1.8} stroke={RED} />
    </g>
  ),
  diplomat: (
    <g {...K}>
      <path d="M-9 9 Q-3 -1 9 -9" fill="none" strokeWidth={1.4} stroke={WOOD} />
      {[[-5, 3, -40], [-1, -1, -50], [3, -4.6, -60], [6, -7, -70]].map(([x, y, r], i) => (
        <g key={i}>
          <ellipse cx={x - 2.4} cy={y - 1.6} rx={1.5} ry={3} fill={GREEN} transform={`rotate(${r} ${x - 2.4} ${y - 1.6})`} />
          <ellipse cx={x + 1.6} cy={y + 2.2} rx={1.5} ry={3} fill={GREEN} transform={`rotate(${r + 80} ${x + 1.6} ${y + 2.2})`} />
        </g>
      ))}
    </g>
  ),
  intrigue: (
    <g {...K}>
      <path d="M-10 -5 Q0 -9 10 -5 Q10 4 4 6 Q0 4 -4 6 Q-10 4 -10 -5 Z" fill={PURPLE} />
      <ellipse cx={-4.4} cy={-1.4} rx={2.4} ry={1.5} fill={PAPER} />
      <ellipse cx={4.4} cy={-1.4} rx={2.4} ry={1.5} fill={PAPER} />
      <path d="M-2 8 L-6 12 M2 8 L6 12" fill="none" strokeWidth={0.9} />
    </g>
  ),
  saboteur: (
    <g {...K}>
      <circle cx={-2} cy={3} r={7.2} fill="#4a4255" />
      <rect x={-1} y={-6} width={5} height={3.4} rx={0.8} fill="#4a4255" transform="rotate(35 1.5 -4.3)" />
      <path d="M3.5 -6.5 Q6 -10 9 -8" fill="none" stroke={WOOD} strokeWidth={1.2} />
      <path d="M9 -8 l1.6 -2 M9 -8 l2.4 0.4 M9 -8 l0.6 2.2" stroke={GOLD} strokeWidth={1.2} />
      <path d="M-6 0 Q-5 -2 -3 -2.6" fill="none" stroke={PAPER} strokeWidth={1} />
    </g>
  ),
  spy: (
    <g {...K}>
      <path d="M-11 0 Q0 -10 11 0 Q0 10 -11 0 Z" fill={PAPER} />
      <circle cx={0} cy={0} r={4.4} fill={BLUE} />
      <circle cx={0} cy={0} r={1.8} fill="var(--ink)" />
      <circle cx={1.4} cy={-1.4} r={0.8} fill={PAPER} stroke="none" />
    </g>
  ),
  warlord: (
    <g {...K}>
      <path d="M-8 9 L7 -8" strokeWidth={2} stroke={METAL} />
      <path d="M8 9 L-7 -8" strokeWidth={2} stroke={METAL} />
      <path d="M-8 9 L7 -8 M8 9 L-7 -8" fill="none" />
      <path d="M-9 4 L-4 9 M9 4 L4 9" strokeWidth={1.8} stroke={WOOD} />
      <path d="M-3 -11 L0 -8 L3 -11 L3 -6 H-3 Z" fill={GOLD} strokeWidth={0.9} />
    </g>
  ),
  wedding: (
    <g {...K}>
      <circle cx={-3.6} cy={2} r={6} fill="none" stroke={GOLD} strokeWidth={2.4} />
      <circle cx={3.6} cy={2} r={6} fill="none" stroke={GOLD} strokeWidth={2.4} />
      <circle cx={-3.6} cy={2} r={6} fill="none" strokeWidth={0.7} />
      <circle cx={3.6} cy={2} r={6} fill="none" strokeWidth={0.7} />
      <path d="M0 -7 Q-2.6 -10 -2.6 -8 Q-2.6 -6 0 -4.4 Q2.6 -6 2.6 -8 Q2.6 -10 0 -7 Z" fill={RED} strokeWidth={0.8} />
    </g>
  ),
};

/** Track glyphs: scales (trade), banner (politics), flask (science). */
export function trackGlyph(track: string, fill: string): ReactNode {
  switch (track) {
    case 'trade':
      return (
        <g {...K}>
          <path d="M0 -9 V9 M-6 9 H6 M-9 -6 H9" fill="none" strokeWidth={1.4} />
          <path d="M-9 -6 L-12 1 H-6 Z M9 -6 L6 1 H12 Z" fill={fill} />
          <circle cx={0} cy={-9} r={1.6} fill={fill} />
        </g>
      );
    case 'politics':
      return (
        <g {...K}>
          <path d="M-6 10 V-10" fill="none" strokeWidth={1.4} />
          <path d="M-6 -9 H9 L5 -4 L9 1 H-6 Z" fill={fill} />
          <circle cx={-6} cy={-10.5} r={1.4} fill={fill} />
        </g>
      );
    default:
      return (
        <g {...K}>
          <path d="M-2.6 -10 H2.6 M-1.6 -10 V-3 L-8 8 Q-8.6 10 -6.4 10 H6.4 Q8.6 10 8 8 L1.6 -3 V-10" fill={PAPER} />
          <path d="M-5.6 4 H5.6 L8 8 Q8.6 10 6.4 10 H-6.4 Q-8.6 10 -8 8 Z" fill={fill} />
        </g>
      );
  }
}

/** The five city buildings of each track, levels 1–5, drawn in the track colour. */
export function buildingGlyph(track: string, level: number, fill: string): ReactNode {
  const roof = (d: string) => <path d={d} fill={fill} />;
  const wall = (x: number, y: number, w: number, h: number) => <rect x={x} y={y} width={w} height={h} fill={PAPER} />;
  const door = <path d="M-1.8 10 V6 Q0 4.4 1.8 6 V10" fill="var(--ink)" stroke="none" />;
  const key = `${track}${level}`;
  switch (key) {
    // trade: market, trading house, merchant guild, bank, exchange
    case 'trade1':
      return (
        <g {...K}>
          {wall(-8, 0, 16, 10)}
          {roof('M-10 0 L-7 -6 H7 L10 0 Z')}
          <path d="M-5 -6 L-6 0 M0 -6 V0 M5 -6 L6 0" strokeWidth={0.9} />
          <rect x={-5} y={4} width={10} height={3} fill={fill} />
        </g>
      );
    case 'trade2':
      return (
        <g {...K}>
          {wall(-8, -2, 16, 12)}
          {roof('M-10 -2 L0 -10 L10 -2 Z')}
          {door}
          <path d="M8 1 H11 V5 H8" fill={fill} />
        </g>
      );
    case 'trade3':
      return (
        <g {...K}>
          {wall(-9, -1, 18, 11)}
          {roof('M-11 -1 L0 -7 L11 -1 Z')}
          <path d="M0 -7 V-12 L5 -10.5 L0 -9" fill={fill} />
          {door}
          <rect x={-7} y={2} width={3} height={3} fill={fill} />
          <rect x={4} y={2} width={3} height={3} fill={fill} />
        </g>
      );
    case 'trade4':
      return (
        <g {...K}>
          {roof('M-11 -3 L0 -10 L11 -3 Z')}
          <rect x={-10} y={-3} width={20} height={2} fill={PAPER} />
          {[-7, -2.5, 2.5, 7].map((x) => <rect key={x} x={x - 1.1} y={-1} width={2.2} height={9} fill={PAPER} />)}
          <rect x={-11} y={8} width={22} height={2} fill={fill} />
          <circle cx={0} cy={-6} r={1.4} fill={PAPER} />
        </g>
      );
    case 'trade5':
      return (
        <g {...K}>
          {wall(-10, 0, 20, 10)}
          <path d="M-7 0 Q-7 -9 0 -9 Q7 -9 7 0 Z" fill={fill} />
          <path d="M0 -9 V-12" />
          <circle cx={0} cy={-12} r={1.2} fill={fill} />
          {door}
          <path d="M-8 3 V7 M8 3 V7 M-5 3 V7 M5 3 V7" strokeWidth={0.9} />
        </g>
      );
    // politics: town hall, temple, fortress, parliament, high assembly
    case 'politics1':
      return (
        <g {...K}>
          {wall(-9, -1, 18, 11)}
          {roof('M-11 -1 L0 -6 L11 -1 Z')}
          <rect x={-2.5} y={-12} width={5} height={7} fill={PAPER} />
          {roof('M-3.5 -12 L0 -14 L3.5 -12 Z')}
          <circle cx={0} cy={-8.6} r={1.6} fill={fill} />
          {door}
        </g>
      );
    case 'politics2':
      return (
        <g {...K}>
          {wall(-8, -2, 16, 12)}
          {roof('M-10 -2 L0 -9 L10 -2 Z')}
          <path d="M-5 1 V8 M5 1 V8 M-1.5 1 V8 M1.5 1 V8" strokeWidth={1} />
          <rect x={-9} y={8} width={18} height={2} fill={fill} />
        </g>
      );
    case 'politics3':
      return (
        <g {...K}>
          <path d="M-9 10 V-6 H-6 V-3 H-3 V-6 H3 V-3 H6 V-6 H9 V10 Z" fill={STONE} />
          <path d="M-3 -6 V-11 M-3 -11 L3 -9.5 L-3 -8" fill={fill} />
          {door}
          <rect x={-6} y={0} width={2.4} height={3.4} fill="var(--ink)" stroke="none" />
          <rect x={3.6} y={0} width={2.4} height={3.4} fill="var(--ink)" stroke="none" />
        </g>
      );
    case 'politics4':
      return (
        <g {...K}>
          {roof('M-11 -2 L0 -9 L11 -2 Z')}
          <rect x={-11} y={-2} width={22} height={2} fill={PAPER} />
          {[-8, -4, 0, 4, 8].map((x) => <rect key={x} x={x - 1} y={0} width={2} height={8} fill={PAPER} />)}
          <rect x={-12} y={8} width={24} height={2} fill={fill} />
        </g>
      );
    case 'politics5':
      return (
        <g {...K}>
          {wall(-11, 1, 22, 9)}
          <path d="M-8 1 Q-8 -8 0 -8 Q8 -8 8 1 Z" fill={fill} />
          <path d="M0 -8 V-13 M0 -13 L5 -11.5 L0 -10" fill={fill} />
          {[-8, -4, 4, 8].map((x) => <path key={x} d={`M${x} 4 V8`} strokeWidth={1} />)}
          {door}
        </g>
      );
    // science: abbey, library, aqueduct, theater, university
    case 'science1':
      return (
        <g {...K}>
          {wall(-7, -2, 14, 12)}
          {roof('M-9 -2 L0 -9 L9 -2 Z')}
          <path d="M0 -9 V-13 M-1.6 -11.6 H1.6" />
          <path d="M-2 6 V2 Q0 0 2 2 V6 Z" fill={fill} />
        </g>
      );
    case 'science2':
      return (
        <g {...K}>
          {wall(-9, -2, 18, 12)}
          {roof('M-11 -2 L0 -8 L11 -2 Z')}
          <path d="M-5 1 Q-2.5 0 0 1.4 Q2.5 0 5 1 V7 Q2.5 6 0 7.4 Q-2.5 6 -5 7 Z" fill={fill} />
          <path d="M0 1.4 V7.4" strokeWidth={0.9} />
        </g>
      );
    case 'science3':
      return (
        <g {...K}>
          <path d="M-12 -4 H12 V10 H8 V3 Q8 -1 4.5 -1 Q1 -1 1 3 V10 H-1 V3 Q-1 -1 -4.5 -1 Q-8 -1 -8 3 V10 H-12 Z" fill={STONE} />
          <rect x={-12} y={-7} width={24} height={3} fill={fill} />
          <path d="M-11 -5.5 H11" stroke={SEA} strokeWidth={1.2} />
        </g>
      );
    case 'science4':
      return (
        <g {...K}>
          <path d="M-11 10 V-1 Q-11 -9 0 -9 Q11 -9 11 -1 V10 Z" fill={PAPER} />
          <path d="M-11 -1 Q0 -5 11 -1" fill="none" />
          <path d="M-5 1 Q-5 6 -1 6 Q-1 2 -5 1 Z M1 1 Q5 2 5 6 Q1 6 1 1 Z" fill={fill} strokeWidth={0.9} />
          <path d="M-8 10 V4 M8 10 V4" strokeWidth={1} />
        </g>
      );
    default:
      return (
        <g {...K}>
          {wall(-10, -1, 20, 11)}
          {roof('M-12 -1 L0 -6 L12 -1 Z')}
          <rect x={-3} y={-12} width={6} height={8} fill={PAPER} />
          <path d="M-5 -12 L0 -14.5 L5 -12 Z" fill={fill} />
          <path d="M0 -14.5 L4 -14.5" strokeWidth={0.9} />
          {door}
          <rect x={-8} y={2} width={3} height={3} fill={fill} />
          <rect x={5} y={2} width={3} height={3} fill={fill} />
        </g>
      );
  }
}
