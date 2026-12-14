import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Regression guard for the A3b defect class.
 *
 * `handleRouteError(e, fallbackMsg, status)` returns `fallbackMsg` verbatim to
 * the client for any non-HttpError. If a call site passes a *dynamic* value
 * (typically `e.message`) as the fallback, internal provider/Prisma text is
 * disclosed to the browser.
 *
 * This test reads the route sources and asserts every call site's second
 * argument is a string literal, so the class cannot regress.
 */

const API_ROOT = join(process.cwd(), 'src', 'app', 'api');

function collectRouteFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collectRouteFiles(full));
    } else if (entry === 'route.ts') {
      out.push(full);
    }
  }
  return out;
}

/**
 * Matches `handleRouteError(<error>, <fallback>[, <status>])` and captures the
 * fallback argument. The error argument is skipped by scanning past the first
 * top-level comma.
 */
const CALL_PATTERN = /handleRouteError\s*\(([^()]*)\)/g;

function splitTopLevelArgs(args: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let current = '';

  for (let i = 0; i < args.length; i += 1) {
    const ch = args[i];

    if (quote) {
      current += ch;
      if (ch === quote && args[i - 1] !== '\\') quote = null;
      continue;
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      current += ch;
      continue;
    }

    if (ch === '(' || ch === '[' || ch === '{') depth += 1;
    if (ch === ')' || ch === ']' || ch === '}') depth -= 1;

    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }

    current += ch;
  }

  if (current.trim().length > 0) parts.push(current.trim());
  return parts;
}

describe('handleRouteError call sites', () => {
  const files = collectRouteFiles(API_ROOT);

  it('finds the route files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('every call site passes a string literal as the fallback message', () => {
    const offenders: string[] = [];

    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      CALL_PATTERN.lastIndex = 0;

      let match: RegExpExecArray | null;
      while ((match = CALL_PATTERN.exec(source)) !== null) {
        const args = splitTopLevelArgs(match[1]);
        if (args.length < 2) {
          offenders.push(`${file}: handleRouteError called with ${args.length} argument(s)`);
          continue;
        }

        const fallback = args[1];
        const isStringLiteral =
          (fallback.startsWith("'") && fallback.endsWith("'")) ||
          (fallback.startsWith('"') && fallback.endsWith('"'));

        if (!isStringLiteral) {
          offenders.push(`${file}: fallback is not a string literal -> ${fallback}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
