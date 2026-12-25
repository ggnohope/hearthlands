import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Settings, StateMsg } from '../../shared/types';
import { t, useLang } from '../../shared/i18n';
import { kickPlayer, leaveRoom, send } from '../../shared/net';
import { Prefs } from '../../shared/Prefs';
import { useLayout } from '../../shared/useLayout';
import { hexPoints, PLAYER_COLORS, terrainColor } from '../../theme/art';
import LookChooser from '../../theme/LookChooser';
import { preferredTheme, resolveTheme, setPreferredTheme } from '../../theme';
import { Modal } from '../game/Dialogs';
import { Crest, Icon, ICONS } from '../game/Hud3D';
import RulesQuick from '../rules/RulesQuick';
import Wordmark from '../home/Wordmark';
import './lobby.css';

const SCENARIOS = ['newShores', 'fourIslands', 'fogIslands', 'throughDesert', 'newWorld'];
const TB_SCENARIOS = ['none', 'rivers', 'caravans', 'barbarianAttack'];

function MapPreview({ hexes }: { hexes: [number, number, string][] }) {
  const xs = hexes.map((h) => h[0]), ys = hexes.map((h) => h[1]);
  const x0 = Math.min(...xs) - 1, y0 = Math.min(...ys) - 1.1;
  const w = Math.max(...xs) + 1 - x0, h = Math.max(...ys) + 1.1 - y0;
  return (
    <svg className="map-preview" viewBox={`${x0} ${y0} ${w} ${h}`} role="img" aria-label={t('lobby.preview')}>
      {hexes.map(([x, y, t], i) => (
        <polygon key={i} points={hexPoints(0.95, x, y)} fill={terrainColor(t)} stroke={t === 'sea' ? 'none' : 'rgba(62,51,38,.25)'} strokeWidth={0.05} />
      ))}
    </svg>
  );
}

const EXPANSIONS: (keyof Settings)[] = ['seafarers', 'citiesKnights'];
const VARIANTS: (keyof Settings)[] = ['fishermen', 'harbormaster', 'friendlyRobber', 'eventCards', 'specialBuild'];

/** What a summary button opens. `all` is the phone's single sheet with everything in it. */
type Sheet = 'sea' | 'tb' | 'variants' | 'time' | 'target' | 'all';

