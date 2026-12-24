import { ApiError } from "./types";

interface ErrorStrings {
  genericError: string;
  errForbidden: string;
  errNotFound: string;
  errTooMany: string;
  errNetwork: string;
}

/** Turns any thrown error into a message in the current UI language. */
export function describeApiError(err: unknown, t: ErrorStrings): string {
  if (err instanceof ApiError) {
    if (err.statusCode === 403) return t.errForbidden;
    if (err.statusCode === 404) return t.errNotFound;
    if (err.statusCode === 429) return t.errTooMany;
  }
  if (err instanceof TypeError) return t.errNetwork; // fetch failed (offline)
  return t.genericError;
}
