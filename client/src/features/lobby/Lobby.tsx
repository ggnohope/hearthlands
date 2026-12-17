import { useEffect, useRef, useState } from 'react';
import type { Settings, StateMsg } from '../../shared/types';
import { t } from '../../shared/i18n';
import { kickPlayer, leaveRoom, send } from '../../shared/net';
import { Prefs } from '../../shared/Prefs';
import { hexPoints, PLAYER_COLORS, terrainColor } from '../../theme/art';
import ThemePicker from '../../theme/ThemePicker';
import { DEFAULT_THEME, preferredTheme, resolveTheme, setPreferredTheme } from '../../theme';

const SCENARIOS = ['newShores', 'fourIslands', 'fogIslands', 'throughDesert', 'newWorld'];
const TB_SCENARIOS = ['none', 'rivers', 'caravans', 'barbarianAttack'];

function MapPreview({ hexes }: { hexes: [number, number, string][] }) {
  const xs = hexes.map((h) => h[0]), ys = hexes.map((h) => h[1]);
  const x0 = Math.min(...xs) - 1, y0 = Math.min(...ys) - 1.1;
  const w = Math.max(...xs) + 1 - x0, h = Math.max(...ys) + 1.1 - y0;
  return (
    <svg className="map-preview" viewBox={`${x0} ${y0} ${w} ${h}`} role="img" aria-label="map preview">
      {hexes.map(([x, y, t], i) => (
        <polygon key={i} points={hexPoints(0.95, x, y)} fill={terrainColor(t)} stroke={t === 'sea' ? 'none' : 'rgba(62,51,38,.25)'} strokeWidth={0.05} />
      ))}
    </svg>
  );
}

const EXPANSIONS: (keyof Settings)[] = ['seafarers', 'citiesKnights'];
const VARIANTS: (keyof Settings)[] = ['fishermen', 'harbormaster', 'friendlyRobber', 'eventCards'];

