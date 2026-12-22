import { describe, expect, it } from 'vitest';
import { authErrorText } from './authError';

describe('authErrorText', () => {
  it('explains wrong credentials, with a custom text where only the password was typed', () => {
    expect(authErrorText({ code: 'auth/invalid-credential' })).toBe('Wrong email or password.');
    expect(authErrorText({ code: 'auth/wrong-password' }, 'Wrong current password.')).toBe('Wrong current password.');
  });
  it('explains a mistyped address and too many attempts', () => {
    expect(authErrorText({ code: 'auth/invalid-email' })).toMatch(/typos/);
    expect(authErrorText({ code: 'auth/too-many-requests' })).toMatch(/Wait/);
  });
  it('falls back for anything unknown', () => {
    expect(authErrorText(new Error('boom'))).toBe('Something went wrong. Try again.');
    expect(authErrorText(null)).toBe('Something went wrong. Try again.');
  });
});
