interface LogErrorInput {
  route: string;
  method: string;
  errorName: string;
  code?: string;
  target?: string[];
  requestId?: string;
  stack?: string;
}

/**
 * Single logging primitive used across the API layer.
 * Writes one line of JSON to stdout. Never logs request bodies, passwords,
 * tokens, emails or phone numbers. For Prisma errors only name/code/meta.target
 * and the stack are recorded — never `message`.
 */
export function logError(input: LogErrorInput): void {
  const entry = {
    level: 'error',
    timestamp: new Date().toISOString(),
    ...input,
  };
  process.stdout.write(JSON.stringify(entry) + '\n');
}
