// One limit on how much work runs at once, shared by everything that takes a slot from it.

export interface Limiter {
  /** Runs `fn` once a slot is free, in the order asked. After stop(), work that has not started is refused. */
  run<T>(fn: () => Promise<T>): Promise<T>;
  /** Starts nothing new: everything still waiting, and anything asked later, fails with `reason`. */
  stop(reason: Error): void;
  /** Throws the reason once stopped. Work that holds a slot calls it before it starts anything again. */
  check(): void;
}

export function limiter(max: number): Limiter {
  if (!Number.isInteger(max) || max < 1) throw new Error("a limiter needs a whole number of slots, 1 or more");
  let active = 0;
  let stopped: Error | undefined;
  const waiting: (() => void)[] = [];
  return {
    async run(fn) {
      if (active < max) active += 1;
      else await new Promise<void>((resolve) => waiting.push(resolve)); // The slot is handed over, so `active` stays.
      try {
        if (stopped) throw stopped;
        return await fn();
      } finally {
        const next = waiting.shift();
        if (next) next();
        else active -= 1;
      }
    },
    stop(reason) {
      stopped ??= reason;
    },
    check() {
      if (stopped) throw stopped;
    },
  };
}

/**
 * Like Promise.all, but waits for all of it to end before it fails, so nothing is still running
 * when the caller hears of it. Throws the first error (in the order given) that `first` picks,
 * else the first error.
 */
export async function allDone<T>(work: readonly Promise<T>[], first: (err: unknown) => boolean = () => false): Promise<T[]> {
  const settled = await Promise.allSettled(work);
  const errors = settled.flatMap((s) => (s.status === "rejected" ? [s.reason as unknown] : []));
  if (errors.length) throw errors.find(first) ?? errors[0];
  return settled.map((s) => (s as PromiseFulfilledResult<T>).value);
}
