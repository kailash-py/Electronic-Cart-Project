import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { startAutosave } from './project';
import { resetHistory } from './store/history';

// Restore the last drawing first, so it is the starting point for undo.
startAutosave();
resetHistory();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
