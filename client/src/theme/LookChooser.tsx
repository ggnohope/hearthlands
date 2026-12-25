import { t, useLang } from '../shared/i18n';
import { useCan3D } from '../board3d/quality';
import { Icon, ICONS } from '../features/game/Hud3D';
import { THEMES } from '.';
import diorama from './looks/diorama.webp';
import fantasy from './looks/fantasy.webp';
import flat from './looks/flat.webp';
import './look-chooser.css';

const PICTURES: Record<string, string> = { diorama, fantasy, flat };

/**
 * Which table to play at: the 3D one or a 2D look, all showing the same island. Only whoever sets up the table (the
 * host, or a learner before a lesson) picks it, before the game starts; everyone else sees the choice.
 */
export default function LookChooser({ value, onPick, disabled }: { value: string; onPick: (id: string) => void; disabled?: boolean }) {
  const lang = useLang();
  const can = useCan3D();
  return (
    <div className="looks-wrap">
      <div className="looks" role="radiogroup" aria-label={t('look.title')}>
        {THEMES.map((th) => {
          const on = value === th.id;
          return (
            <label key={th.id} className={`look${th.dim === '3d' ? ' wide' : ''}${on ? ' on' : ''}${disabled ? ' fixed' : ''}`}>
              <input type="radio" name="theme" value={th.id} checked={on} disabled={disabled} onChange={() => onPick(th.id)} />
              <img src={PICTURES[th.id]} alt="" />
              <span className="look-text">
                <span className="look-name">
                  <i>{th.dim === '3d' ? '3D' : '2D'}</i>
                  <b>{th.name[lang]}</b>
                </span>
                <small>{th.blurb[lang]}</small>
              </span>
              {on && (
                <span className="look-tick">
                  <Icon d={ICONS.check} w={3} />
                </span>
              )}
            </label>
          );
        })}
      </div>
      {!can && THEMES.find((th) => th.id === value)?.dim === '3d' && <p className="look-warn">{t('look.no3d')}</p>}
    </div>
  );
}
