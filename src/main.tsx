import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startAutoUpdate } from './autoUpdate';
import { App } from './ui/App';
import './styles.css';

startAutoUpdate();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
