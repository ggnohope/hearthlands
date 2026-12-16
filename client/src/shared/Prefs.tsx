import { setLang, t, useLang } from './i18n';
import { setSoundPrefs, useSoundPrefs } from './sound';

export function LangToggle() {
  const lang = useLang();
  return (
    <div className="lang seg" role="group" aria-label="Language">
      <button aria-pressed={lang === 'vi'} onClick={() => setLang('vi')}>VI</button>
      <button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
    </div>
  );
}

/** Sound effects and music on/off, remembered on this device. */
export function SoundToggles() {
  const p = useSoundPrefs();
  return (
    <div className="seg sound-toggles" role="group" aria-label={t('ui.sound')}>
      <button aria-pressed={p.sfx} aria-label={t('ui.sound')} data-tip={t('ui.sound')} onClick={() => setSoundPrefs({ sfx: !p.sfx })}>
        <svg viewBox="0 0 20 20" width={17} height={17} aria-hidden="true">
          <path d="M3 8h3l4-3.5v11L6 12H3z" fill="currentColor" />
          {p.sfx
            ? <path d="M13 7.2a4 4 0 0 1 0 5.6M15.4 5a7.2 7.2 0 0 1 0 10" stroke="currentColor" strokeWidth={1.8} fill="none" strokeLinecap="round" />
            : <path d="M13.5 7.5l5 5M18.5 7.5l-5 5" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />}
        </svg>
      </button>
      <button aria-pressed={p.music} aria-label={t('ui.music')} data-tip={t('ui.music')} onClick={() => setSoundPrefs({ music: !p.music })}>
        <svg viewBox="0 0 20 20" width={17} height={17} aria-hidden="true">
          <path d="M8 14.5V4.5l9-2v10" stroke="currentColor" strokeWidth={1.8} fill="none" strokeLinejoin="round" />
          <ellipse cx={5.8} cy={14.6} rx={2.6} ry={2} fill="currentColor" />
          <ellipse cx={14.8} cy={12.6} rx={2.6} ry={2} fill="currentColor" />
          {!p.music && <path d="M3 3l14 14" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />}
        </svg>
      </button>
    </div>
  );
}

/** Per-player preferences. The look is not one of them: it belongs to the table (see ThemePicker). */
export function Prefs() {
  return (
    <div className="prefs">
      <SoundToggles />
      <LangToggle />
    </div>
  );
}
