import { useEffect, useRef, useState } from 'react';
import { t } from '../../shared/i18n';
import { Prefs } from '../../shared/Prefs';
import { GROUPS, RULES, ruleOf, type ModeId } from './content';
import { Cards, Components, useTx } from './parts';

/**
 * The full rules of every mode, reachable from the home page. A side list of modes (a select on
 * phones) and one mode at a time: summary, pieces, cards, what it changes, full rules, edge cases.
 */
export default function RulesBook({ onBack, onLearn }: { onBack: () => void; onLearn: (mode: string) => void }) {
  const tx = useTx();
  const [id, setId] = useState<ModeId>(() => (RULES.some((m) => m.id === location.hash.slice(1)) ? location.hash.slice(1) as ModeId : 'base'));
  const m = ruleOf(id);
  const top = useRef<HTMLElement>(null);
  const lastId = useRef(id);

  useEffect(() => {
    history.replaceState(null, '', `#${id}`);
    // Switching modes brings the new page to the top; the first render keeps the header in view.
    if (lastId.current !== id) top.current?.scrollIntoView({ block: 'start' });
    lastId.current = id;
  }, [id]);
  useEffect(() => () => history.replaceState(null, '', location.pathname + location.search), []);

  return (
    <div className="book">
      <header className="learn-head">
        <button onClick={onBack}>{t('rules.back')}</button>
        <Prefs />
      </header>
      <div className="book-intro">
        <h1 className="wordmark small">{t('rules.title')}</h1>
        <p className="hint">{t('rules.intro')}</p>
      </div>
      <div className="book-grid">
        <nav className="book-nav panel" aria-label={t('rules.pick')}>
          {GROUPS.map((g) => (
            <div key={g.id} className="book-group">
              <h3>{t(g.label)}</h3>
              {RULES.filter((r) => r.group === g.id).map((r) => (
                <button key={r.id} className={r.id === id ? 'on' : ''} aria-current={r.id === id ? 'page' : undefined} onClick={() => setId(r.id)}>
                  {tx(r.title)}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <label className="book-select field">
          <span>{t('rules.pick')}</span>
          <select value={id} onChange={(e) => setId(e.target.value as ModeId)}>
            {GROUPS.map((g) => (
              <optgroup key={g.id} label={t(g.label)}>
                {RULES.filter((r) => r.group === g.id).map((r) => <option key={r.id} value={r.id}>{tx(r.title)}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <article className="book-page panel" ref={top}>
          <header className="book-title">
            <div>
              <h2>{tx(m.title)}</h2>
              <p className="rule-summary">{tx(m.summary)}</p>
            </div>
            {m.lesson && <button className="primary" onClick={() => onLearn(m.lesson!)}>{t('rules.learn')}</button>}
          </header>
          {m.components.length > 0 && <section><h3>{t('rules.components')}</h3><Components m={m} /></section>}
          {m.cards && <section><h3>{t('rules.cards')}</h3><Cards m={m} /></section>}
          <section>
            <h3>{t('rules.quick')}</h3>
            <ul className="rule-quick">{m.quick.map((q) => <li key={q.en}>{tx(q)}</li>)}</ul>
          </section>
          {m.full.length > 0 && (
            <section>
              <h3>{t('rules.full')}</h3>
              {m.full.map((f) => (
                <div key={f.heading.en} className="rule-block">
                  <h4>{tx(f.heading)}</h4>
                  {f.body.map((b) => <p key={b.en}>{tx(b)}</p>)}
                </div>
              ))}
            </section>
          )}
          {m.edge.length > 0 && (
            <section>
              <h3>{t('rules.edge')}</h3>
              <div className="rule-edges">
                {m.edge.map((e) => (
                  <details key={e.q.en}>
                    <summary>{tx(e.q)}</summary>
                    <p>{tx(e.a)}</p>
                  </details>
                ))}
              </div>
            </section>
          )}
        </article>
      </div>
    </div>
  );
}
