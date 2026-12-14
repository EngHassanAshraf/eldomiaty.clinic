import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { Role } from '@prisma/client';
import { assertStrongJwtSecret } from '../secret';
import { signAccessToken, verifyAccessToken } from '../jwt';

const originalEnv = process.env.JWT_SECRET;

function setSecret(value: string | undefined): void {
  if (value === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = value;
  }
}

beforeEach(() => {
  setSecret(originalEnv);
});

afterEach(() => {
  setSecret(originalEnv);
});

describe('assertStrongJwtSecret', () => {
  it('throws when JWT_SECRET is missing', () => {
    setSecret(undefined);
    expect(() => assertStrongJwtSecret()).toThrow(/JWT_SECRET is missing/);
  });

  it('throws when JWT_SECRET is empty', () => {
    setSecret('');
    expect(() => assertStrongJwtSecret()).toThrow(/JWT_SECRET is missing/);
  });

  it('throws when JWT_SECRET is too short', () => {
    setSecret('short');
    expect(() => assertStrongJwtSecret()).toThrow(/too short/);
  });

  it('throws when JWT_SECRET is the env-example placeholder', () => {
    setSecret('JWT_SECRET');
    expect(() => assertStrongJwtSecret()).toThrow(/known placeholder/);
  });

  it('throws when JWT_SECRET is the local dev placeholder', () => {
    setSecret('string_of_length_32_characters');
    expect(() => assertStrongJwtSecret()).toThrow(/known placeholder/);
  });

  it('does not throw for a valid 32-character secret', () => {
    setSecret('a'.repeat(32));
    expect(() => assertStrongJwtSecret()).not.toThrow();
  });

  it('does not throw for a valid 48-character secret', () => {
    setSecret('a'.repeat(48));
    expect(() => assertStrongJwtSecret()).not.toThrow();
  });
});

// Importing jwt.ts must stay safe at build time, but using it must not.
describe('token operations with a weak secret', () => {
  const user = { id: 'u1', name: 'Patient', email: 'p@example.com', role: Role.USER, isPaid: false };

  it('rejects signing when JWT_SECRET is a known placeholder', async () => {
    setSecret('JWT_SECRET');
    await expect(signAccessToken(user)).rejects.toThrow(/known placeholder/);
  });

  it('rejects verifying when JWT_SECRET is a known placeholder', async () => {
    setSecret('JWT_SECRET');
    await expect(verifyAccessToken('a.b.c')).rejects.toThrow(/known placeholder/);
  });
});
