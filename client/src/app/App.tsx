import { useEffect, useLayoutEffect, useState } from 'react';
import { errorText, t, useLang } from '../shared/i18n';
import TooltipHost from '../shared/Tooltip';
import { useStore } from '../shared/net';
import { DEFAULT_THEME, resolveTheme, setTheme, usePreferredTheme, useTheme } from '../theme';
import Home from '../features/home/Home';
import Lobby from '../features/lobby/Lobby';
import GameScreen from '../features/game/GameScreen';
import TutorialMenu from '../features/tutorial/TutorialMenu';
import { GUIDE_CODES } from '../features/tutorial/codes';

export default function App() {
  useLang();
  const theme = useTheme();
  const { connected, state, error } = useStore();
  const [toast, setToast] = useState<string | null>(null);
  const [learning, setLearning] = useState(false);
  const preferred = usePreferredTheme();

  // At a table everyone sees the look its host chose; the lesson menu previews the learner's pick;
  // everywhere else shows the default. Applied before paint so a table never flashes another look.
  const wanted = state ? resolveTheme(state.room.settings.theme) : learning ? preferred : DEFAULT_THEME;
  useLayoutEffect(() => setTheme(wanted.id), [wanted]);

  useEffect(() => {
    // The tutorial guide answers its own codes; everything else is a toast.
    if (!error || GUIDE_CODES.includes(error.code)) return;
    setToast(errorText(error.code));
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [error]);

  return (
    <>
      <div key={theme.id} className="themed">
        {!state ? (
          learning ? <TutorialMenu onBack={() => setLearning(false)} /> : <Home connected={connected} onLearn={() => setLearning(true)} />
        ) : !state.room.started ? <Lobby state={state} /> : <GameScreen state={state} />}
      </div>
      {state && !connected && <div className="banner">{t('ui.reconnecting')}</div>}
      {toast && <div className="toast" role="alert">{toast}</div>}
      <TooltipHost />
    </>
  );
}
