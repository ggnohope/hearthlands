import { useEffect, useState } from 'react';
import { t, useLang } from '../../shared/i18n';
import { lessonsDone, loadTutorials, startTutorial, useStore } from '../../shared/net';
import { Prefs } from '../../shared/Prefs';
import { NarratorPortrait } from '../../theme/art';
import { setPreferredTheme, usePreferredTheme, useTheme } from '../../theme';
import LookChooser from '../../theme/LookChooser';

/** Every mode with its lessons in order; finished lessons are ticked (remembered per browser). */
export default function TutorialMenu({ onBack, initial }: { onBack: () => void; initial?: string }) {
  const lang = useLang();
  const theme = useTheme();
  const look = usePreferredTheme();
  const { tutorials, connected } = useStore();
  const [done] = useState(lessonsDone);
  const [open, setOpen] = useState<string | null>(initial ?? null);

  useEffect(() => {
    if (connected) loadTutorials();
  }, [connected]);

  useEffect(() => {
    if (!tutorials || open) return;
    // Open the first mode that still has something to learn.
    const next = tutorials.find((m) => m.lessons.some((l) => !done.has(l.id))) ?? tutorials[0];
    setOpen(next?.id ?? null);
  }, [tutorials, open, done]);

  return (
    <div className="learn">
      <header className="learn-head">
        <button onClick={onBack}>{t('tut.back')}</button>
        <Prefs />
      </header>
      <div className="learn-intro">
        <NarratorPortrait size={96} mood="happy" />
        <div>
          <h1 className="wordmark small">{t('tut.menu')}</h1>
          <p className="speech"><b>{theme.narratorName[lang]}:</b> {t('tut.intro')}</p>
        </div>
      </div>
      <section className="panel learn-theme">
        <h2>{t('look.learn')}</h2>
        <LookChooser value={look.id} onPick={setPreferredTheme} />
      </section>
      {!tutorials && <p className="hint learn-loading">{t('tut.loading')}</p>}
      <div className="modes">
        {tutorials?.map((m) => {
          const finished = m.lessons.filter((l) => done.has(l.id)).length;
          const isOpen = open === m.id;
          return (
            <section key={m.id} className={`panel mode${isOpen ? ' open' : ''}`}>
              <button className="mode-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : m.id)}>
                <span className="mode-title">
                  <h2>{m.title[lang]}</h2>
                  <small>{m.summary[lang]}</small>
                </span>
                <span className={`mode-progress${finished === m.lessons.length ? ' all' : ''}`}>{t('tut.progress', { d: finished, n: m.lessons.length })}</span>
              </button>
              {isOpen && (
                <ol className="lessons">
                  {m.lessons.map((l, i) => {
                    const ok = done.has(l.id);
                    return (
                      <li key={l.id} className={ok ? 'done' : ''}>
                        <span className="lesson-num" aria-hidden="true">{ok ? '✓' : i + 1}</span>
                        <span className="lesson-text">
                          <b>{l.title[lang]}</b>
                          <small>{l.summary[lang]}</small>
                          <span className="lesson-steps">{t('tut.steps', { n: l.steps })}</span>
                        </span>
                        <button className={ok ? '' : 'primary'} disabled={!connected} onClick={() => startTutorial(l.id)}>
                          {ok ? t('tut.again') : t('tut.start')}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
