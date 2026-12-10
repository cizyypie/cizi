export type FailureKind = "busy" | "rate-limit" | "other";

/** Sorts a Gemini error into: temporary overload (retry), quota hit (switch model), or anything else (stop). */
export function classify(err: unknown): FailureKind {
  const msg = err instanceof Error ? err.message : String(err);
  if (/\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg)) return "rate-limit";
  if (/\b50[03]\b|UNAVAILABLE|INTERNAL|overloaded|high demand/i.test(msg)) return "busy";
  return "other";
}

export class AllModelsFailed extends Error {
  constructor(
    public kind: FailureKind,
    public last: unknown,
  ) {
    super(last instanceof Error ? last.message : String(last));
  }
}

/**
 * Tries the models in rounds: each round asks every model once, in order, then waits before the next round.
 * Busy models stay in the rotation; a rate-limited model is dropped (free-tier quotas are per model).
 * Any other error stops immediately.
 */
export async function withModelFallback<T>(
  models: string[],
  call: (model: string) => Promise<T>,
  opts: { delaysMs?: number[]; sleep?: (ms: number) => Promise<void> } = {},
): Promise<T> {
  const delays = opts.delaysMs ?? [2000, 5000, 9000];
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  let active = [...models];
  let lastErr: unknown;
  let lastKind: FailureKind = "other";
  for (let round = 0; round <= delays.length; round++) {
    for (const model of [...active]) {
      try {
        return await call(model);
      } catch (err) {
        lastErr = err;
        lastKind = classify(err);
        if (lastKind === "other") throw new AllModelsFailed("other", err);
        if (lastKind === "rate-limit") active = active.filter((m) => m !== model);
      }
    }
    if (!active.length || round === delays.length) break;
    await sleep(delays[round]);
  }
  throw new AllModelsFailed(lastKind, lastErr);
}
