import { useEffect, useRef, useState } from 'react';
import type { TutorialJ } from '../../shared/types';
import { t, useLang } from '../../shared/i18n';
import { leaveRoom, markLessonDone, startTutorial, tutorialOp, useStore } from '../../shared/net';
import { NarratorPortrait } from '../../theme/art';
import { useTheme } from '../../theme';
import { GUIDE_CODES } from './codes';
import { play } from '../../shared/sound';

/**
 * The guide's card: what to read, the question to answer or the move to make, with progress,
 * a "show me" button for moves and restart/exit. Wrong moves make it shake and show the hint.
 */
export default function Coach({ tut }: { tut: TutorialJ }) {
  const lang = useLang();
  const theme = useTheme();
  const { error } = useStore();
  const [nudge, setNudge] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    if (error && GUIDE_CODES.includes(error.code)) {
      setNudge(error.id);
      play('error');
    }
  }, [error]);
  useEffect(() => {
    // A new step always opens the card, so its text is never missed.
    setNudge(0);
    setCollapsed(false);
    card.current?.scrollTo({ top: 0 });
  }, [tut.step, tut.lesson]);
  useEffect(() => {
    if (tut.done) {
      markLessonDone(tut.lesson);
      play('upgrade');
    }
  }, [tut.done, tut.lesson]);

  const quizRight = tut.kind === 'quiz' && tut.answered != null;
  const mood = tut.done || quizRight ? 'happy' : nudge ? 'oops' : 'idle';
  const pct = Math.round(((tut.done ? tut.steps : tut.step) / tut.steps) * 100);

  return (
    <aside ref={card} className={`panel coach${nudge ? ' nudge' : ''}${collapsed ? ' collapsed' : ''}`} key={nudge} aria-live="polite">
      <header className="coach-head">
        <NarratorPortrait size={58} mood={mood} />
        <div className="coach-meta">
          <span className="coach-name">{theme.narratorName[lang]}</span>
          <b className="coach-lesson">{tut.title[lang]}</b>
          <span className="coach-step">
            {tut.done ? t('tut.done') : t('tut.step', { i: tut.step + 1, n: tut.steps })}
            <span className="coach-bar"><i style={{ width: `${pct}%` }} /></span>
          </span>
        </div>
        {collapsed && (
          <button className="mini coach-exit" onClick={leaveRoom} aria-label={t('tut.exit')} data-tip={t('tut.exit')}>✕</button>
        )}
        <button className="mini coach-fold" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)} aria-label="toggle">
          {collapsed ? '▴' : '▾'}
        </button>
      </header>

      {!collapsed && (
        <div className="coach-body">
          {tut.done ? (
            <>
              <p className="coach-text">{t('tut.doneText')} {!tut.next && t('tut.allDone')}</p>
              <div className="coach-actions">
                {tut.next && <button className="primary" onClick={() => startTutorial(tut.next!)}>{t('tut.nextLesson')}</button>}
                <button onClick={leaveRoom}>{t('tut.toMenu')}</button>
              </div>
            </>
          ) : (
            <>
              {tut.kind === 'quiz' && <span className="coach-kicker">{t('tut.question')}</span>}
              {tut.kind === 'do' && <span className="coach-kicker do">{t('tut.doIt')}</span>}
              <p className="coach-text">{tut.text?.[lang]}</p>

              {tut.kind === 'do' && nudge > 0 && tut.hint && (
                <p className="coach-hint"><b>{t('tut.wrong')}</b> {tut.hint[lang]}</p>
              )}

              {tut.kind === 'quiz' && (
                <div className="quiz">
                  {tut.options?.map((o, i) => {
                    const wrong = tut.wrong?.includes(i);
                    const right = tut.answered === i;
                    return (
                      <button key={i} className={`quiz-opt${wrong ? ' wrong' : ''}${right ? ' right' : ''}`}
                        disabled={wrong || quizRight} onClick={() => tutorialOp('answer', { index: i })}>
                        {o[lang]}
                      </button>
                    );
                  })}
                  {!quizRight && (tut.wrong?.length ?? 0) > 0 && <p className="coach-hint">{t('tut.tryAgain')}</p>}
                  {quizRight && <p className="coach-explain"><b>{t('tut.right')}</b> {tut.explain?.[lang]}</p>}
                </div>
              )}

              <div className="coach-actions">
                {(tut.kind === 'info' || quizRight) && (
                  <button className="primary" onClick={() => tutorialOp('next')}>{t('tut.next')}</button>
                )}
                {tut.kind === 'do' && <button onClick={() => tutorialOp('demo')}>{t('tut.demo')}</button>}
              </div>
            </>
          )}
          <footer className="coach-foot">
            <button className="link" onClick={() => tutorialOp('restart')}>{t('tut.restart')}</button>
            <button className="link" onClick={leaveRoom}>{t('tut.exit')}</button>
          </footer>
        </div>
      )}
    </aside>
  );
}
