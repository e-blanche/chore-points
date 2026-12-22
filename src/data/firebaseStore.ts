import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  collection,
  doc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
} from 'firebase/firestore';
import type { Settings, WeekRecord } from '../domain/types';
import type { Store } from './store';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

/**
 * Firebase backend. One shared "family account" (email + password) is signed in on every
 * device; its uid is the family id, and the security rules only let that account read and
 * write families/{uid}. Who is using the device (a child or the parent) is chosen in the app,
 * and parent screens are behind a PIN.
 */
export function createFirebaseStore(config: FirebaseConfig): Store {
  const app = initializeApp(config);
  // initializeAuth (not getAuth) so it works inside the Android WebView too.
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  const db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });

  const familyDoc = (familyId: string) => doc(db, 'families', familyId);
  const weeksCol = (familyId: string) => collection(db, 'families', familyId, 'weeks');

  return {
    mode: 'firebase',
    onSession: (cb) =>
      onAuthStateChanged(auth, (u) => cb(u ? { familyId: u.uid, email: u.email ?? undefined } : null)),
    async signIn(email, password) {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },
    async signUp(email, password) {
      await createUserWithEmailAndPassword(auth, email.trim(), password);
    },
    signOut: () => signOut(auth),
    async sendPasswordReset(email) {
      await sendPasswordResetEmail(auth, email.trim());
    },
    async changePassword(currentPassword, newPassword) {
      const user = auth.currentUser;
      if (!user?.email) throw new Error('Not signed in');
      // Firebase only changes the password right after a sign-in, so confirm the current one first.
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
      await updatePassword(user, newPassword);
    },
    onSettings: (familyId, cb) =>
      onSnapshot(familyDoc(familyId), (snap) => cb(snap.exists() ? ((snap.data().settings as Settings) ?? null) : null)),
    async saveSettings(familyId, settings) {
      // Replace the whole settings object so removed tasks/children really disappear.
      await setDoc(familyDoc(familyId), { settings, updatedAt: Date.now() });
    },
    onWeeks: (familyId, cb) =>
      onSnapshot(weeksCol(familyId), (snap) => cb(snap.docs.map((d) => d.data() as WeekRecord))),
    async patchWeek(familyId, rec) {
      // merge: true deep-merges maps, so ticking one task never overwrites another one.
      await setDoc(doc(weeksCol(familyId), rec.id), rec, { merge: true });
    },
  };
}
