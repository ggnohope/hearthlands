/**
 * Every tile variant, piece and icon of the current theme on one page. Open /?gallery while
 * drawing a theme; switch themes with the toggle in the corner.
 */
import { LangToggle } from '../shared/Prefs';
import { setTheme, THEMES, useTheme } from '.';
import { R } from './shared';

const TERRAINS = ['forest', 'pasture', 'fields', 'hills', 'mountains', 'desert', 'gold', 'sea', 'lake', 'fog', 'swamp', 'oasis', 'castle'];
const COLORS = ['red', 'blue', 'orange', 'green', 'purple', 'brown'];

export default function Gallery() {
  const T = useTheme();
  const hrefs: [string, string][] = [];
  for (const t of TERRAINS) {
    const seen = new Set<string>();
    for (let id = 0; id < 40; id++) {
      const h = T.tileHref(t, id);
      if (!seen.has(h)) { seen.add(h); hrefs.push([t, h]); }
    }
  }
  const cols = 6, w = R * 1.9, h = R * 2.1;
  const rows = Math.ceil(hrefs.length / cols);
  const pc = (i: number) => T.palette.player[COLORS[i % COLORS.length]];
  const cell = (i: number) => ({ x: (i % 8) * 110 + 60, y: Math.floor(i / 8) * 110 + 60 });
  const pieces = [
    T.Settlement({ c: pc(0) }), T.City({ c: pc(1) }), T.City({ c: pc(2), wall: true }),
    T.City({ c: pc(3), metro: 'trade' }), T.City({ c: pc(4), metro: 'politics' }), T.City({ c: pc(5), metro: 'science' }), T.City({ c: pc(0), wall: true, metro: 'politics' }),
    T.Ship({ c: pc(4) }), T.Knight({ c: pc(0), level: 1, active: false }), T.Knight({ c: pc(1), level: 2, active: true }), T.Knight({ c: pc(5), level: 3, active: true }),
    T.Robber(), T.Pirate(), T.Camel(), <g>{T.Barbarian()}<g transform="translate(18 0)">{T.Barbarian()}</g></g>,
    T.PathKnight({ c: pc(2) }), T.MerchantTent({ c: pc(3) }), T.Bridge({ c: pc(1) }), T.Road({ c: pc(0), x1: -40, y1: 0, x2: 40, y2: 0 }),
    T.Harbor({ cx: 0, cy: 0, a: { x: -40, y: 30 }, b: { x: 40, y: 30 }, type: 'any' }), T.Harbor({ cx: 0, cy: 0, a: { x: -40, y: 30 }, b: { x: 40, y: 30 }, type: 'wool' }),
    T.FishingGround({ cx: 0, cy: 0, n: 9 }), <g transform="scale(.5)">{T.Conquered()}</g>, T.LakeTag(),
    ...[2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map((n) => T.NumberToken({ n, x: 0, y: 0, hot: n === 9 })),
  ];
  return (
    <div style={{ padding: 16 }}>
      <div className="corner prefs">
        <div className="lang seg" role="group" aria-label="Theme">
          {THEMES.map((th) => (
            <button key={th.id} aria-pressed={T.id === th.id} onClick={() => setTheme(th.id)}>{th.name.en}</button>
          ))}
        </div>
        <LangToggle />
      </div>
      <h1 className="wordmark small" style={{ color: 'var(--on-page)' }}>{T.name.en} gallery</h1>
      <svg viewBox={`${-w / 2} ${-h / 2} ${cols * w} ${rows * h}`} style={{ width: '100%', maxWidth: 1200, display: 'block' }}>
        {T.TileDefs()}
        {hrefs.map(([, href], i) => (
          <g key={href} transform={`translate(${(i % cols) * w} ${Math.floor(i / cols) * h})`}>
            <use href={href} />
            <text y={R - 6} textAnchor="middle" fontSize={14} fill="#fff">{href}</text>
          </g>
        ))}
      </svg>
      <svg viewBox="0 0 880 440" style={{ width: '100%', maxWidth: 1200, display: 'block', background: 'var(--paper)', borderRadius: 16, marginTop: 16 }}>
        {pieces.map((p, i) => (
          <g key={i} transform={`translate(${cell(i).x} ${cell(i).y}) scale(1.6)`}>{p}</g>
        ))}
      </svg>
      <div style={{ display: 'flex', gap: 16, marginTop: 16, flexWrap: 'wrap' }}>
        {(['idle', 'happy', 'oops'] as const).map((m) => (
          <svg key={m} viewBox="0 0 100 100" width={140} height={140}>{T.Narrator({ mood: m })}</svg>
        ))}
        <svg viewBox="-12 -12 264 24" width={880} height={80} style={{ background: 'var(--paper)', borderRadius: 12 }}>
          {Object.keys(T.icons).map((k, i) => (
            <g key={k} transform={`translate(${i * 22} 0)`}>{T.icons[k]}</g>
          ))}
        </svg>
      </div>
    </div>
  );
}
