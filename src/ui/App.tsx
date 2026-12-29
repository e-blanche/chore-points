import { useEffect, useMemo, useState } from 'react';
import { useHoldReload } from '../autoUpdate';
import { isDemo, profileStorage, resetDemo, store, type Session } from '../data';
import { DEMO_PIN } from '../data/demo';
import { DEFAULT_SETS, defaultSettings, migrateSettings } from '../domain/defaults';
import type { Settings, WeekRecord } from '../domain/types';
import { countedWeeks, hashPin, weekIdOf } from '../domain/week';
import { PinPrompt, useNow } from './common';
import { ChildHome } from './ChildHome';
import { ParentHome } from './ParentHome';

const PROFILE_KEY = 'chore-points-profile';

export function App() {
  return (
    <>
      {isDemo && <DemoBanner />}
      <FamilyApp />
    </>
  );
}

function DemoBanner() {
  return (
    <aside className="demo-banner">
      <span>
        <b>Demo</b>, sample data. Parent PIN: <b>{DEMO_PIN}</b>
      </span>
      <button className="btn ghost small" onClick={resetDemo}>
        Start over
      </button>
    </aside>
  );
}

function FamilyApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [settings, setSettings] = useState<Settings | null | undefined>(undefined);
  const [allWeeks, setWeeks] = useState<WeekRecord[]>([]);
  const [profile, setProfileState] = useState<string | null>(() => profileStorage.getItem(PROFILE_KEY));
  const [askPin, setAskPin] = useState(false);
  const now = useNow();
  const weeks = useMemo(() => (settings ? countedWeeks(allWeeks, settings) : []), [allWeeks, settings]);

  const setProfile = (p: string | null) => {
    if (p) profileStorage.setItem(PROFILE_KEY, p);
    else profileStorage.removeItem(PROFILE_KEY);
    setProfileState(p);
  };

  useEffect(() => store.onSession(setSession), []);
  useEffect(() => {
    if (!session) return;
    setSettings(undefined);
    const familyId = session.familyId;
    const off1 = store.onSettings(familyId, (s) => {
      const migrated = s && migrateSettings(s);
      if (migrated) void store.saveSettings(familyId, migrated); // the listener then delivers the new version
      else setSettings(s);
    });
    const off2 = store.onWeeks(session.familyId, setWeeks);
    return () => {
      off1();
      off2();
    };
  }, [session?.familyId]);

  if (session === undefined || (session && settings === undefined)) return <div className="loading">Loading…</div>;
  if (!session) return <AuthScreen />;
  if (!settings) return <SetupScreen familyId={session.familyId} onDone={() => setProfile('parent')} />;

  const child = settings.children.find((c) => c.id === profile);
  if (profile === 'parent') {
    return (
      <ParentHome
        familyId={session.familyId}
        settings={settings}
        weeks={weeks}
        now={now}
        onSwitchProfile={() => setProfile(null)}
      />
    );
  }
  if (child) {
    return (
      <ChildHome
        familyId={session.familyId}
        settings={settings}
        weeks={weeks}
        child={child}
        now={now}
        onSwitchProfile={() => setProfile(null)}
      />
    );
  }

  return (
    <div className="screen center">
      <h1 className="logo">Chore Points</h1>
      <p className="sub">Who is using this phone?</p>
      <div className="profiles">
        {settings.children.map((c) => (
          <button key={c.id} className="profile" style={{ background: c.color }} onClick={() => setProfile(c.id)}>
            <span className="avatar">{c.name.slice(0, 1).toUpperCase()}</span>
            {c.name}
          </button>
        ))}
        <button className="profile parent-profile" onClick={() => setAskPin(true)}>
          <span className="avatar">🔒</span>
          Parent
        </button>
      </div>
      {askPin && (
        <PinPrompt
          pinHash={settings.parentPinHash}
          onCancel={() => setAskPin(false)}
          onOk={() => {
            setAskPin(false);
            setProfile('parent');
          }}
        />
      )}
    </div>
  );
}

function AuthScreen() {
  useHoldReload();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (store.mode === 'demo') {
    return (
      <div className="screen center">
        <h1 className="logo">Chore Points</h1>
        <p className="sub">Demo mode: everything is saved only on this device.</p>
        <button className="btn primary big" onClick={() => void store.signIn('', '')}>
          Start
        </button>
      </div>
    );
  }

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      if (mode === 'signin') await store.signIn(email, password);
      else await store.signUp(email, password);
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      setError(
        code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')
          ? 'Wrong email or password.'
          : code.includes('email-already-in-use')
            ? 'This family account already exists. Sign in instead.'
            : code.includes('weak-password')
              ? 'Use at least 6 characters for the password.'
              : code.includes('network')
                ? 'No internet connection.'
                : 'Something went wrong. Try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen center">
      <h1 className="logo">Chore Points</h1>
      <p className="sub">
        {mode === 'signin'
          ? 'Sign in with the family account. Use the same account on every phone.'
          : 'Create one family account. You will use it on your phone and on the kids’ phones.'}
      </p>
      <form
        className="auth-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input type="email" autoComplete="username" placeholder="Family email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input
          type="password"
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <button className="btn primary block big" disabled={busy || !email || !password}>
          {mode === 'signin' ? 'Sign in' : 'Create family account'}
        </button>
      </form>
      <button className="btn link" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
        {mode === 'signin' ? 'First time? Create a family account' : 'Already have an account? Sign in'}
      </button>
    </div>
  );
}

function SetupScreen({ familyId, onDone }: { familyId: string; onDone: () => void }) {
  useHoldReload();
  const [names, setNames] = useState(['', '']);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [firstA, setFirstA] = useState(0);
  const [error, setError] = useState('');

  const create = async () => {
    const childNames = names.map((n) => n.trim());
    if (childNames.some((n) => !n)) return setError('Enter both names.');
    if (pin.length < 4) return setError('The PIN needs at least 4 digits.');
    if (pin !== pin2) return setError('The PINs are different.');
    const s = defaultSettings({
      childNames,
      parentPinHash: await hashPin(pin),
      anchorWeekId: weekIdOf(new Date()),
    });
    const [c1, c2] = s.children;
    s.rotation.anchorAssignment = firstA === 0 ? { [c1.id]: 'A', [c2.id]: 'B' } : { [c1.id]: 'B', [c2.id]: 'A' };
    await store.saveSettings(familyId, s);
    onDone();
  };

  return (
    <div className="screen">
      <h1 className="logo">Set up your family</h1>
      <p className="sub">You can change everything later in Parent → Settings, including chores, points and money.</p>
      <div className="card">
        {names.map((n, i) => {
          const mySet = i === firstA ? 0 : 1;
          return (
            <div key={i} className="setup-child">
              <label className="field">
                <span>Child {i + 1}: your name</span>
                <input value={n} onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))} />
              </label>
              <div className="set-choice" role="radiogroup" aria-label={`Set for child ${i + 1}`}>
                {DEFAULT_SETS.slice(0, 2).map((s, k) => (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={mySet === k}
                    className={`set-option ${mySet === k ? 'chosen' : ''}`}
                    onClick={() => setFirstA(k === 0 ? i : 1 - i)}
                  >
                    <b>{s.name}</b>
                    <span>{s.subtitle}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <p className="hint">Each of you keeps your set every week. A parent can change it later in Settings.</p>
        <label className="field">
          <span>Parent PIN (to open the parent screens)</span>
          <input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
        </label>
        <label className="field">
          <span>PIN again</span>
          <input type="password" inputMode="numeric" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary block big" onClick={() => void create()}>
          Start
        </button>
      </div>
    </div>
  );
}
