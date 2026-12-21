import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetSavedAccount, recoverAccount, registerAccount, savedAccounts, switchToSavedAccount } from "../artifacts/tides/src/lib/accountSync";
import { installSessionInterceptor, loadSessionToken } from "../artifacts/tides/src/lib/session";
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

  const saved = {
    testerId: "older", sessionToken: "another-session",
    profile: { displayName: "Taylor", recoveryCode: "TIDE-ABCD-2345" },
  };
  function openOtherAccount() {
    saveProfile({ testerId: "new", displayName: "Taylor", recoveryCode: "TIDE-BCDE-6789", lat: 41, lon: -88 });
    store.set("obs_session_token", "current-session");
    store.set("compass-tester-id", "new");
    store.set("tides-preferences", "current-preferences");
    store.set("astrowaves-web", "browser-activity");
    store.set("compass-show-waves:new", "true");
  }

  it("uses only the key in the POST and keeps browser activities private by default", async () => {
    openOtherAccount();
    const request = vi.fn(async () => Response.json(saved));
    vi.stubGlobal("fetch", request);
    expect(await recoverAccount(" tide abcd-2345 ")).toMatchObject({ ok: true });
    expect(request).toHaveBeenCalledWith("/api/account/recover", expect.objectContaining({
      method: "POST", cache: "no-store", body: JSON.stringify({ code: saved.profile.recoveryCode }),
    }));
    expect(loadProfile()).toMatchObject({ ...saved.profile, testerId: saved.testerId });
    expect(loadProfile()?.lat).toBeUndefined();
    expect(loadSessionToken()).toBe(saved.sessionToken);
    expect(store.get("compass-tester-id")).toBe("older");
    expect(store.has("tides-preferences")).toBe(false);
    expect(store.get("astrowaves-web")).toBe("browser-activity");
    expect(store.get("compass-show-waves:new")).toBe("true");
    expect(store.has("compass-show-waves:older")).toBe(false);
    expect(savedAccounts()).toEqual([]);
    expect(JSON.stringify([...store])).not.toContain("current-session");
  });

  it("retains a previous sign-in only on request and checks its own session before switching back", async () => {
    openOtherAccount();
    vi.stubGlobal("fetch", async () => Response.json(saved));
    expect((await recoverAccount("ABCD2345", { rememberCurrent: true })).ok).toBe(true);
    expect(savedAccounts()).toEqual([{ testerId: "new", displayName: "Taylor" }]);
    const backend = vi.fn(async () => Response.json({ sessions: [{ current: true }] }));
    const browser = { fetch: backend, dispatchEvent: vi.fn() };
    vi.stubGlobal("window", browser);
    installSessionInterceptor();
    vi.stubGlobal("fetch", browser.fetch);
    expect((await switchToSavedAccount("new", { rememberCurrent: true })).ok).toBe(true);
    expect(backend).toHaveBeenCalledWith("/api/account/sessions", expect.objectContaining({
      method: "GET", cache: "no-store", headers: { "x-tester-id": "new", "x-session-token": "current-session" },
    }));
    expect(loadSessionToken()).toBe("current-session");
    expect(loadProfile()).toMatchObject({ testerId: "new", lat: 41, recoveryCode: "TIDE-BCDE-6789" });
    expect(store.get("tides-preferences")).toBe("current-preferences");
    expect(savedAccounts()).toEqual([{ testerId: "older", displayName: "Taylor" }]);
    forgetSavedAccount("older");
    expect(savedAccounts()).toEqual([]);
    expect(JSON.stringify([...store])).not.toContain(saved.sessionToken);
    expect((await switchToSavedAccount("older")).ok).toBe(false);
    expect(backend).toHaveBeenCalledOnce();
  });

  it("never opens a removed or revoked sign-in, including when the server answers late", async () => {
    openOtherAccount();
    vi.stubGlobal("fetch", async () => Response.json(saved));
    await recoverAccount("ABCD2345", { rememberCurrent: true });
    const before = new Map(store);
    for (const response of [Response.json({ sessions: [{ current: false }] }), new Response("", { status: 401 }),
      new Response("", { status: 503 })]) {
      vi.stubGlobal("fetch", async () => response);
      expect((await switchToSavedAccount("new")).ok).toBe(false);
      expect(store).toEqual(before);
    }
    vi.stubGlobal("fetch", async () => Response.json({ sessions: [{ current: true }] }));
    const restore = switchToSavedAccount("new");
    forgetSavedAccount("new");
    expect((await restore).ok).toBe(false);
    expect(storedTesterId()).toBe("older");
    expect(loadSessionToken()).toBe(saved.sessionToken);
  });

  it("can opt in for the restored account and get back to the first account's settings", async () => {
    openOtherAccount();
    vi.stubGlobal("fetch", async () => Response.json(saved));
    expect(await recoverAccount("ABCD2345", { showWaves: true })).toMatchObject({ ok: true });
    expect(store.get("compass-show-waves:older")).toBe("true");
    store.set("tides-preferences", "older-preferences");
    vi.stubGlobal("fetch", async () => Response.json({
      testerId: "new", sessionToken: "returning", profile: { displayName: "Taylor", recoveryCode: "TIDE-BCDE-6789" },
    }));
    expect(await recoverAccount("BCDE6789")).toMatchObject({ ok: true });
    expect(store.get("tides-preferences")).toBe("current-preferences");
    expect(loadSessionToken()).toBe("returning");
  });

  it("does not truncate extra characters or change accounts on a missing key or failed response", async () => {
    openOtherAccount();
    const original = new Map(store);
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    for (const code of ["", "TIDE-ABCD-234", "TIDE-ABCD-2345-6", "ABCD-?2345"]) {
      expect((await recoverAccount(code)).ok).toBe(false);
    }
    expect(request).not.toHaveBeenCalled();
    for (const reply of [
      new Response("", { status: 404 }), new Response("", { status: 429 }), new Response("", { status: 500 }),
      Response.json({ ...saved, sessionToken: "" }), Response.json({ ...saved, testerId: "" }),
      Response.json({ ...saved, profile: { ...saved.profile, recoveryCode: "different" } }),
      new Response("<html>"),
    ]) {
      request.mockResolvedValueOnce(reply);
      expect((await recoverAccount("ABCD2345", { showWaves: true })).ok).toBe(false);
      expect(store).toEqual(original);
    }
    request.mockRejectedValueOnce(new Error("unreachable"));
    expect((await recoverAccount("ABCD2345")).ok).toBe(false);
    expect(store).toEqual(original);
  });

  it("discards a response if the tab left or another tab signed in during the request", async () => {
    openOtherAccount();
    vi.stubGlobal("fetch", async () => Response.json(saved));
    const controller = new AbortController();
    const pending = recoverAccount("ABCD2345", { signal: controller.signal });
    controller.abort();
    expect((await pending).ok).toBe(false);
    const second = recoverAccount("ABCD2345");
    store.set("obs_session_token", "new-tab");
    expect((await second).ok).toBe(false);
    expect(storedTesterId()).toBe("new");
    expect(loadSessionToken()).toBe("new-tab");
  });

  it("restores the previous profile on a failed session write, including unsynced local preferences", async () => {
    openOtherAccount();
    const original = new Map(store);
    vi.stubGlobal("fetch", async () => Response.json(saved));
    const set = localStorage.setItem;
    localStorage.setItem = (k, v) => {
      if (k === "obs_session_token") throw new Error("quota");
      set(k, v);
    };
    expect((await recoverAccount("ABCD2345", { showWaves: true })).ok).toBe(false);
    expect(store).toEqual(original);
  });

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
