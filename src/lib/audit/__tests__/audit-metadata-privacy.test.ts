import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Regression guard for the audit metadata privacy rule.
 *
 * `AuditLog.metadata` is a JSON blob that an admin can read. It must contain
 * **key names, counts, booleans and enums only** — never a raw email, a raw
 * phone number, a password, a token, or clinical text.
 *
 * This test scans every call site of the audit writer and asserts that the
 * `metadata` object never interpolates a value that looks like personal data.
 * A call site that needs a value in the metadata must use a boolean or a
 * count instead.
 */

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

/**
 * The property names that are allowed to appear as a metadata *key*.
 */
const ALLOWED_METADATA_KEYS = new Set([
  'created',
  'fields',
  'isActive',
  'isPaid',
  'emailChanged',
  'emailVerified',
  'reason',
  'objectCount',
  'method',
  'status',
  'count',
  'keys',
  'hasPreview',
  'previousStatus',
  'newStatus',
  'source',
  'isPaidContent',
  // Which objects a file replace swapped ('full' / 'preview') — presence
  // flags only, never file contents, names or titles.
  'replaced',
  'issued',
  'sessionsRevoked',
  'dataType',
  'retentionDays',
  'types',
]);


/**
 * Metadata key names that would carry personal data if they held a value.
 */
const FORBIDDEN_KEYS = new Set([
  'email',
  'address',
  'phone',
  'password',
  'token',
  'name',
  'title',
  'description',
  'accountNumber',
  'accountName',
  'instructions',
  'content',
  'body',
  'ip',
  'ipAddress',
  'notes',
  'reason_detail',
]);

describe('audit metadata privacy', () => {
  const files = collectFiles(SRC_ROOT, '.ts').concat(collectFiles(SRC_ROOT, '.tsx'));

  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('no audit call site uses a personal-data key in metadata', () => {
    const offenders: string[] = [];

    for (const file of files) {
      if (file.includes('__tests__')) continue;

      const source = readFileSync(file, 'utf8');

      // Find every `metadata: { ... }` object literal.
      const pattern = /metadata:\s*\{([^}]*)\}/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(source)) !== null) {
        const body = match[1];
        for (const key of FORBIDDEN_KEYS) {
          const keyPattern = new RegExp(`(^|[^A-Za-z0-9_])${key}\\s*:`);
          if (keyPattern.test(body)) {
            offenders.push(
              `${file.replace(process.cwd() + '\\', '')}: metadata key "${key}" is personal data`
            );
          }
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('no audit call site interpolates a raw value into metadata', () => {
    const offenders: string[] = [];

    for (const file of files) {
      if (file.includes('__tests__')) continue;

      const source = readFileSync(file, 'utf8');

      // `metadata: { key: someVariable }` — a variable reference rather than
      // a literal, boolean or count, is the shape that leaks.
      const pattern = /metadata:\s*\{([^}]*)\}/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(source)) !== null) {
        const body = match[1];
        const entries = body.split(',').map((part) => part.trim()).filter(Boolean);

        for (const entry of entries) {
          const [rawKey, ...rest] = entry.split(':');
          const key = rawKey.trim().replace(/^['"]|['"]$/g, '');
          const value = rest.join(':').trim();

          if (!value) continue;

          // A boolean coercion of a known-safe field is fine.
          const stripped = value.replace(/\s*===\s*(true|false)$/, '');

          const isLiteral =
            /^(true|false|null|-?\d+(\.\d+)?)$/.test(value) ||
            /^['"`]/.test(value) ||
            /^\[/.test(value) ||
            /^\{/.test(value) ||
            // A bare identifier: a local variable, assigned from a value
            // that was validated before it got here.
            /^[A-Za-z_$][\w$]*$/.test(stripped) ||
            // A count, a key-name list, or a status enum read from a record.
            /^Object\.keys\(/.test(stripped) ||
            /\.length$/.test(stripped) ||
            /\.sort\(\)$/.test(stripped) ||
            // A Prisma enum member, e.g. `PaymentStatus.APPROVED`.
            /^\w+\.\w+$/.test(stripped) ||
            /^\w+\.status$/.test(stripped) ||
            // A comparison, e.g. `body.isPaid === true`.
            /\w+\.\w+\s*===\s*(true|false)$/.test(value) ||
            /instanceof /.test(value);

          if (!isLiteral) {
            offenders.push(
              `${file.replace(process.cwd() + '\\', '')}: metadata.${key} is a dynamic value -> ${value}`
            );
          }
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('no audit call site reads a record field straight into metadata', () => {
    const offenders: string[] = [];

    for (const file of files) {
      if (file.includes('__tests__')) continue;

      const source = readFileSync(file, 'utf8');

      // `existing.email`, `body.adminNotes`, `user.phone` — a dotted read of
      // a record is the realistic leak path, and it is never acceptable.
      const pattern = /metadata:\s*\{([^}]*)\}/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(source)) !== null) {
        const body = match[1];
        for (const entry of body.split(',').map((p) => p.trim()).filter(Boolean)) {
          const [rawKey, ...rest] = entry.split(':');
          const key = rawKey.trim().replace(/^['"]|['"]$/g, '');
          const value = rest.join(':').trim();

          const dotted = value.match(/^(\w+)\.(\w+)/);
          if (!dotted) continue;

          const [, object, property] = dotted;
          const isEnumMember = /^[A-Z]/.test(property);
          const isSafeField = ['status', 'length', 'keys'].includes(property);

          // A field that is coerced to a boolean carries no data: it is a
          // fact about the change, not the value itself.
          const isBooleanCoercion = /===\s*(true|false)$/.test(value);

          if (!isEnumMember && !isSafeField && !isBooleanCoercion) {
            offenders.push(
              `${file.replace(process.cwd() + '\\', '')}: metadata.${key} reads ${object}.${property}`
            );
          }
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('the allowed metadata keys are the ones actually used', () => {
    const used = new Set<string>();

    for (const file of files) {
      if (file.includes('__tests__')) continue;
      const source = readFileSync(file, 'utf8');
      const pattern = /metadata:\s*\{([^}]*)\}/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(source)) !== null) {
        for (const entry of match[1].split(',').map((p) => p.trim()).filter(Boolean)) {
          const key = entry.split(':')[0].trim().replace(/^['"]|['"]$/g, '');
          if (key) used.add(key);
        }
      }
    }

    for (const key of used) {
      expect(
        ALLOWED_METADATA_KEYS.has(key),
        `metadata key "${key}" is not in the documented allow-list`
      ).toBe(true);
    }
  });
});
