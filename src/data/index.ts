import { demoData } from './demo';
import { createFirebaseStore } from './firebaseStore';
import { createLocalStore } from './localStore';
import type { Store } from './store';

const env = import.meta.env;

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};

const hasFirebase = Boolean(config.apiKey && config.projectId && config.appId && config.authDomain);

/**
 * Public demo: the app's address with `?demo`. Made-up data, no sign-in, and Firebase is never started.
 * It lives in sessionStorage, so it survives a refresh, is new in every tab, and can't mix with a
 * family's own data on the same device.
 */
export const isDemo = new URLSearchParams(window.location.search).has('demo');

const DEMO_KEY = 'chore-points-public-demo';

/** The public demo, otherwise Firebase when configured at build time, otherwise a single-device store. */
export const store: Store = isDemo
  ? createLocalStore(sessionStorage, DEMO_KEY, demoData(new Date()))
  : hasFirebase
    ? createFirebaseStore(config as Parameters<typeof createFirebaseStore>[0])
    : createLocalStore(localStorage, 'chore-points-demo');

/** Where the chosen profile (a child or the parent) is remembered. */
export const profileStorage: Storage = isDemo ? sessionStorage : localStorage;

export function resetDemo() {
  sessionStorage.clear();
  window.location.reload();
}

export type { Session, Store } from './store';
