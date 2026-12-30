import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/style.css';
import { preparePiano } from './audio/player';
import { startAutosave } from './store';
import { App } from './ui/App';

startAutosave();
void preparePiano();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
