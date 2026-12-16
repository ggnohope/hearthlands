import { useLang } from '../shared/i18n';
import { THEMES } from '.';
import { hexPoints } from './shared';

/** A few land hexes in a theme's own colours, so the choice can be judged at a glance. */
function Swatch({ id }: { id: string }) {
  const th = THEMES.find((x) => x.id === id)!;
  const r = 10, w = r * Math.sqrt(3);
  const land: [number, number, string][] = [
    [0, 0, 'forest'], [w, 0, 'fields'], [2 * w, 0, 'hills'],
    [w / 2, r * 1.5, 'pasture'], [w * 1.5, r * 1.5, 'mountains'],
  ];
  return (
    <svg className="theme-swatch" viewBox={`${-w / 2 - 4} ${-r - 4} ${3 * w + 8} ${r * 3.5 + 8}`} aria-hidden="true">
      <rect x={-w / 2 - 4} y={-r - 4} width={3 * w + 8} height={r * 3.5 + 8} rx={6} fill={th.terrainColor('sea')} />
      {land.map(([x, y, t]) => (
        <polygon key={t} points={hexPoints(r - 0.6, x, y)} fill={th.terrainColor(t)} stroke="rgba(40,30,20,.28)" strokeWidth={0.8} />
      ))}
    </svg>
  );
}

/**
 * The table's look. Only whoever sets up the table (the host, or a learner before a lesson) picks it;
 * everyone else sees the choice greyed out.
 */
export default function ThemePicker({ value, onPick, disabled }: { value: string; onPick: (id: string) => void; disabled?: boolean }) {
  const lang = useLang();
  return (
    <div className="theme-picker" role="radiogroup">
      {THEMES.map((th) => (
        <label key={th.id} className={`option small theme-option${value === th.id ? ' on' : ''}`}>
          <input type="radio" name="theme" checked={value === th.id} disabled={disabled} onChange={() => onPick(th.id)} />
          <Swatch id={th.id} />
          <span className="option-text">
            <b>{th.name[lang]}</b>
            <small>{th.blurb[lang]}</small>
          </span>
        </label>
      ))}
    </div>
  );
}
