import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("getLearnerKey", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());
  const load = async () => (await import("../app/today/learner-targets")).getLearnerKey;

  it("creates a key once and reuses it on later visits", async () => {
    const items = new Map<string, string>();
    const localStorage = {
      getItem: (name: string) => items.get(name) ?? null,
      setItem: (name: string, value: string) => void items.set(name, value),
    };
    vi.stubGlobal("window", { localStorage });

    const key = (await load())();
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    vi.resetModules();
    expect((await load())()).toBe(key);
  });

  it("keeps one key for the visit when storage is blocked", async () => {
    vi.stubGlobal("window", {
      get localStorage() {
        throw new DOMException("Blocked", "SecurityError");
      },
    });
    const getLearnerKey = await load();
    expect(getLearnerKey()).toMatch(/^[0-9a-f]{64}$/);
    expect(getLearnerKey()).toBe(getLearnerKey());
  });
});
