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
  take("function compassStart(", "// Freeze the offered"),
  take("function weekOverlap(", "// End Compass web visit"),
  take("var OFTEN =", "function oftenSelect("),
  take("function oftenWord(", "// ---------- state"),
  take("function showOf(", "function readOften("),
  take("function bestOf(", "function pickIds("),
  take("function nextActivity(", "function pickCard("),
  take("function finishSetup(", "function unmatchedActivity("),
  take("function periodStart(", "function noActivities("),
  take("function remember(", "// ---------- Now:"),
  take("function weekDays(", "function skyEv("),
  take("function weekProposal(", "function shareSheet("),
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
describe("The Moon on both Today screens", () => {
  it("uses one name for the Austin evening as well as the morning", () => {
    for (const [stamp, phase] of [
      ["2026-12-28T11:30Z", "waning gibbous"],
      ["2026-12-29T00:30Z", "last quarter"],
    ]) {
      const { web } = returnsAt(stamp);
      Object.assign(web, { g: () => "", gs: () => "", atHour: (d: Date, h: number) => Sky.localAt(d, "America/Chicago", h) });
      vm.runInContext(take("function pn(", "var RARE ="), web);
      expect(web.moonLine()).toContain("The Moon is in Virgo (" + phase);
      web.S.loc = { lat: 30.27, lon: -97.74 };
      web.Sky = { ...Sky, moon: undefined };
      expect(web.moonLine()).toContain("The Moon is in Virgo (" + phase);
    }
  });

  it("keeps the browser and Compass in agreement across all eight transitions", async () => {
    const { julianDay, moonPhase } = await import("../artifacts/api-server/src/lib/astro.js");
    const start = Date.parse("2026-12-01T00:00Z");
    const compass = (time: number) => moonPhase(julianDay(new Date(time))).name.toLowerCase();
    function check(time: number) {
      expect(Sky.moon(new Date(time)).name.toLowerCase()).toBe(compass(time));
    }
    const entered = new Set<string>();
    const step = 3 * 3600_000;
    for (let t = start; t < start + 35 * 86400_000; t += step) {
      check(t);
      const initial = compass(t);
      if (initial === compass(t + step)) continue;
      let left = t, right = t + step;
      while (right - left > 1000) {
        const mid = 1000 * Math.floor((left + right) / 2000);
        if (compass(mid) === initial) left = mid;
        else right = mid;
      }
      check(left);
      check(right);
      entered.add(compass(right));
    }
    expect(entered.size).toBe(8);
  });
});

