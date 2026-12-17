import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { setLang, t, useLang } from './i18n';
import { previewSfx, setSoundPrefs, useSoundPrefs } from './sound';

export function LangToggle() {
  const lang = useLang();
  return (
    <div className="lang seg" role="group" aria-label="Language">
      <button aria-pressed={lang === 'vi'} onClick={() => setLang('vi')}>VI</button>
      <button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
    </div>
  );
}

/** Back to a usable level when a part is switched on with its slider at zero. */
const ON_LEVEL = 0.7;

/** Sound effects and music on/off, plus their volume sliders; remembered on this device. */
export function SoundToggles() {
  const p = useSoundPrefs();
  const [open, setOpen] = useState(false);
  const volBtn = useRef<HTMLButtonElement>(null);
  const sfxOn = p.sfx && p.sfxVol > 0, musicOn = p.music && p.musicVol > 0;
  return (
    <div className="seg sound-toggles" role="group" aria-label={t('ui.sound')}>
      <button aria-pressed={sfxOn} aria-label={t('ui.sound')} data-tip={t('ui.sound')}
        onClick={() => setSoundPrefs(sfxOn ? { sfx: false } : { sfx: true, sfxVol: p.sfxVol || ON_LEVEL })}>
        <svg viewBox="0 0 20 20" width={17} height={17} aria-hidden="true">
          <path d="M3 8h3l4-3.5v11L6 12H3z" fill="currentColor" />
          {sfxOn
            ? <path d="M13 7.2a4 4 0 0 1 0 5.6M15.4 5a7.2 7.2 0 0 1 0 10" stroke="currentColor" strokeWidth={1.8} fill="none" strokeLinecap="round" />
            : <path d="M13.5 7.5l5 5M18.5 7.5l-5 5" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />}
        </svg>
      </button>
      <button aria-pressed={musicOn} aria-label={t('ui.music')} data-tip={t('ui.music')}
        onClick={() => setSoundPrefs(musicOn ? { music: false } : { music: true, musicVol: p.musicVol || ON_LEVEL })}>
        <svg viewBox="0 0 20 20" width={17} height={17} aria-hidden="true">
          <path d="M8 14.5V4.5l9-2v10" stroke="currentColor" strokeWidth={1.8} fill="none" strokeLinejoin="round" />
          <ellipse cx={5.8} cy={14.6} rx={2.6} ry={2} fill="currentColor" />
          <ellipse cx={14.8} cy={12.6} rx={2.6} ry={2} fill="currentColor" />
          {!musicOn && <path d="M3 3l14 14" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />}
        </svg>
      </button>
      <button ref={volBtn} className="vol-btn" aria-expanded={open} aria-haspopup="dialog" aria-label={t('ui.volume')} data-tip={t('ui.volume')}
        onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 20 20" width={17} height={17} aria-hidden="true">
          <path d="M4 5h12M4 10h12M4 15h12" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
          <circle cx={12} cy={5} r={2.2} fill="var(--paper)" stroke="currentColor" strokeWidth={1.6} />
          <circle cx={7} cy={10} r={2.2} fill="var(--paper)" stroke="currentColor" strokeWidth={1.6} />
          <circle cx={13.5} cy={15} r={2.2} fill="var(--paper)" stroke="currentColor" strokeWidth={1.6} />
        </svg>
      </button>
      {open && volBtn.current && <VolumePop anchor={volBtn.current} onClose={() => setOpen(false)} />}
    </div>
  );
}

const POP_W = 260;

/** Two sliders under the volume button. Moving a slider of a part that is off switches it on. */
function VolumePop({ anchor, onClose }: { anchor: HTMLElement; onClose: () => void }) {
  const p = useSoundPrefs();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: -999, left: -999 });
  useLayoutEffect(() => {
    const place = () => {
      const b = anchor.getBoundingClientRect();
      // Under the button, or above it when the button sits low (the home page on a phone held sideways).
      const h = ref.current?.offsetHeight ?? 0;
      const top = b.bottom + 8 + h > innerHeight - 8 && b.top - 8 - h >= 8 ? b.top - 8 - h : b.bottom + 8;
      setPos({ top, left: Math.max(8, Math.min(innerWidth - POP_W - 8, b.right - POP_W)) });
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [anchor]);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const away = (e: PointerEvent) => {
      const n = e.target as Node;
      if (!ref.current?.contains(n) && !anchor.contains(n)) close.current();
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    ref.current?.querySelector('input')?.focus();
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [anchor]);

  const row = (label: string, on: boolean, vol: number, set: (v: number) => void, preview?: () => void) => {
    const pct = on ? Math.round(vol * 100) : 0;
    return (
      <label className="vol-row">
        <span>{label}</span>
        <input type="range" min={0} max={100} step={5} value={pct} aria-valuetext={`${pct}%`}
          onChange={(e) => set(Number(e.target.value) / 100)} onPointerUp={preview} onKeyUp={preview} />
        <b>{pct}%</b>
      </label>
    );
  };
  return createPortal(
    <div ref={ref} className="vol-pop" role="dialog" aria-label={t('ui.volume')} style={{ top: pos.top, left: pos.left, width: POP_W }}>
      {row(t('ui.sfxVol'), p.sfx, p.sfxVol, (v) => setSoundPrefs({ sfxVol: v, sfx: v > 0 }), previewSfx)}
      {row(t('ui.musicVol'), p.music, p.musicVol, (v) => setSoundPrefs({ musicVol: v, music: v > 0 }))}
    </div>,
    document.body,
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
