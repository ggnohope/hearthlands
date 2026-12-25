import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { setLang, t, useLang } from './i18n';
import { previewSfx, setSoundPrefs, useSoundPrefs } from './sound';
import { canShow3D, setQuality, useQuality, type QualityChoice } from '../board3d/quality';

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

/** Sound effects, music and the board's graphics behind one button; remembered on this device. */
export function SoundToggles() {
  const p = useSoundPrefs();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const on = (p.sfx && p.sfxVol > 0) || (p.music && p.musicVol > 0);
  return (
    <>
      <button ref={btn} className="icon-btn sound-btn" aria-expanded={open} aria-haspopup="dialog" aria-label={t('ui.sound')} data-tip={t('ui.sound')} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={`M4 9.5 H7.5 L12 5.5 V18.5 L7.5 14.5 H4 Z ${on ? 'M15.5 9 Q18 12 15.5 15 M18 6.5 Q22 12 18 17.5' : 'M16 9.5 L21 14.5 M21 9.5 L16 14.5'}`} />
        </svg>
      </button>
      {open && btn.current && <VolumePop anchor={btn.current} onClose={() => setOpen(false)} />}
    </>
  );
}

const POP_W = 300;

/** Each part's switch and slider (moving the slider of a part that is off switches it on), and the graphics choice. */
function VolumePop({ anchor, onClose }: { anchor: HTMLElement; onClose: () => void }) {
  const quality = useQuality();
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
      <div className="vol-row">
        <button className="mini" aria-pressed={pct > 0} onClick={() => set(pct ? 0 : vol || ON_LEVEL)}>{label}</button>
        <input type="range" min={0} max={100} step={5} value={pct} aria-valuetext={`${pct}%`} aria-label={label}
          onChange={(e) => set(Number(e.target.value) / 100)} onPointerUp={preview} onKeyUp={preview} />
        <b>{pct}%</b>
      </div>
    );
  };
  return createPortal(
    <div ref={ref} className="vol-pop" role="dialog" aria-label={t('ui.volume')} style={{ top: pos.top, left: pos.left, width: POP_W }}>
      <div className="vol-rows">
        {row(t('ui.sfxVol'), p.sfx, p.sfxVol, (v) => setSoundPrefs(v ? { sfxVol: v, sfx: true } : { sfx: false }), previewSfx)}
        {row(t('ui.musicVol'), p.music, p.musicVol, (v) => setSoundPrefs(v ? { musicVol: v, music: true } : { music: false }))}
      </div>
      {canShow3D() && (
        <div className="vol-gfx">
          <span id="gfx-label">{t('b3.quality')}</span>
          <div className="seg" role="group" aria-labelledby="gfx-label">
            {(['auto', 'high', 'mid', 'low'] as QualityChoice[]).map((q) => (
              <button key={q} aria-pressed={quality === q} onClick={() => setQuality(q)}>{t(`b3.q.${q}`)}</button>
            ))}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

/** Per-player preferences. */
export function Prefs() {
  return (
    <div className="prefs">
      <SoundToggles />
      <LangToggle />
    </div>
  );
}
