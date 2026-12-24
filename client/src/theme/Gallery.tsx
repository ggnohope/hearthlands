/**
 * Every tile variant, piece and icon of the current theme on one page. Open /?gallery while
 * drawing a theme; switch themes with the toggle in the corner.
 */
import { LangToggle } from '../shared/Prefs';
import { setTheme, THEMES, useTheme } from '.';
import { R } from './shared';
import GameCard from '../features/game/GameCard';
import { DEV_CARDS, PROGRESS_BY_TRACK } from '../features/game/cards';
import { TRACKS } from '../features/game/rules';
import { BuildingGlyph, Haloed, TrackGlyph } from './art';

const TERRAINS = ['forest', 'pasture', 'fields', 'hills', 'mountains', 'desert', 'gold', 'sea', 'lake', 'fog', 'swamp', 'oasis', 'castle'];
const COLORS = ['red', 'blue', 'orange', 'green', 'purple', 'brown'];
const LAND = ['forest', 'pasture', 'fields', 'hills', 'mountains', 'desert', 'gold', 'sea'];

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
      {/* Every player colour on every terrain: pieces must stand out from the tiles under them. */}
      <svg viewBox={`${-R} ${-R} ${LAND.length * R * 1.8} ${COLORS.length * R * 1.9}`} style={{ width: '100%', maxWidth: 1200, display: 'block', marginTop: 16 }}>
        {COLORS.map((name, row) => LAND.map((terrain, col) => {
          const c = T.palette.player[name];
          return (
            <g key={`${name}-${terrain}`} transform={`translate(${col * R * 1.8} ${row * R * 1.9})`}>
              <use href={T.tileHref(terrain, row)} />
              {terrain === 'sea' ? (
                <>
                  <g transform="translate(-28 -20) scale(1.2)"><Haloed>{T.Ship({ c })}</Haloed></g>
                  <g transform="translate(30 30) scale(1.2)"><Haloed>{T.Ship({ c })}</Haloed></g>
                </>
              ) : (
                <>
                  {T.Road({ c, x1: -62, y1: 58, x2: 42, y2: 70 })}
                  <g transform="translate(-40 -22)"><Haloed>{T.Settlement({ c })}</Haloed></g>
                  <g transform="translate(36 -30)"><Haloed>{T.City({ c })}</Haloed></g>
                  <g transform="translate(2 34) scale(1.15)"><Haloed>{T.Knight({ c, level: 2, active: true })}</Haloed></g>
                </>
              )}
            </g>
          );
        }))}
      </svg>
      <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {COLORS.map((name) => <span key={name} className="chip big" style={{ ['--pc' as string]: T.palette.player[name], width: 36, height: 36 }} title={name} />)}
        <span style={{ width: 24 }} />
        {Object.entries(T.palette.res).map(([r, c]) => (
          <span key={r} style={{ display: 'inline-grid', placeItems: 'center', width: 44, height: 52, borderRadius: 8, border: '2px solid var(--ink)', background: c }}>
            <svg viewBox="-12 -12 24 24" width={28} height={28}>{T.icons[r] ?? T.icons.any}</svg>
          </span>
        ))}
      </div>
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
      <section className="gallery-cards panel" style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2>Tracks and buildings</h2>
        {TRACKS.map((tr) => (
          <div key={tr} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <TrackGlyph track={tr} size={40} />
            {[1, 2, 3, 4, 5].map((n) => <BuildingGlyph key={n} track={tr} level={n} size={52} />)}
            {[1, 2, 3, 4, 5].map((n) => <BuildingGlyph key={`o${n}`} track={tr} level={n} size={30} fill="var(--paper-sunk)" />)}
          </div>
        ))}
        <h2>Cards</h2>
        <div className="gcard-grid">
          {DEV_CARDS.map((id) => <GameCard key={id} id={id} kind="dev" />)}
          <GameCard id="knight" kind="dev" fresh disabled />
          <GameCard id="monopoly" kind="dev" count={2} onClick={() => {}} />
        </div>
        {TRACKS.map((tr) => (
          <div key={tr} className="gcard-grid">
            {PROGRESS_BY_TRACK[tr].map((id) => <GameCard key={id} id={id} kind="progress" />)}
          </div>
        ))}
      </section>
    </div>
  );
}
