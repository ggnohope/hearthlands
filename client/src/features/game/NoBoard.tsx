import { t } from '../../shared/i18n';

/** Stands where the board should be when this browser cannot draw it: what is wrong and what helps. */
export default function NoBoard() {
  return (
    <div className="board-wrap no-board" role="alert">
      <div className="panel">
        <h2>{t('no3d.title')}</h2>
        <p>{t('no3d.why')}</p>
        <button className="primary" onClick={() => location.reload()}>{t('no3d.retry')}</button>
      </div>
    </div>
  );
}
