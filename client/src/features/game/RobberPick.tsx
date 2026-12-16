import { t } from '../../shared/i18n';
import { Pirate, Robber } from '../../theme/art';

export type RobberPiece = 'robber' | 'pirate';

/**
 * When a 7 or a Knight card may move either the robber or the pirate: choose the piece first, then
 * only its tiles light up. Sits over the bottom of the board so the board stays visible.
 */
export default function RobberPick({ onPick }: { onPick: (p: RobberPiece) => void }) {
  return (
    <div className="panel context robber-pick" role="group" aria-label={t('rp.title')}>
      <p><b>{t('rp.title')}</b></p>
      <div className="rp-options">
        {(['robber', 'pirate'] as const).map((p) => (
          <button key={p} className="rp-option" data-tut={`pick-${p}`} onClick={() => onPick(p)}>
            <svg viewBox="-32 -40 64 68" width={46} height={46} aria-hidden="true">{p === 'robber' ? <Robber /> : <Pirate />}</svg>
            <span>
              <b>{t(`rp.${p}`)}</b>
              <small>{t(`rp.${p}Hint`)}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
