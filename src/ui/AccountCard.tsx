import { useState } from 'react';
import { store } from '../data';
import { authErrorText } from './authError';

/** Parent settings: which family account this is, and its password. */
export function AccountCard({ email }: { email: string }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>, doneText: string) => {
    setBusy(true);
    setError('');
    setDone('');
    try {
      await action();
      setCurrent('');
      setNext('');
      setAgain('');
      setDone(doneText);
    } catch (e) {
      setError(authErrorText(e, 'Wrong current password.'));
    } finally {
      setBusy(false);
    }
  };

  const change = () => {
    setDone('');
    if (next.length < 6) return setError('Use at least 6 characters for the password.');
    if (next !== again) return setError('The new passwords are different.');
    void run(
      () => store.changePassword(current, next),
      'Password changed. Sign in with the new password on the other phones.',
    );
  };

  return (
    <section className="card">
      <h3>Family account</h3>
      <form
        className="account-form"
        onSubmit={(e) => {
          e.preventDefault();
          change();
        }}
      >
        <label className="field">
          <span>Email you sign in with</span>
          {/* A real username field, so password managers update the right login. */}
          <input type="email" autoComplete="username" value={email} readOnly />
        </label>
        <label className="field">
          <span>Current password</span>
          <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </label>
        <label className="field">
          <span>New password</span>
          <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </label>
        <label className="field">
          <span>New password again</span>
          <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        {done && <p className="notice ok" role="status">{done}</p>}
        <button className="btn primary block" disabled={busy || !current || !next || !again}>
          Change password
        </button>
      </form>
      <button
        className="btn link small"
        disabled={busy}
        onClick={() =>
          void run(() => store.sendPasswordReset(email), `Reset link sent to ${email}. Check the spam folder too.`)
        }
      >
        Don't know the current password? Email a reset link
      </button>
    </section>
  );
}
