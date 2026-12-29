import { useEffect } from 'react';

/**
 * Loads a newly published version by itself. The service worker serves the saved copy first and
 * downloads a new one in the background; once the new one takes over, the page is reloaded.
 * Screens with unsaved input hold the reload until they are closed.
 */
const CHECK_EVERY_MS = 60 * 60 * 1000;

let holds = 0;
let updateReady = false;

function reloadIfFree() {
  if (!updateReady || holds > 0) return;
  updateReady = false;
  window.location.reload();
}

/** Call in a screen where a reload would lose what the user has typed. */
export function useHoldReload() {
  useEffect(() => {
    holds++;
    return () => {
      holds--;
      // Wait a moment: the next screen may hold the reload too.
      setTimeout(reloadIfFree, 0);
    };
  }, []);
}

export function startAutoUpdate() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  // On the very first visit the worker also takes over, but the page is already the newest one.
  let hadWorker = Boolean(sw.controller);
  sw.addEventListener('controllerchange', () => {
    if (hadWorker) {
      updateReady = true;
      reloadIfFree();
    }
    hadWorker = true;
  });
  window.addEventListener('load', async () => {
    try {
      const reg = await sw.register('./sw.js', { scope: './' });
      const check = () => void reg.update().catch(() => {}); // offline: try again next time
      check(); // the browser's own check can come many seconds after the page opens
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
      setInterval(check, CHECK_EVERY_MS);
    } catch {
      // The app works without a service worker, just not offline.
    }
  });
}
