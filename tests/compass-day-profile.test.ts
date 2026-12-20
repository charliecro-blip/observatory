import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
