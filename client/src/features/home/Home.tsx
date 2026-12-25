import { useState } from 'react';
import { t } from '../../shared/i18n';
import { createRoom, joinRoom, roomFromUrl, savedName } from '../../shared/net';
import { Prefs } from '../../shared/Prefs';
import { useCan3D } from '../../board3d/quality';
import { Icon, ICONS } from '../game/Hud';
import Evening from './Evening';
import Wordmark from './Wordmark';
import './home.css';

export default function Home({ connected, onLearn, onRules }: { connected: boolean; onLearn: () => void; onRules: () => void }) {
  const [name, setName] = useState(savedName());
  const [code, setCode] = useState(roomFromUrl() ?? '');
  const invited = !!roomFromUrl();
  const can3D = useCan3D();

  return (
    <div className={`home${invited ? ' invited' : ''}`}>
      <Evening />
      <div className="home-title">
        <h1><Wordmark /></h1>
        <p className="tagline">{t('tagline')}</p>
      </div>
      <div className="corner"><Prefs /></div>
      <nav className="learn-btns">
        <button onClick={onLearn} data-tip={t('home.learnHint')}><Icon d={ICONS.hat} />{t('home.learn')}</button>
        <button onClick={onRules} data-tip={t('home.rulesHint')}><Icon d={ICONS.book} />{t('home.rules')}</button>
      </nav>
      <section className="home-card panel">
        <label className="field home-name">
          <span>{t('home.name')}</span>
          {/* Focus only with a mouse: on a phone it would throw the keyboard over the page on arrival. */}
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} name="nickname" autoComplete="nickname" autoFocus={matchMedia('(pointer: fine)').matches} />
        </label>
        {!invited && (
          <button className="primary big" disabled={!connected || !name.trim()} onClick={() => createRoom(name.trim())}>
            {t('home.create')}
          </button>
        )}
        {!invited && <p className="divider"><span className="long">{t('home.or')}</span><span className="short">{t('home.orShort')}</span></p>}
        <form
          className="join-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim() && name.trim()) joinRoom(code, name.trim());
          }}
        >
          <label className="field">
            <span>{t(invited ? 'home.code' : 'home.friends')}</span>
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={t('home.code')} maxLength={8} aria-label={t('home.code')} className="code-input" name="room" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </label>
          <button className={invited ? 'primary big' : 'join'} disabled={!connected || !code.trim() || !name.trim()}>{t('home.join')}</button>
        </form>
        {!connected && <p className="hint home-offline" role="status">{t('home.offline')}</p>}
        {connected && !can3D && <p className="hint home-offline home-no3d" role="alert">{t('no3d.why')}</p>}
      </section>
    </div>
  );
}
