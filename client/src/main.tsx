import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/be-vietnam-pro/latin-400.css';
import '@fontsource/be-vietnam-pro/latin-600.css';
import '@fontsource/be-vietnam-pro/latin-ext-400.css';
import '@fontsource/be-vietnam-pro/latin-ext-600.css';
import '@fontsource/be-vietnam-pro/vietnamese-400.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sans/latin-ext-400.css';
import '@fontsource/alegreya-sans/latin-ext-700.css';
import '@fontsource/alegreya-sans/vietnamese-400.css';
import '@fontsource/alegreya-sans/vietnamese-700.css';
import './styles.css';
import App from './app/App';
import { connect } from './shared/net';

// /?studio renders the pictures on cards and buttons (see scripts/render-sprites.mjs); it is not part of the game.
if (new URLSearchParams(location.search).has('studio')) void import('./board3d/studio');
else {
  connect();
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
}
