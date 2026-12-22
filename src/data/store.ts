import type { Settings, WeekRecord } from '../domain/types';

export interface Session {
  /** Family id: all data lives under families/{familyId}. */
  familyId: string;
  email?: string;
}

/** Everything the UI needs from a backend. */
export interface Store {
  readonly mode: 'firebase' | 'demo';
  onSession(cb: (s: Session | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Emails a link for choosing a new password. */
  sendPasswordReset(email: string): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  /** Calls back with null while there are no settings yet (new family). */
  onSettings(familyId: string, cb: (s: Settings | null) => void): () => void;
  saveSettings(familyId: string, s: Settings): Promise<void>;
  onWeeks(familyId: string, cb: (weeks: WeekRecord[]) => void): () => void;
  /** Shallow merge of top-level fields; `checks` entries are merged per task. */
  patchWeek(familyId: string, rec: Partial<WeekRecord> & { id: string }): Promise<void>;
}
