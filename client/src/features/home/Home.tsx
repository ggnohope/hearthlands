import { useState } from 'react';
import { t } from '../../shared/i18n';
import { createRoom, joinRoom, roomFromUrl, savedName } from '../../shared/net';
import { Prefs } from '../../shared/Prefs';
import { hexPoints, NumberToken, R, Road, Settlement, City, TileDefs, tileHref, PLAYER_COLORS } from '../../theme/art';

/** A little island of seven tiles, drawn with the same art as the board. */
function Islet() {
  const tiles: [number, number, string, number][] = [
    [0, 0, 'fields', 8], [1, 0, 'forest', 4], [0, 1, 'pasture', 10], [-1, 1, 'hills', 5],
    [-1, 0, 'mountains', 9], [0, -1, 'gold', 0], [1, -1, 'pasture', 3],
  ];
  const pos = (q: number, r: number) => [Math.sqrt(3) * (q + r / 2) * R, 1.5 * r * R];
  return (
    <svg viewBox="-330 -300 660 560" className="islet" aria-hidden="true">
      <TileDefs />
      <polygon points={hexPoints(R * 3.1)} fill="var(--sea)" opacity={0.5} />
      {tiles.map(([q, r, terrain], i) => {
        const [x, y] = pos(q, r);
        return <use key={`${q},${r}`} href={tileHref(terrain, i * 3 + 1)} x={x} y={y} />;
      })}
      {tiles.map(([q, r, , n]) => {
        const [x, y] = pos(q, r);
        return n ? <NumberToken key={`n${q},${r}`} n={n} x={x} y={y} /> : null;
      })}
      <Road c={PLAYER_COLORS.orange} x1={pos(0, 0)[0] + 87} y1={pos(0, 0)[1] + 42} x2={pos(0, 0)[0] + 87} y2={pos(0, 0)[1] - 34} />
      <g transform={`translate(${pos(0, 0)[0] + 87} ${pos(0, 0)[1] - 50}) scale(1.3)`}><Settlement c={PLAYER_COLORS.orange} /></g>
      <g transform={`translate(${pos(-1, 1)[0]} ${pos(-1, 1)[1] - 100}) scale(1.3)`}><City c={PLAYER_COLORS.blue} /></g>
    </svg>
  );
}

export default function Home({ connected, onLearn, onRules }: { connected: boolean; onLearn: () => void; onRules: () => void }) {
  const [name, setName] = useState(savedName());
  const [code, setCode] = useState(roomFromUrl() ?? '');
  const invited = !!roomFromUrl();

  return (
    <div className="home">
      <div className="corner"><Prefs /></div>
      <div className="home-art"><Islet /></div>
      <div className="home-card panel">
        <h1 className="wordmark" translate="no">Hearthlands</h1>
        <p className="tagline">{t('tagline')}</p>
        <label className="field">
          <span>{t('home.name')}</span>
          {/* Focus only with a mouse: on a phone it would throw the keyboard over the page on arrival. */}
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} name="nickname" autoComplete="nickname" autoFocus={matchMedia('(pointer: fine)').matches} />
        </label>
        {!invited && (
          <button className="primary big" disabled={!connected || !name.trim()} onClick={() => createRoom(name.trim())}>
            {t('home.create')}
          </button>
        )}
        {!invited && <p className="divider">{t('home.or')}</p>}
        <form
          className="join-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim() && name.trim()) joinRoom(code, name.trim());
          }}
        >
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={t('home.code')} maxLength={8} aria-label={t('home.code')} className="code-input" name="room" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          <button className={invited ? 'primary big' : ''} disabled={!connected || !code.trim() || !name.trim()}>{t('home.join')}</button>
        </form>
        {!connected && <p className="hint">{t('home.offline')}</p>}
        {!invited && (
          <div className="learn-cta">
            <div className="learn-btns">
              <button onClick={onLearn}>{t('home.learn')}</button>
              <button onClick={onRules}>{t('home.rules')}</button>
            </div>
            <small>{t('home.learnHint')}</small>
          </div>
        )}
      </div>
    </div>
  );
}
