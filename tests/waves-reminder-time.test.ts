import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

// Each activity can carry its own reminder time. Without one, the suggestion for that kind of activity applies.
const app = readFileSync(join(__dirname, "../artifacts/tides/astrowaves/web/app.html"), "utf8");
const host = readFileSync(join(__dirname, "../artifacts/tides/astrowaves/native/host.js"), "utf8");
function section(from: string, to: string) {
  const i = app.indexOf(from), j = app.indexOf(to, i);
  if (i < 0 || j < 0) throw Error("Missing " + from);
  return app.slice(i, j);
}
const code = section("function leadText(m) { return m >= 60 ? (m / 60) + ' hour'", "function angleWord(");
function load(value = "") {
  const ctx = vm.createContext({
    P: { GOALS: { move: { lead: 45 }, meditate: { lead: 10 } } },
    document: { getElementById: (id: string) => (id === "g-lead" ? { value } : null) },
  });
  vm.runInContext(code + ";this.api={leadOf,leadSelect,readLead};", ctx);
  return (ctx as unknown as { api: { leadOf: Function; leadSelect: Function; readLead: Function } }).api;
}

describe("reminder time per activity", () => {
  it("uses the person's choice before the activity's suggestion", () => {
    const { leadOf } = load();
    expect(leadOf({ want: "move", lead: 15 }, { lead: 45 })).toBe(15);
    expect(leadOf({ want: "move" }, { lead: 45 })).toBe(45);
    expect(leadOf({ want: "move" }, undefined)).toBe(45);
    expect(leadOf({ want: "unknown" }, undefined)).toBe(10);
  });

  it("offers the suggestion and the fixed choices, with the saved one selected", () => {
    const { leadSelect } = load();
    const fresh = leadSelect({ want: "move" });
    expect(fresh).toContain('<option value="" selected>Suggested, 45 minutes before</option>');
    expect(fresh).toContain('<option value="5">5 minutes before</option>');
    expect(fresh).toContain('<option value="60">1 hour before</option>');
    expect(leadSelect({ want: "move", lead: 20 })).toContain('<option value="20" selected>20 minutes before</option>');
  });

  it("reads the suggestion as no choice of its own", () => {
    expect(load("").readLead()).toBeNull();
    expect(load("20").readLead()).toBe(20);
  });

  it("is saved with the activity and used by every way a reminder is set", () => {
    expect(app).toContain("lead: readLead() }");
    expect(app).toContain("Remind me ' + leadText(leadOf(mine, gl)) + ' before");
    expect(app.match(/leadOf\(/g)!.length).toBeGreaterThanOrEqual(7);
    expect(app).not.toMatch(/mine\.lead \|\| /);
    // The phone schedules from the activity it was given, so a saved choice reaches iPhone reminders too.
    expect(host).toContain("var lead = mine.lead || pg.lead || 10");
  });
});
