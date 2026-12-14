import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SIGNED_URL_TTL_DEFAULT_SECONDS,
  SIGNED_URL_TTL_FULL_ACCESS_SECONDS,
  SIGNED_URL_TTL_MAX_SECONDS,
  SIGNED_URL_TTL_PAYMENT_PROOF_SECONDS,
  SIGNED_URL_TTL_PREVIEW_SECONDS,
  clampSignedUrlTtl,
} from '../signed-url-ttl';

const SRC_ROOT = join(process.cwd(), 'src');

function collectFiles(dir: string, extension: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collectFiles(full, extension));
    } else if (entry.endsWith(extension)) {
      out.push(full);
    }
  }
  return out;
}

describe('signed URL TTL policy', () => {
  it('uses one value for every medical object', () => {
    expect(SIGNED_URL_TTL_FULL_ACCESS_SECONDS).toBe(SIGNED_URL_TTL_PREVIEW_SECONDS);
    expect(SIGNED_URL_TTL_PAYMENT_PROOF_SECONDS).toBe(SIGNED_URL_TTL_FULL_ACCESS_SECONDS);
  });

  it('uses the shortest value as the default, so a forgotten argument fails closed', () => {
    expect(SIGNED_URL_TTL_DEFAULT_SECONDS).toBe(SIGNED_URL_TTL_MAX_SECONDS);
    expect(SIGNED_URL_TTL_DEFAULT_SECONDS).toBeLessThanOrEqual(
      SIGNED_URL_TTL_FULL_ACCESS_SECONDS
    );
  });

  it('never exceeds five minutes', () => {
    expect(SIGNED_URL_TTL_MAX_SECONDS).toBeLessThanOrEqual(5 * 60);
  });
});

describe('clampSignedUrlTtl', () => {
  it('clamps a too-large value to the maximum', () => {
    expect(clampSignedUrlTtl(60 * 60 * 24)).toBe(SIGNED_URL_TTL_MAX_SECONDS);
    expect(clampSignedUrlTtl(3600)).toBe(SIGNED_URL_TTL_MAX_SECONDS);
  });

  it('falls back to the default for a non-positive value', () => {
    expect(clampSignedUrlTtl(0)).toBe(SIGNED_URL_TTL_DEFAULT_SECONDS);
    expect(clampSignedUrlTtl(-1)).toBe(SIGNED_URL_TTL_DEFAULT_SECONDS);
  });

  it('falls back to the default for a non-finite value', () => {
    expect(clampSignedUrlTtl(Number.NaN)).toBe(SIGNED_URL_TTL_DEFAULT_SECONDS);
    expect(clampSignedUrlTtl(Number.POSITIVE_INFINITY)).toBe(SIGNED_URL_TTL_DEFAULT_SECONDS);
  });

  it('keeps a value inside the range', () => {
    expect(clampSignedUrlTtl(120)).toBe(120);
  });

  it('truncates a fractional value', () => {
    expect(clampSignedUrlTtl(120.9)).toBe(120);
  });
});

describe('signed URL call sites', () => {
  const files = collectFiles(SRC_ROOT, '.ts').concat(collectFiles(SRC_ROOT, '.tsx'));

  it('no call site passes a raw TTL literal', () => {
    const offenders: string[] = [];

    for (const file of files) {
      if (file.includes('__tests__')) continue;
      if (file.endsWith('signed-url-ttl.ts')) continue;

      const source = readFileSync(file, 'utf8');

      // `createSignedUrl(path, 3600)` — a raw number as the TTL.
      const pattern = /create(SignedUrl|PaymentProofSignedUrl)\s*\([^)]*?,\s*(\d+)\s*\)/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(source)) !== null) {
        offenders.push(
          `${file.replace(process.cwd() + '\\', '')}: raw TTL literal ${match[2]} in ${match[0]}`
        );
      }
    }

    expect(offenders).toEqual([]);
  });

  it('every signed URL call site takes its TTL from the constants module', () => {
    const offenders: string[] = [];

    for (const file of files) {
      if (file.includes('__tests__')) continue;
      if (file.endsWith('signed-url-ttl.ts')) continue;

      const source = readFileSync(file, 'utf8');
      const pattern = /create(SignedUrl|PaymentProofSignedUrl)\s*\(/g;
      while (pattern.exec(source) !== null) {
        // The storage layer's own signature and the default parameter are
        // exempt; the *callers* must name a constant.
        if (file.includes('storage\\files.ts') || file.includes('storage\\payment-proofs.ts')) {
          continue;
        }
        if (!/SIGNED_URL_TTL_/.test(source)) {
          offenders.push(`${file.replace(process.cwd() + '\\', '')}: no TTL constant used`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