export default function Lobby({ state }: { state: StateMsg }) {
  const { room, you } = state;
  const isHost = room.host === you;
  const s = room.settings;
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/?room=${room.code}`;

  const update = (patch: Partial<Settings>) => send({ t: 'settings', settings: { ...s, ...patch } });
  const pickTheme = (id: string) => {
    setPreferredTheme(id);
    update({ theme: id });
  };

  // A new room starts in the default look; a host who picked another one last time gets it again.
  const seeded = useRef('');
  useEffect(() => {
    if (!isHost || s.theme || seeded.current === room.code) return;
    seeded.current = room.code;
    const mine = preferredTheme();
    if (mine !== DEFAULT_THEME) update({ theme: mine.id });
  });
  const toggle = (k: keyof Settings) => (
    <label key={k} className={`option${s[k] ? ' on' : ''}`}>
      <input type="checkbox" checked={!!s[k]} disabled={!isHost} onChange={(e) => update({ [k]: e.target.checked })} />
      <span className="option-text">
        <b>{t(`opt.${k}`)}</b>
        <small>{t(`opt.${k}.d`)}</small>
      </span>
    </label>
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      prompt(t('lobby.copyLink'), link);
    }
  };

  const usedColors = new Set(room.seats.map((x) => x.color));
  const vp = s.vpTarget || s.defaultTarget || 10;

  return (
    <div className="lobby">
      {isHost && (
        // On phones the settings are a long scroll away from the room card: keep Start in reach.
        <div className="lobby-sticky">
          <span>{t('lobby.players')} {room.seats.length}/6</span>
          <button className="primary" disabled={room.seats.length < 2} onClick={() => send({ t: 'start' })}>
            {room.seats.length < 2 ? t('lobby.needPlayers') : t('lobby.start')}
          </button>
        </div>
      )}
      <header className="lobby-head">
        <h1 className="wordmark small" translate="no">Hearthlands</h1>
        <Prefs />
      </header>
      <div className="lobby-grid">
        <section className="panel room-card">
          <p className="room-label">{t('lobby.room')}</p>
          <p className="room-code" translate="no">{room.code}</p>
          <button onClick={copy}>{copied ? t('lobby.copied') : t('lobby.copyLink')}</button>
          <h2>{t('lobby.players')} <small>{room.seats.length}/6</small></h2>
          <ul className="seats">
            {room.seats.map((seat, i) => (
              <li key={i} style={{ ['--pc' as string]: PLAYER_COLORS[seat.color] }} className={seat.online ? '' : 'away'}>
                <span className="chip" />
                <span>{seat.name}</span>
                {i === room.host && <em>{t('lobby.host')}</em>}
                {i === you && <em>{t('lobby.you')}</em>}
                {isHost && i !== you && (
                  <button className="mini seat-kick" onClick={() => kickPlayer(i)} aria-label={t('ui.kickOf', { p: seat.name })}>{t('ui.kick')}</button>
                )}
              </li>
            ))}
          </ul>
          <div className="swatches" role="group" aria-label={t('lobby.color')}>
            {Object.entries(PLAYER_COLORS).map(([c, hex]) => (
              <button key={c} className={`swatch${room.seats[you]?.color === c ? ' on' : ''}`} style={{ background: hex }}
                disabled={usedColors.has(c) && room.seats[you]?.color !== c} onClick={() => send({ t: 'color', color: c })} aria-label={c} />
            ))}
          </div>
          {room.seats.length >= 5 && <p className="hint">{t('lobby.big')}</p>}
          <div className="lobby-actions">
            <button onClick={leaveRoom}>{t('lobby.leave')}</button>
            {isHost ? (
              <button className="primary big" disabled={room.seats.length < 2} onClick={() => send({ t: 'start' })}>
                {room.seats.length < 2 ? t('lobby.needPlayers') : t('lobby.start')}
              </button>
            ) : (
              <p className="hint">{t('lobby.waitHost')}</p>
            )}
          </div>
        </section>
        <section className="panel rules-card">
          <h2>{t('lobby.theme')}</h2>
          <ThemePicker value={resolveTheme(s.theme).id} disabled={!isHost} onPick={pickTheme} />
          <p className="hint">{isHost ? t('lobby.themeHost') : t('lobby.themeGuest')}</p>
          <h2>{t('lobby.expansions')}</h2>
          {EXPANSIONS.map(toggle)}
          {s.seafarers && (
            <>
              <h2>{t('lobby.scenario')}</h2>
              <div className="scenarios" role="radiogroup">
                {SCENARIOS.map((id) => (
                  <label key={id} className={`option small${s.scenario === id ? ' on' : ''}`}>
                    <input type="radio" name="scenario" checked={s.scenario === id} disabled={!isHost} onChange={() => update({ scenario: id })} />
                    <span className="option-text">
                      <b>{t(`scn.${id}`)}</b>
                      <small>{t(`scn.${id}.d`)}</small>
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}
          {room.preview && (
            <figure className="preview-box">
              <MapPreview hexes={room.preview} />
              <figcaption className="hint">{t('lobby.preview')}</figcaption>
            </figure>
          )}
          <h2>{t('lobby.tb')}</h2>
          {s.seafarers || s.citiesKnights ? (
            <p className="hint">{t('lobby.tbOnlyBase')}</p>
          ) : (
            <div className="scenarios" role="radiogroup">
              {TB_SCENARIOS.map((id) => (
                <label key={id} className={`option small${(s.tbScenario ?? 'none') === id ? ' on' : ''}`}>
                  <input type="radio" name="tb" checked={(s.tbScenario ?? 'none') === id} disabled={!isHost} onChange={() => update({ tbScenario: id })} />
                  <span className="option-text">
                    <b>{t(`tb.${id}`)}</b>
                    <small>{t(`tb.${id}.d`)}</small>
                  </span>
                </label>
              ))}
            </div>
          )}
          <h2>{t('lobby.variants')}</h2>
          {VARIANTS.map(toggle)}
          {toggle('specialBuild')}
          <h2>{t('lobby.timeout')}</h2>
          <div className="target-row">
            <div className="seg" role="group" aria-label={t('lobby.timeout')}>
              {[30, 60, 90, 120, 180, 0].map((n) => (
                <button key={n} aria-pressed={(s.taskTimeout ?? 90) === n} disabled={!isHost} onClick={() => update({ taskTimeout: n })}
                  data-tip={n ? t('lobby.seconds', { n }) : t('lobby.timeoutOff')}>
                  {n ? t('lobby.secShort', { n }) : '∞'}
                </button>
              ))}
            </div>
            <span className="hint">{s.taskTimeout === 0 ? t('lobby.timeoutOff') : t('lobby.timeoutHint')}</span>
          </div>
          <h2>{t('lobby.offerTimeout')}</h2>
          <div className="target-row">
            <div className="seg" role="group" aria-label={t('lobby.offerTimeout')}>
              {[0, 15, 30, 45, 60].map((n) => (
                <button key={n} aria-pressed={(s.offerTimeout ?? 30) === n} disabled={!isHost} onClick={() => update({ offerTimeout: n })}
                  data-tip={n ? t('lobby.seconds', { n }) : t('lobby.offerOff')}>
                  {n ? t('lobby.secShort', { n }) : t('lobby.off')}
                </button>
              ))}
            </div>
            <span className="hint">{(s.offerTimeout ?? 30) === 0 ? t('lobby.offerOff') : t('lobby.offerHint')}</span>
          </div>
          <h2>{t('lobby.target')}</h2>
          <div className="target-row">
            <div className="stepper">
              <button disabled={!isHost || vp <= 5} onClick={() => update({ vpTarget: vp - 1 })} aria-label="−1">−</button>
              <b>{vp}</b>
              <button disabled={!isHost || vp >= 20} onClick={() => update({ vpTarget: vp + 1 })} aria-label="+1">+</button>
            </div>
            {s.vpTarget && isHost ? (
              <button className="mini" onClick={() => update({ vpTarget: 0 })}>{t('lobby.auto', { n: s.defaultTarget })}</button>
            ) : (
              <span className="hint">{s.vpTarget ? '' : t('lobby.autoNote')}</span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
