/** Turns a Firebase Auth error into a message for the family. */
export function authErrorText(e: unknown, wrongCredentials = 'Wrong email or password.'): string {
  const code = (e as { code?: string } | null)?.code ?? '';
  const has = (...parts: string[]) => parts.some((p) => code.includes(p));
  if (has('invalid-credential', 'wrong-password', 'user-not-found')) return wrongCredentials;
  if (has('invalid-email')) return 'This email address looks wrong. Check it for typos.';
  if (has('email-already-in-use')) return 'This family account already exists. Sign in instead.';
  if (has('weak-password', 'password-does-not-meet-requirements')) return 'Use at least 6 characters for the password.';
  if (has('too-many-requests')) return 'Too many attempts. Wait a few minutes and try again.';
  if (has('network')) return 'No internet connection.';
  return 'Something went wrong. Try again.';
}
