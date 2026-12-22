import { describe, it, expect } from "vitest";
import { STAT_EVENTS, cleanBatch, cleanStatProps, isInstallId } from "../artifacts/api-server/src/lib/wavesStats.js";

describe("Astrowaves opt-in stats: what may come in", () => {
  it("accepts only the app's own random install ids", () => {
    expect(isInstallId("aw_k3j9x0q2m1")).toBe(true);
    expect(isInstallId("charliecro@gmail.com")).toBe(false);
    expect(isInstallId("obs_you_123")).toBe(false);
  });
  it("keeps short tokens and drops sentences, unknown keys and personal fields", () => {
    expect(cleanStatProps({ want: "move", how: "caught", label: "Getting to the gym", note: "felt great", lat: 30.2, view: "today" }))
      .toEqual({ want: "move", how: "caught", view: "today" });
    expect(cleanStatProps({ want: "lunch with Dana" })).toEqual({});
  });
  it("rejects single-word personal data and accepts only names from the activity catalog", () => {
    expect(cleanStatProps({ want: "Morgan", view: "Paris", build: "20010311", how: ["no"], tier: {} })).toEqual({});
    expect(cleanStatProps({ want: "write", surface: "phone", how: "manual" })).toEqual({ want: "write", surface: "phone", how: "manual" });
  });
  it("does not turn a late opt-in into a new setup", () => {
    expect(cleanBatch([{ e: "setup", p: { step: "done" }, t: Date.now() - 10 * 864e5 }, { e: "open" }])
      .map(x => x.event)).toEqual(["open"]);
  });
  it("drops unknown events, caps a batch at 50 and clamps timestamps", () => {
    const now = Date.now();
    const out = cleanBatch([{ e: "open" }, { e: "journal", p: { text: "x" } }, { e: "log", p: { how: "skip" }, t: now - 30 * 864e5 }].concat(Array(60).fill({ e: "tab", p: { view: "now" } })));
    expect(out.length).toBe(50);
    expect(out.find(x => (x.event as string) === "journal")).toBeUndefined();
    expect(Math.abs(+out[1]!.at - now)).toBeLessThan(5000);
    expect(STAT_EVENTS).toContain("remind");
  });
});
