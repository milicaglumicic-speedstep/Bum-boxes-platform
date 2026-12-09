import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../services/auth-service/src/services/password.service.js';

describe('auth-service scrypt password service (unit)', () => {
  it('hashes and verifies matching passwords', () => {
    const hash = hashPassword('ChangeMe123!');
    expect(hash).toContain(':');
    expect(verifyPassword('ChangeMe123!', hash)).toBe(true);
    expect(verifyPassword('WrongPassword!', hash)).toBe(false);
  });

  it('produces unique salted hashes for identical passwords', () => {
    const hash1 = hashPassword('SameSecret!');
    const hash2 = hashPassword('SameSecret!');
    expect(hash1).not.toBe(hash2);
    expect(verifyPassword('SameSecret!', hash1)).toBe(true);
    expect(verifyPassword('SameSecret!', hash2)).toBe(true);
  });

  it('safely returns false on malformed stored hashes without throwing', () => {
    expect(verifyPassword('any', 'no-colon-separator')).toBe(false);
    expect(verifyPassword('any', ':missingSalt')).toBe(false);
    expect(verifyPassword('any', 'missingKey:')).toBe(false);
    expect(verifyPassword('any', '00112233:abcd')).toBe(false);
  });
});