describe("A proposed week in the activity’s time zone", () => {
  it("keeps a once-a-month activity, then uses the next month after a December log", () => {
    const { web, pg, yesterday, tomorrow, after } = returnsAt();
    Object.assign(pg.mine, { per: "month", times: 1 });
    const january = Date.parse("2027-01-01T14:00:00Z");
    const first = { ...after, id: "write:jan", at: january, start: january, end: january + 600000, score: 12 };
    tomorrow.score = 8;
    pg.windows.push(first);
    expect(web.goalTally(pg.mine)).toBe("Once a month");
    expect(web.weekProposal(pg).picks).toEqual([tomorrow]);
    web.logDone("write", "other", yesterday);
    expect(web.goalTally(pg.mine)).toBe("1 of 1 this month");
    expect(web.weekProposal(pg).picks).toEqual([first]);
    web.compassBookings = () => [{ start: first.at, end: first.end }];
    expect(web.weekProposal(pg)).toEqual({ picks: [], covered: true });
  });
  it("honors Monday after a completed week without exceeding the selected weekly frequency", () => {
    const { web, pg, yesterday, today } = returnsAt("2026-12-27T20:00:00Z");
    pg.mine.times = 1;
    web.logDone("write", "caught", yesterday);
    expect(web.weekProposal(pg).picks).toEqual([today]);
    web.compassBookings = () => [{ start: today.at, end: today.end }];
    expect(web.weekProposal(pg).picks).toEqual([]);
    pg.mine.times = 2;
    expect(web.weekProposal(pg).picks).toHaveLength(1);
  });
  it("shows the chosen cadence before a first log and never holds a skipped day against a goal", () => {
    const { web, pg, today, tomorrow, after } = returnsAt();
    Object.assign(pg.mine, { per: "day", times: 1 });
    expect(web.goalTally(pg.mine)).toBe("Every day");
    web.logDone("write", "skip", today);
    expect(web.weekProposal(pg).picks).toEqual([tomorrow, after]);
    pg.mine.per = "week";
    expect(web.weekProposal(pg).picks).toEqual([tomorrow]);
    expect(web.goalTally(pg.mine)).toBe("Once a week");
  });
  it("leaves a choice with no frequency unchecked, even with the highest score", () => {
    const { web, pg, today } = returnsAt();
    pg.mine.per = "any";
    expect(web.weekProposal(pg).picks).toEqual([today]);
    expect(web.initialWeekSelection([today])).toEqual([]);
    expect(web.goalTally(pg.mine)).toBe("");
    expect(web.S.saved).toBeUndefined();
  });
  it("respects activity filters and gives a reason when the selected activity has no time left", () => {
    const { web, pg } = returnsAt();
    let html = "";
    for (const w of pg.windows) w.clash = true;
    web.plan = () => ({ goals: [pg, { want: "move" }] });
    web.sheet = (text: string) => { html = text; };
    web.findPlace = () => "";
    web.WEEK_GOAL = "write";
    web.planWeekSheet();
    expect(html).toContain("My letter · No other time fits");
    expect(html).not.toContain("planweek-add");
  });
  it.each([true, false])("checks full durations and overlapping choices before adding a week, native=%s", native => {
    const { web, today } = returnsAt(monday, native);
    const a = { ...today, goal: { mine: { per: "week" }, dur: 45 } };
    const b = { ...a, id: "move:b", at: a.at + 44 * 60000, score: 10 };
    const sameTime = [a, b];
    expect(web.initialWeekSelection(sameTime)).toEqual([b]);
    expect(web.checkWeek(sameTime)).toMatch(/overlapping/);
    b.at += 60000;
    expect(web.checkWeek(sameTime)).toBe("");
  });
});
describe("Going back to the same activity", () => {
  for (const how of ["caught", "other", "skip"]) {
    it("dates yesterday's " + how + " reply without using up today's suggestion", () => {
      const { web, events, pg, yesterday, today } = returnsAt();
      web.remember(yesterday);
      expect(web.reflectCard().html).toContain("Sun, Dec 27");
      const seen = web.seenWave(yesterday.id);
      expect(web.logDone("write", how, seen)).toBe(true);
      expect(web.logDone("write", how, seen)).toBe(false);
      expect(web.reflectCard().html).toBe("");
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
  it("can check in on the time offered during setup even when the first stop is Compass", () => {
    const { web, today, pg, events } = returnsAt("2026-12-29T00:30Z");
    const offered = today.at + 60_000;
    Object.assign(web, { OB: { step: 3, firstSuggestion: { ...today, offered } }, NEWS: [{ id: 1 }] });
    web.finishSetup();
    web.finishSetup();
    expect(events).toHaveLength(1);
    expect(web.OB.firstSuggestion).toBeNull();
    expect(web.S.seen).toEqual([expect.objectContaining({ id: today.id, at: offered })]);
    expect(web.S.done).toHaveLength(0);
    web.compassBookings = () => [{ start: offered, end: offered + 90 * 60000, want: "write" }];
    const question = web.reflectCard();
    expect(question.html).toContain("I used this time");
    expect(question.html).not.toContain("Did you get to it today?");
    expect(web.showsBooking(question, web.pickFor(pg))).toBe(true);
  });
  it("leaves a blank, one-off or abandoned setup without a check-in", () => {
    for (const state of ["blank", "one-off", "back", "removed"]) {
      const { web, today } = returnsAt("2026-12-29T00:30Z");
      if (state === "removed") web.S.goals = [];
      const firstSuggestion = state === "blank" ? undefined : { ...today, oneOff: state === "one-off" };
      Object.assign(web, { OB: { step: state === "back" ? 2 : 3, firstSuggestion }, NEWS: [{ id: 1 }] });
      web.finishSetup();
      expect(web.S.seen).toBeUndefined();
      expect(web.reflectCard().html).toBe("");
    }
  });
  it("does not ask about a superseded pick while the current Compass visit shows another booking", () => {
    const { web, today } = returnsAt("2026-12-28T19:00:00Z");
    web.remember(today);
    expect(web.reflectCard().html).toContain("Suggested time");
    web.compassBookings = () => [{ start: today.at + 4 * 3600_000 }];
    expect(web.reflectCard().html).toBe("");
    expect(web.S.done).toEqual([]);
    web.compassBookings = () => [{ start: today.at, end: today.end }];
    expect(web.reflectCard().html).toContain("I used this time");
  });
  it("waits until the confirmed session ends before asking about a seen suggestion", () => {
    const { web, today } = returnsAt("2026-12-28T13:59Z");
    web.remember(today);
    web.compassBookings = () => [{ start: today.at, end: Date.parse("2026-12-28T14:51Z") }];
    expect(web.reflectCard().html).toBe("");
  });
  it.each(["manual", "skip"])("asks about a changed booking once without claiming a caught wave, %s", how => {
    const { web, pg, today, events } = returnsAt("2026-12-29T00:30Z");
    web.remember(today);
    const start = Date.parse("2026-12-28T18:15Z"), end = Date.parse("2026-12-28T19:45Z");
    const booked = { start, end, want: "write" };
    web.compassBookings = () => [booked];
    const card = web.reflectCard().html;
    expect(card).toContain("In Compass · 12:15 to 1:45 pm");
    expect(card).toContain("Did you get to it today?");
    expect(card).toContain("Already booked");
    expect(web.showsBooking(web.reflectCard(), web.pickFor(pg))).toBe(true);
    expect(web.showsBooking(web.reflectCard(), { status: { booked: { ...booked, want: "create" } } })).toBe(false);
    expect(web.showsBooking(web.reflectCard(), { status: { booked: { ...booked, start: start + 60_000 } } })).toBe(false);
    expect(card).not.toMatch(/7:21|Suggested time|I used this time/);
    expect(web.logBooking("write", start, end, "caught")).toBe(false);
    expect(web.logBooking("write", start + 60000, end, how)).toBe(false);
    expect(web.logBooking("write", start, end, how)).toBe(true);
    expect(web.logBooking("write", start, end, how)).toBe(false);
    expect(web.S.askAnyway).toBeUndefined();
    expect(web.S.done).toHaveLength(1);
    expect(web.S.done[0]).toMatchObject({ how: how === "skip" ? "skip" : "other", wave: null, planet: null, word: null });
    expect(web.S.done[0].via).toBe(how === "skip" ? undefined : "manual");
    expect(events).toEqual([{ event: "log", data: { want: "write", how } }]);
    expect(web.reflectCard().html).toBe("");
    expect(web.pickFor(pg).status).toEqual({ booked, label: how === "skip" ? "Skipped today" : "Logged today" });
    expect(web.doneIn(pg.mine)).toBe(how === "skip" ? 0 : 1);
    expect(web.nextActivity(pg)).toContain("See Tuesday");
  });
  it("drops a stale booking response and never carries it to a different activity or day", () => {
    const { web } = returnsAt("2026-12-29T00:30Z");
    const start = Date.parse("2026-12-28T18:15Z"), end = Date.parse("2026-12-28T19:45Z");
    web.compassBookings = () => [{ start, end }];
    expect(web.reflectCard().html).toContain("I did it");
    expect(web.logBooking("create", start, end, "manual")).toBe(false);
    web.compassBookings = () => [];
    expect(web.logBooking("write", start, end, "manual")).toBe(false);
    web.compassBookings = () => [{ start: start - 86400000, end: end - 86400000 }];
    expect(web.reflectCard().html).toBe("");
    expect(web.S.done).toEqual([]);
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
    const card = web.reflectCard().html;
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
