import { t } from '../../shared/i18n';
import { CardArt, TrackGlyph, TRACK_COLORS } from '../../theme/art';
import { progTrack } from './cards';
import { TRACKS } from './rules';

/** Development cards have no track; they share one colour. */
export const DEV_COLOR = '#8f6bb3';

interface Props {
  id: string;
  kind: 'dev' | 'progress';
  count?: number;
  /** Bought this turn: shown, but not playable yet. */
  fresh?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  /** Tutorial target name (data-tut). */
  tut?: string;
  /** Show the whole effect text instead of two lines (rules pages, choosers). */
  full?: boolean;
  /** Extra line under the effect, e.g. how many copies are in the deck. */
  note?: string;
}

/**
 * A development or progress card: a band in its track colour, an ink medallion, the name and its
 * effect. A button when it can be clicked, otherwise a plain block (rules pages). On phones the
 * effect text hides and the tooltip (long press) carries it.
 */
export default function GameCard({ id, kind, count = 1, fresh, disabled, onClick, tut, full, note }: Props) {
  const track = kind === 'progress' ? progTrack(id) : null;
  const color = track ? TRACK_COLORS[TRACKS.indexOf(track)] : DEV_COLOR;
  const name = t(`${kind === 'dev' ? 'dev' : 'prog'}.${id}`);
  const desc = t(`${kind === 'dev' ? 'devd' : 'progd'}.${id}`);
  const tip = [name, desc, track ? t(`track.${track}`) : t('ui.devCard'), fresh ? t('ui.newCard') : ''].filter(Boolean).join('\n');
  const cls = `gcard${full ? ' full' : ''}${fresh ? ' fresh' : ''}`;
  const body = (
    <>
      <span className="gcard-medal"><CardArt id={id} size={30} /></span>
      <span className="gcard-text">
        <b>{name}</b>
        <small>{desc}</small>
        {note && <em>{note}</em>}
      </span>
      {track && <span className="gcard-track"><TrackGlyph track={track} size={14} /></span>}
      {count > 1 && <span className="gcard-count">×{count}</span>}
      {fresh && <span className="gcard-ribbon">{t('ui.newCard')}</span>}
    </>
  );
  const style = { ['--tc' as string]: color };
  if (onClick || disabled !== undefined) {
    return (
      <button type="button" className={cls} style={style} disabled={disabled} onClick={onClick} data-tut={tut} data-tip={tip} aria-label={`${name}. ${desc}`}>
        {body}
      </button>
    );
  }
  return <div className={cls} style={style} data-tut={tut}>{body}</div>;
}
