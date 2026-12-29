import type { Settings, WeekRecord } from '../domain/types';
import type { Store } from './store';

/**
 * Backend that keeps everything in this browser. Nothing is shared between devices.
 * Used in development when no Firebase config is built in, and for the public demo,
 * which starts from `initial` data and is already signed in.
 */
const FAMILY = 'demo';

interface Db {
  signedIn: boolean;
  settings: Settings | null;
  weeks: Record<string, WeekRecord>;
}

type Listener = () => void;

export function createLocalStore(storage: Storage, key: string, initial?: Omit<Db, 'signedIn'>): Store {
  const empty = (): Db => (initial ? { signedIn: true, ...initial } : { signedIn: false, settings: null, weeks: {} });
  const load = (): Db => {
    try {
      return JSON.parse(storage.getItem(key) ?? '') as Db;
    } catch {
      return structuredClone(empty());
    }
  };
  const listeners = new Set<Listener>();
  const save = (db: Db) => {
    storage.setItem(key, JSON.stringify(db));
    listeners.forEach((l) => l());
  };
  const watch = (l: Listener) => {
    listeners.add(l);
    l();
    // Keep other tabs in step too.
    const onStorage = (e: StorageEvent) => e.key === key && l();
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener('storage', onStorage);
    };
  };

  return {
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
}
