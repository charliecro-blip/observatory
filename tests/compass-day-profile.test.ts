import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerAccount } from "../artifacts/tides/src/lib/accountSync";
import { loadSessionToken } from "../artifacts/tides/src/lib/session";
import { clearProfile, loadProfile, saveProfile, storedTesterId } from "../artifacts/tides/src/lib/tester-profile";

describe("The active day on a shared browser", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("waits for the newly minted session before exposing an account to the calendar", async () => {
    let reply!: (response: Response) => void;
    const pending = new Promise<Response>(resolve => { reply = resolve; });
    const sync = vi.fn(() => pending);
    vi.stubGlobal("fetch", sync);
    const created = registerAccount("  Taylor ");
    expect(sync).toHaveBeenCalledOnce();
    expect(loadProfile()).toBeNull();
    expect(loadSessionToken()).toBeNull();
    reply(Response.json({ recoveryCode: "test-key", sessionToken: "test-session" }, { status: 201 }));
    const account = await created;
    expect(sync).toHaveBeenCalledWith("/api/account/sync", expect.objectContaining({
      method: "POST", headers: expect.objectContaining({ "x-tester-id": account.testerId }),
    }));
    expect(loadProfile()).toMatchObject({ ...account, displayName: "Taylor", recoveryCode: "test-key" });
    expect(loadSessionToken()).toBe("test-session");
  });

  it("keeps a failed signup out of Today and respects an intervening restore", async () => {
    for (const response of [Response.json({ ok: true }), new Response("", { status: 503 })]) {
      vi.stubGlobal("fetch", async () => response);
      await expect(registerAccount("Taylor")).rejects.toThrow();
      expect(loadProfile()).toBeNull();
    }
    vi.stubGlobal("fetch", async () => Response.json({ recoveryCode: "fake", sessionToken: "stale" }, { status: 201 }));
    const created = registerAccount("Taylor");
    saveProfile({ testerId: "restored", displayName: "Existing" });
    await expect(created).rejects.toThrow("account-changed");
    expect(loadProfile()?.displayName).toBe("Existing");
    expect(loadSessionToken()).toBeNull();
  });

  it("checks which account is active without changing any stored values", () => {
    expect(storedTesterId()).toBeNull();
    saveProfile({ testerId: "first", displayName: "One" });
    const before = [...store];
    expect(storedTesterId()).toBe("first");
    expect([...store]).toEqual(before);
    clearProfile();
    expect(storedTesterId()).toBeNull();
  });

  it("preserves the current account's settings but never carries them into a different day owner", () => {
    const first = { testerId: "first", displayName: "One", lat: 30, lon: -97, locationLabel: "Austin", recoveryCode: "test-only" };
    saveProfile(first);
    saveProfile({ testerId: first.testerId, displayName: "Renamed" });
    expect(loadProfile()).toMatchObject({ ...first, displayName: "Renamed" });
    saveProfile({ testerId: "second", displayName: "Two" });
    expect(storedTesterId()).toBe("second");
    const profile = loadProfile();
    expect(profile?.locationLabel).toBeUndefined();
    expect(profile?.lat).toBeUndefined();
    expect(profile?.lon).toBeUndefined();
    expect(profile?.recoveryCode).toBeUndefined();
  });
});
