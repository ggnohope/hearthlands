import { useEffect, useRef, useState } from 'react';
import { t } from '../../shared/i18n';
import type { Settings } from '../../shared/types';
import { activeModes, ruleOf, type ModeId } from './content';
import { Cards, Components, useTx } from './parts';

/**
 * The in-game rules reference: one tab per mode this table plays, each with what the mode changes,
 * the pieces it adds and its cards. Full rules and edge cases live in the rules book on the home page.
 * A centred dialog on desktop, a full-height sheet on phones (see .rules-quick in styles.css).
 */
export default function RulesQuick({ settings, players, onClose }: { settings: Settings; players: number; onClose: () => void }) {
  const tx = useTx();
  const modes = activeModes(settings, players);
  const [tab, setTab] = useState<ModeId>(modes[modes.length - 1]);
  const m = ruleOf(tab);
  const body = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  // The parent passes a new onClose on every game update; read it through a ref so focus moves to
  // the close button once, when the dialog opens, not on every server state.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    closeBtn.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    // Block body: scrollTo returns a promise in recent browsers, and an effect must not return one.
    body.current?.scrollTo({ top: 0 });
  }, [tab]);

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal wide rules-quick" role="dialog" aria-modal="true" aria-label={t('rules.quickTitle')} onClick={(e) => e.stopPropagation()}>
        <header className="rq-head">
          <h2>{t('rules.quickTitle')}</h2>
          <button ref={closeBtn} className="icon-btn" onClick={onClose} aria-label={t('ui.close')}>✕</button>
        </header>
        {modes.length > 1 && (
          <div className="rq-tabs" role="tablist">
            {modes.map((id) => (
              <button key={id} role="tab" aria-selected={id === tab} className={id === tab ? 'on' : ''} onClick={() => setTab(id)}>
                {tx(ruleOf(id).title)}
              </button>
            ))}
          </div>
        )}
        <div className="rq-body" ref={body} role="tabpanel">
          <p className="rule-summary">{tx(m.summary)}</p>
          <h3>{t('rules.quick')}</h3>
          <ul className="rule-quick">{m.quick.map((q) => <li key={q.en}>{tx(q)}</li>)}</ul>
          {m.components.length > 0 && <><h3>{t('rules.components')}</h3><Components m={m} /></>}
          {m.cards && <><h3>{t('rules.cards')}</h3><Cards m={m} players={players} /></>}
          <p className="hint rq-foot">{t('rules.onTable')}</p>
        </div>
      </div>
    </div>
  );
}
