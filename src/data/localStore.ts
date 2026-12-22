import type { Settings, WeekRecord } from '../domain/types';
import type { Session, Store } from './store';

/**
 * Demo backend: keeps everything in this browser's localStorage.
 * Used when no Firebase config is built in. Nothing is shared between devices.
 */
const KEY = 'chore-points-demo';
const FAMILY = 'demo';

interface Db {
  signedIn: boolean;
  settings: Settings | null;
  weeks: Record<string, WeekRecord>;
}

const load = (): Db => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') as Db;
  } catch {
    return { signedIn: false, settings: null, weeks: {} };
  }
};

type Listener = () => void;
const listeners = new Set<Listener>();
const save = (db: Db) => {
  localStorage.setItem(KEY, JSON.stringify(db));
  listeners.forEach((l) => l());
};
const watch = (l: Listener) => {
  listeners.add(l);
  l();
  // Keep other tabs in step too.
  const onStorage = (e: StorageEvent) => e.key === KEY && l();
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', onStorage);
  };
};

export const localStore: Store = {
  mode: 'demo',
  onSession: (cb) => watch(() => cb(load().signedIn ? { familyId: FAMILY, email: 'demo' } : null)),
  async signIn() {
    save({ ...load(), signedIn: true });
  },
  async signUp() {
    save({ ...load(), signedIn: true });
  },
  async signOut() {
    save({ ...load(), signedIn: false });
  },
  // The demo has no account, so there is no password to reset or change.
  async sendPasswordReset() {},
  async changePassword() {},
  onSettings: (_f, cb) => watch(() => cb(load().settings)),
  async saveSettings(_f, s) {
    save({ ...load(), settings: s });
  },
  onWeeks: (_f, cb) => watch(() => cb(Object.values(load().weeks))),
  async patchWeek(_f, patch) {
    const db = load();
    const prev = db.weeks[patch.id];
    db.weeks[patch.id] = {
      ...prev,
      ...patch,
      checks: { ...(prev?.checks ?? {}), ...(patch.checks ?? {}) },
    } as WeekRecord;
    save(db);
  },
};

export type { Session };
