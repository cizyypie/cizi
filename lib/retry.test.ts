import { describe, expect, it } from "vitest";
import { AllModelsFailed, classify, withModelFallback } from "./retry";

const busy = new Error('{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}');
const limited = new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}');
const noSleep = async () => {};

function script(outcomes: Record<string, (Error | string)[]>) {
  const calls: string[] = [];
  const call = async (model: string) => {
    calls.push(model);
    const next = outcomes[model].shift();
    if (next instanceof Error) throw next;
    return next!;
  };
  return { calls, call };
}

describe("classify", () => {
  it("sorts Gemini errors", () => {
    expect(classify(busy)).toBe("busy");
    expect(classify(limited)).toBe("rate-limit");
    expect(classify(new Error("API key not valid"))).toBe("other");
  });
});

describe("withModelFallback", () => {
  it("tries the lighter model straight away when the main one is busy", async () => {
    const s = script({ main: [busy], lite: ["lite ok"] });
    expect(await withModelFallback(["main", "lite"], s.call, { sleep: noSleep })).toBe("lite ok");
    expect(s.calls).toEqual(["main", "lite"]);
  });

  it("waits and starts a new round when both are busy", async () => {
    const waits: number[] = [];
    const s = script({ main: [busy, "ok"], lite: [busy] });
    const out = await withModelFallback(["main", "lite"], s.call, { sleep: async (ms) => void waits.push(ms) });
    expect(out).toBe("ok");
    expect(s.calls).toEqual(["main", "lite", "main"]);
    expect(waits).toEqual([2000]);
  });

  it("drops a rate-limited model from later rounds", async () => {
    const s = script({ main: [limited], lite: [busy, busy, "lite ok"] });
    expect(await withModelFallback(["main", "lite"], s.call, { sleep: noSleep })).toBe("lite ok");
    expect(s.calls).toEqual(["main", "lite", "lite", "lite"]);
  });

  it("stops at once on other errors", async () => {
    const s = script({ main: [new Error("API key not valid")], lite: ["never"] });
    await expect(withModelFallback(["main", "lite"], s.call, { sleep: noSleep })).rejects.toMatchObject({ kind: "other" });
    expect(s.calls).toEqual(["main"]);
  });

  it("reports busy after every round fails", async () => {
    const waits: number[] = [];
    const s = script({ main: Array(4).fill(busy), lite: Array(4).fill(busy) });
    const err = await withModelFallback(["main", "lite"], s.call, { sleep: async (ms) => void waits.push(ms) }).catch((e) => e);
    expect(err).toBeInstanceOf(AllModelsFailed);
    expect(err.kind).toBe("busy");
    expect(s.calls).toHaveLength(8);
    expect(waits).toEqual([2000, 5000, 9000]);
  });

  it("reports rate-limit when every model is out of quota", async () => {
    const s = script({ main: [limited], lite: [limited] });
    await expect(withModelFallback(["main", "lite"], s.call, { sleep: noSleep })).rejects.toMatchObject({ kind: "rate-limit" });
  });
});
