import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const tides = join(__dirname, "../artifacts/tides");
const app = readFileSync(join(tides, "astrowaves/web/app.html"), "utf8");
const core = readFileSync(join(tides, "static/waves/core.js"), "utf8");
const Sky = vm.runInThisContext("(function() {" + core + "\nreturn Sky;})()");
function take(from: string, to: string) {
  const start = app.indexOf(from), end = app.indexOf(to, start);
  if (start < 0 || end < 0) throw Error("Code section missing: " + from);
  return app.slice(start, end);
}
const read = [
  take("function parts(", "function hhmm("),
  take("function activityStamp(", "function bookedButton("),
  take("function showOf(", "function readOften("),
  take("function bestOf(", "function pickIds("),
  take("function nextActivity(", "function pickCard("),
  take("function periodStart(", "function noActivities("),
  take("function remember(", "// ---------- Now:"),
  take("function weekDays(", "function skyEv("),
  take("function logDone(", "document.addEventListener('click'"),
].join("\n");

const monday = "2026-12-28T13:00:44Z"; // 7:00:44 in Austin
function returnsAt(t = monday, native = false, zone = "America/Chicago") {
  const now = Date.parse(t);
  const goal = { want: "write", label: "My letter", per: "week", show: "best", times: 2 };
  const S = { done: [], goals: [goal] };
  const events: object[] = [];
  const web = vm.createContext({
    S, Sky, KEY: "device", COMPASS_WEB: !native, HOST: native ? { native: true } : null,
    Date: class extends Date {
      constructor(time: string | number = now) { super(time); }
      static now() { return now; }
    },
    tz: () => zone, goalName: () => goal.label, esc: (x: string) => x, word: () => "Think", save() {},
    localStorage: { setItem() {} }, stat: (event: string, data: object) => events.push({ event, data }),
    compassBookings: () => [], bookedButton: () => "Already booked",
  });
  vm.runInContext(read, web);
  function choice(iso: string, clash = false) {
    const at = Date.parse(iso);
    return { id: "write:" + at, goal: { mine: goal, want: "write" }, at, start: at - 600_000, end: at + 600_000, planet: "Mercury", score: 5, clash };
  }
  const yesterday = choice("2026-12-28T01:30:00Z");
  const today = choice("2026-12-28T13:21:00Z");
  const tomorrow = choice("2026-12-29T13:22:00Z");
  const after = choice("2026-12-30T13:23:00Z");
  const pg = { want: "write", mine: goal, windows: [today, tomorrow, after] };
  for (const w of pg.windows) w.goal = pg;
  return { web, events, pg, yesterday, today, tomorrow, after };
}
describe("Going back to the same activity", () => {
  for (const how of ["caught", "other", "skip"]) {
    it("dates yesterday's " + how + " reply without using up today's suggestion", () => {
      const { web, events, pg, yesterday, today } = returnsAt();
      web.remember(yesterday);
      expect(web.reflectCard()).toContain("Sun, Dec 27");
      const seen = web.seenWave(yesterday.id);
      expect(web.logDone("write", how, seen)).toBe(true);
      expect(web.logDone("write", how, seen)).toBe(false);
      expect(web.reflectCard()).toBe("");
      expect(web.doneIn(pg.mine)).toBe(0);
      expect(web.pickFor(pg).w.id).toBe(today.id);
      expect(web.logLine(pg.mine, how, seen)).toContain("Dec 27");
      expect(events).toHaveLength(1);
      if (how !== "caught") {
        expect(web.S.done[0].planet).toBeNull();
        expect(web.S.done[0].at).toBe(new Date(monday).toISOString());
      }
    });
  }
  it("does not ask about a superseded pick while the current Compass visit shows another booking", () => {
    const { web, today } = returnsAt("2026-12-28T19:00:00Z");
    web.remember(today);
    expect(web.reflectCard()).toContain("Suggested time");
    web.compassBookings = () => [{ start: today.at + 4 * 3600_000 }];
    expect(web.reflectCard()).toBe("");
    expect(web.S.done).toEqual([]);
    web.compassBookings = () => [{ start: today.at }];
    expect(web.reflectCard()).toContain("I used this time");
  });
  it("keeps a manual entry separate even at a high-scoring time", () => {
    const { web, events, pg } = returnsAt();
    web.logDone("write", "caught", null);
    expect(web.S.done[0]).toMatchObject({ via: "manual", how: "other", wave: null, planet: null });
    expect(events).toEqual([{ event: "log", data: { want: "write", how: "manual" } }]);
    expect(web.doneIn(pg.mine)).toBe(1);
  });
  for (const native of [true, false]) {
    it("offers an optional next time after a skip on " + (native ? "iPhone" : "the web"), () => {
      const { web, pg, today, tomorrow, after } = returnsAt("2026-12-28T18:00:00Z", native);
      web.logDone("write", "skip", today);
      expect(web.pickFor(pg).status.label).toBe("Skipped today");
      expect(web.doneIn(pg.mine)).toBe(0);
      expect(web.nextActivity(pg)).toContain("See Tuesday at 7:22 am");
      tomorrow.clash = true;
      expect(web.nextActivity(pg)).toContain("See Wednesday");
      web.compassBookings = () => [{ start: tomorrow.at, end: tomorrow.end }];
      expect(web.nextActivity(pg)).toBe("Already booked");
      web.compassBookings = () => [];
      after.clash = true;
      expect(web.nextActivity(pg)).toBe("");
      expect(web.S.done).toHaveLength(1);
      expect(web.S.saved).toBeUndefined();
    });
  }
  it("asks about the specific activity without forcing an answer", () => {
    const { web, yesterday } = returnsAt();
    web.logDone("write", "caught", yesterday);
    web.S.askAnyway = yesterday.id;
    const card = web.reflectCard();
    expect(card).toContain("My letter");
    expect(card).toContain("Leave unanswered");
    expect(card).not.toContain("today");
  });
  it.each([
    ["2026-03-08T19:13:48Z", "America/Chicago", "2026-03-08T06:00:00Z", "2026-03-02T06:00:00Z", "2026-03-01T06:00:00Z"],
    ["2026-11-01T19:13:48Z", "America/Chicago", "2026-11-01T05:00:00Z", "2026-10-26T05:00:00Z", "2026-11-01T05:00:00Z"],
    ["2026-12-27T20:01:56Z", "Asia/Kolkata", "2026-12-27T18:30:00Z", "2026-12-27T18:30:00Z", "2026-11-30T18:30:00Z"],
  ])("computes the start of each local period for %s in %s", (date, zone, day, week, month) => {
    const { web } = returnsAt(date, false, zone);
    expect(web.periodStart("day")).toBe(Date.parse(day));
    expect(web.periodStart("week")).toBe(Date.parse(week));
    expect(web.periodStart("month")).toBe(Date.parse(month));
  });
});
