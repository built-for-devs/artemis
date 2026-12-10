// Trying again when the API or the process failed, never when the model answered. A retry that could
// replace an answer would let a failing skill roll again, so each use says exactly what it retries.

/** Tries after the first, for a case's run and, separately, for its grading. */
export const MAX_RETRIES = 2;
const WAITS_MS = [5_000, 20_000];

/** The wait before retry number `retry` (from 1). */
export const pause = (retry: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, WAITS_MS[Math.min(retry, WAITS_MS.length) - 1]));

/** One retry, for the printed line. `why` is one of a fixed set of phrases: it never holds what the CLI or the model said. */
export interface Retry {
  skill: string;
  id: number;
  what: "run" | "grading";
  /** From 1 to MAX_RETRIES. */
  retry: number;
  why: string;
}

/** "retrying the run of brief eval 3 (1 of 2): the process ended without a result". */
export function retryLine(r: Retry, name = `${r.skill} eval ${r.id}`): string {
  return `retrying the ${r.what} of ${name} (${r.retry} of ${MAX_RETRIES}): ${r.why}`;
}