export default function Lobby({ state }: { state: StateMsg }) {
  const lang = useLang();
  const small = useLayout() !== 'desk';
  const { room, you } = state;
  const isHost = room.host === you;
  const s = room.settings;
  const [copied, setCopied] = useState(false);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [seatOpen, setSeatOpen] = useState<number | null>(null);
  const [rules, setRules] = useState(false);
  const link = `${location.origin}/?room=${room.code}`;

  const update = (patch: Partial<Settings>) => send({ t: 'settings', settings: { ...s, ...patch } });
  const pickTheme = (id: string) => {
    setPreferredTheme(id);
    update({ theme: id });
  };

  // A new room has no look yet: the host's last pick (3D the first time) becomes the table's, so everyone sees the same.
  const seeded = useRef('');
  useEffect(() => {
    if (!isHost || s.theme || seeded.current === room.code) return;
    seeded.current = room.code;
    update({ theme: preferredTheme().id });
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      prompt(t('lobby.copyLink'), link);
    }
  };

  const look = resolveTheme(s.theme || preferredTheme().id);
  const usedColors = new Set(room.seats.map((x) => x.color));
  const vp = s.vpTarget || s.defaultTarget || 10;
  const base = !s.seafarers && !s.citiesKnights;
  const tb = base ? s.tbScenario ?? 'none' : 'none';
  // The extra building phase is always on, but only bigger tables have one.
  const variants = VARIANTS.filter((k) => s[k] && (k !== 'specialBuild' || room.seats.length >= 5));
  const secs = (n: number) => (n ? t('lobby.seconds', { n }) : '∞');

  // ------------------------------------------------------------ the options, in groups

  const toggle = (k: keyof Settings) => (
    <label key={k} className={`option${s[k] ? ' on' : ''}`}>
      <input type="checkbox" checked={!!s[k]} disabled={!isHost} onChange={(e) => update({ [k]: e.target.checked })} />
      <span className="option-text">
        <b>{t(`opt.${k}`)}</b>
        <small>{t(`opt.${k}.d`)}</small>
      </span>
    </label>
  );
  const choice = (group: string, id: string, on: boolean, key: string, pick: () => void) => (
    <label key={id} className={`option small${on ? ' on' : ''}`}>
      <input type="radio" name={group} checked={on} disabled={!isHost} onChange={pick} />
      <span className="option-text">
        <b>{t(`${key}.${id}`)}</b>
        <small>{t(`${key}.${id}.d`)}</small>
      </span>
    </label>
  );
  const preview = room.preview && (
    <figure className="preview-box">
      <MapPreview hexes={room.preview} />
      <figcaption>{t('lobby.preview')}</figcaption>
    </figure>
  );
  const groups: Record<Exclude<Sheet, 'all'>, { title: string; value: string; body: ReactNode }> = {
    sea: {
      title: t('lobby.scenario'),
      value: t(`scn.${s.scenario ?? 'newShores'}`),
      body: (
        <>
          {preview}
          <div className="scenarios" role="radiogroup">{SCENARIOS.map((id) => choice('scenario', id, s.scenario === id, 'scn', () => update({ scenario: id })))}</div>
        </>
      ),
    },
    tb: {
      title: t('lobby.tb'),
      value: t(`tb.${tb}`),
      body: base ? (
        <>
          {tb !== 'none' && preview}
          <div className="scenarios" role="radiogroup">{TB_SCENARIOS.map((id) => choice('tb', id, tb === id, 'tb', () => update({ tbScenario: id })))}</div>
        </>
      ) : <p className="hint">{t('lobby.tbOnlyBase')}</p>,
    },
    variants: {
      title: t('lobby.variants'),
      value: variants.length ? variants.map((k) => t(`opt.${k}`)).join(', ') : t('lobby.none'),
      body: <div className="scenarios">{VARIANTS.map(toggle)}</div>,
    },
    time: {
      title: t('lobby.timeout'),
      value: secs(s.taskTimeout ?? 90),
      body: (
        <>
          <div className="target-row">
            <div className="seg" role="group" aria-label={t('lobby.timeout')}>
              {[30, 60, 90, 120, 180, 0].map((n) => (
                <button key={n} aria-pressed={(s.taskTimeout ?? 90) === n} disabled={!isHost} onClick={() => update({ taskTimeout: n })}>{n ? t('lobby.secShort', { n }) : '∞'}</button>
              ))}
            </div>
            <span className="hint">{s.taskTimeout === 0 ? t('lobby.timeoutOff') : t('lobby.timeoutHint')}</span>
          </div>
          <h3>{t('lobby.offerTimeout')}</h3>
          <div className="target-row">
            <div className="seg" role="group" aria-label={t('lobby.offerTimeout')}>
              {[0, 15, 30, 45, 60].map((n) => (
                <button key={n} aria-pressed={(s.offerTimeout ?? 30) === n} disabled={!isHost} onClick={() => update({ offerTimeout: n })}>{n ? t('lobby.secShort', { n }) : t('lobby.off')}</button>
              ))}
            </div>
            <span className="hint">{(s.offerTimeout ?? 30) === 0 ? t('lobby.offerOff') : t('lobby.offerHint')}</span>
          </div>
        </>
      ),
    },
    target: {
      title: t('lobby.target'),
      value: String(vp),
      body: (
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
      ),
    },
  };
  const order: Exclude<Sheet, 'all'>[] = [...(s.seafarers ? (['sea'] as const) : []), 'tb', 'variants', 'time', 'target'];
  const summary = (id: Sheet, title: string, value: string) => (
    <button key={id} className="summary" aria-haspopup="dialog" onClick={() => setSheet(id)}>
      <span>
        <small>{title}</small>
        <b>{value}</b>
      </span>
      <Icon d={ICONS.next} size={20} w={2.4} />
    </button>
  );
  const everything = [
    EXPANSIONS.filter((k) => s[k]).map((k) => t(`opt.${k}`)).join(', ') || (tb !== 'none' ? t(`tb.${tb}`) : t('lobby.base')),
    ...(variants.length ? [t('lobby.nVariants', { n: variants.length })] : []),
    t('lobby.points', { n: vp }),
  ].join(', ');

  // ------------------------------------------------------------ people

  const colours = (
    <div className="swatches" role="group" aria-label={t('lobby.colorYours')}>
      {Object.keys(PLAYER_COLORS).map((c) => {
        const mine = room.seats[you]?.color === c, taken = usedColors.has(c) && !mine;
        return (
          <button key={c} className={`swatch${mine ? ' on' : ''}`} disabled={taken} aria-pressed={mine} onClick={() => send({ t: 'color', color: c })}
            aria-label={`${t(`color.${c}`)}${taken ? `, ${t('lobby.taken')}` : ''}`}>
            <Crest color={c} size={40} />
          </button>
        );
      })}
    </div>
  );
  const tags = (i: number) => [i === you && t('lobby.you'), i === room.host && t('lobby.host')].filter(Boolean).join(', ');
  const start = isHost ? (
    <button className="primary big" disabled={room.seats.length < 2} onClick={() => send({ t: 'start' })}>{t('lobby.start')}</button>
  ) : <p className="lobby-wait" role="status">{t('lobby.waitHost')}</p>;
  const need = isHost && room.seats.length < 2 && <p className="lobby-need">{t('lobby.needPlayers')}</p>;
  const lookName = `${look.dim === '3d' ? '3D' : '2D'}, ${look.name[lang]}`;

  return (
    <div className={`lobby${small ? ' small' : ''}`}>
      <header className="lobby-head">
        {small ? (
          <>
            <p className="lobby-code">{t('lobby.room')} <b translate="no">{room.code}</b></p>
            <button className="invite" onClick={copy}><Icon d={ICONS.link} size={22} />{copied ? t('lobby.copied') : t('lobby.invite')}</button>
            <button className="icon-btn" onClick={leaveRoom} aria-label={t('lobby.leave')}><Icon d={ICONS.close} w={2.4} /></button>
          </>
        ) : (
          <>
            <h1><Wordmark /></h1>
            <button className="lobby-rules" onClick={() => setRules(true)}><Icon d={ICONS.book} />{t('home.rules')}</button>
            <Prefs />
          </>
        )}
      </header>

      {small ? (
        <ul className="lobby-chips" aria-label={t('lobby.players')}>
          {room.seats.map((seat, i) => (
            <li key={i}>
              <button className={seat.online ? '' : 'away'} disabled={i !== you && !isHost} onClick={() => setSeatOpen(i)} aria-label={[seat.name, tags(i)].filter(Boolean).join(', ')}>
                <Crest color={seat.color} size={24} /><span>{seat.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <section className="room-card" aria-label={t('lobby.room')}>
          <p className="room-label">{t('home.code')}</p>
          <p className="room-code" translate="no">{room.code}</p>
          <button className="invite" onClick={copy}><Icon d={ICONS.link} size={22} />{copied ? t('lobby.copied') : t('lobby.copyLink')}</button>
          <h2>{t('lobby.players')} <small>{room.seats.length}/6</small></h2>
          <ul className="seats">
            {room.seats.map((seat, i) => (
              <li key={i} className={seat.online ? '' : 'away'}>
                <Crest color={seat.color} size={28} />
                <b>{seat.name}</b>
                <em>{tags(i)}</em>
                {isHost && i !== you && (
                  <button className="seat-kick" onClick={() => kickPlayer(i)} aria-label={t('ui.kickOf', { p: seat.name })}>{t('ui.kick')}</button>
                )}
              </li>
            ))}
          </ul>
          <h2>{t('lobby.colorYours')}</h2>
          {colours}
          {room.seats.length >= 5 && <p className="hint">{t('lobby.big')}</p>}
          <div className="lobby-foot">
            <p className="lobby-look"><span>{t('look.kind')}</span><b>{lookName}</b></p>
            {need}
            <div className="lobby-actions">
              <button onClick={leaveRoom}>{t('lobby.leave')}</button>
              {start}
            </div>
          </div>
        </section>
      )}

      <section className="lobby-set">
        <div>
          <h2 className="lobby-title">{t('look.title')}</h2>
          <p className="lobby-note">{t(isHost ? 'look.note' : 'look.guest')}</p>
        </div>
        <LookChooser value={look.id} disabled={!isHost} onPick={pickTheme} />
        {small ? (
          <>
            {summary('all', t('lobby.everything'), everything)}
            {room.seats.length >= 5 && <p className="lobby-note">{t('lobby.big')}</p>}
            <div className="lobby-tools"><button className="lobby-rules" onClick={() => setRules(true)}><Icon d={ICONS.book} />{t('home.rules')}</button><Prefs /></div>
          </>
        ) : (
          <>
            <div className="lobby-exp">
              <h2>{t('lobby.expansions')}</h2>
              <div>{EXPANSIONS.map(toggle)}</div>
            </div>
            <div className="summaries">{order.map((id) => summary(id, groups[id].title, groups[id].value))}</div>
          </>
        )}
      </section>

      {small && (
        <div className="lobby-sticky">
          <span><small>{t('look.kind')}</small><b>{need || lookName}</b></span>
          {start}
        </div>
      )}

      {sheet && (
        <Modal title={sheet === 'all' ? t('lobby.everything') : groups[sheet].title} onClose={() => setSheet(null)} wide={sheet !== 'target'} className="lobby-sheet">
          {sheet !== 'all' ? groups[sheet].body : (
            <>
              <h3>{t('lobby.expansions')}</h3>
              <div className="scenarios">{EXPANSIONS.map(toggle)}</div>
              {order.map((id) => <div key={id} className="sheet-group"><h3>{groups[id].title}</h3>{groups[id].body}</div>)}
            </>
          )}
          <div className="modal-actions"><button className="primary" onClick={() => setSheet(null)}>{t('ui.close')}</button></div>
        </Modal>
      )}
      {seatOpen !== null && room.seats[seatOpen] && (
        <Modal title={seatOpen === you ? t('lobby.colorYours') : room.seats[seatOpen].name} onClose={() => setSeatOpen(null)}>
          {seatOpen === you ? colours : <p>{t('ui.kickOf', { p: room.seats[seatOpen].name })}?</p>}
          <div className="modal-actions">
            <button onClick={() => setSeatOpen(null)}>{t(seatOpen === you ? 'ui.close' : 'act.cancel')}</button>
            {seatOpen !== you && <button className="primary" onClick={() => { kickPlayer(seatOpen); setSeatOpen(null); }}>{t('ui.kick')}</button>}
          </div>
        </Modal>
      )}
      {rules && <RulesQuick settings={s} players={room.seats.length} onClose={() => setRules(false)} />}
    </div>
  );
}
