import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {
  comparisonAxis, dayBounds, daySchedule, firstGap, makeSlot, nextHabitTimes, overlaps, planHabitId,
  upcomingConflict, type DayPlan, type DayTask,
} from "../artifacts/tides/src/lib/compassDay";
import {
  readWaveLinks, readWaveSource, savedActivity, updateWaveLog, waveChoices, waveClock, waveProgress, waveRequest, wakingFit,
  type WaveGroup, type WaveWindow,
} from "../artifacts/tides/src/lib/dayWaves";
import { rescheduleSearch, taskHours, taskSearch, type ActivityOption, type TaskTime } from "../artifacts/tides/src/lib/dayWaveSearch";
import type { GCalEvent } from "../artifacts/tides/src/hooks/useTides";

const date = "2026-12-28";
const minute = 60_000;
const ms = (time: string) => Date.parse(date + "T" + time);
const task: DayTask = { id: 1, title: "Write", done: "false", dueDate: date };
const block: DayPlan = {
  id: 52, title: "Write", adHoc: false, windowType: "deep_work",
  startTime: date + "T09:00", endTime: date + "T10:00",
};
const event: GCalEvent = {
  id: "1", title: "Lunch", start: date + "T12:00", end: date + "T13:00",
  allDay: false, color: null, htmlLink: "",
};
const period = (a: string, b: string) => ({ start: ms(a), end: ms(b) });

describe("Today in Compass", () => {
  it("flags a moved meeting until the actual overlap ends, then clears it without changing a booking", () => {
    const moved = { ...event, start: date + "T09:20", end: date + "T09:40" };
    const day = daySchedule(date, [], [block], [moved]);
    const [item, meeting] = day.timed;
    expect(upcomingConflict(item, day.busy, ms("08:00"))).toBe(meeting);
    expect(upcomingConflict(item, day.busy, ms("09:39"))).toBe(meeting);
    expect(upcomingConflict(item, day.busy, ms("09:40"))).toBeUndefined();
    expect(upcomingConflict(meeting, day.busy, ms("08:00"))).toBeUndefined();
    expect(upcomingConflict(item, [item], ms("08:00"))).toBeUndefined();
    expect(day.blocks.get(block.id)).toEqual(block);
  });

  it("ignores free entries and touching boundaries but finds other bookings and busy all-day events", () => {
    const others = [
      { ...event, id: "free", start: date + "T09:00", end: date + "T09:30", busy: false },
      { ...event, id: "before", start: date + "T08:00", end: block.startTime },
      { ...event, id: "after", start: block.endTime, end: date + "T10:30" },
    ];
    const day = daySchedule(date, [], [block], others);
    const item = day.timed.find(c => c.kind === "plan")!;
    expect(upcomingConflict(item, day.timed, ms("07:00"))).toBeUndefined();
    const trip = daySchedule(date, [], [block], [{ ...event, allDay: true, start: date, end: "2026-12-29" }]);
    expect(upcomingConflict(item, trip.busy, ms("08:00"))?.key).toBe("google-1");
    const twin = daySchedule(date, [], [block, { ...block, id: 53 }], []);
    expect(upcomingConflict(item, twin.busy, ms("08:00"))?.key).toBe("plan-53");
  });

  it("keeps the day empty until a person gives it something", () => {
    const day = daySchedule(date, [], [], []);
    expect([day.due, day.finished, day.timed, day.allDay, day.busy].flat()).toEqual([]);
    expect(day.invalid).toBe(false);
    expect(day.expandOpenTasks).toBe(false);
  });

  it("reveals a short list on a quiet day without assigning anything a deadline", () => {
    const undated = { ...task, dueDate: null };
    const late = { ...task, id: 2, dueDate: "2026-12-27" };
    const future = { ...task, id: 3, dueDate: "2026-12-29" };
    const before = { ...task, id: 4, dueDate: null, planningWindowId: block.id };
    const old = { ...block, startTime: "2026-12-27T08:00", endTime: "2026-12-27T09:00" };
    const day = daySchedule(date, [undated, late, future, before], [old], [event]);
    expect(day.expandOpenTasks).toBe(true);
    expect(day.backlog).toEqual({ overdue: [late], undated: [undated] });
    expect(day.previous).toEqual([before]);
    expect(day.due).toEqual([]);
    expect(undated.dueDate).toBeNull();
    expect(daySchedule(date, [undated], [], []).expandOpenTasks).toBe(true);
    expect(daySchedule(date, [future], [], []).expandOpenTasks).toBe(false);
  });

  it("keeps longer lists or a day with its own tasks folded by default", () => {
    const open = Array.from({ length: 4 }, (_, i) => ({ ...task, id: i + 2, dueDate: null }));
    expect(daySchedule(date, open, [], []).expandOpenTasks).toBe(false);
    expect(daySchedule(date, [open[0], task], [], []).expandOpenTasks).toBe(false);
    const timed = { ...task, dueDate: null, planningWindowId: block.id };
    expect(daySchedule(date, [open[0], timed], [block], []).expandOpenTasks).toBe(false);
  });

  it("joins by id once, keeps a same-named task, and shows today's deadline for a task scheduled tomorrow", () => {
    const linked = { ...task, title: "Write a letter", planningWindowId: block.id };
    const twin = { ...task, id: 2 };
    const later = { ...task, id: 3, planningWindowId: 53 };
    const tomorrow = { ...block, id: 53, startTime: "2026-12-29T10:00", endTime: "2026-12-29T11:00" };
    const day = daySchedule(date, [linked, twin, later], [block, tomorrow], [event]);
    expect(day.due).toEqual([twin, later]);
    expect(day.unscheduled).toEqual([twin]);
    expect(day.timed[0]).toMatchObject({ kind: "plan", tasks: [linked] });
    expect(day.timed[1]).toMatchObject({ kind: "google" });
    expect(day.busy).toHaveLength(2);
  });

  it("keeps older appointments out of today and allows moving only the individual unfinished ones", () => {
    const old = { ...block, startTime: "2026-12-27T23:00", endTime: "2026-12-28T00:00" };
    const before = { ...task, planningWindowId: 52, dueDate: null };
    const due = { ...task, planningWindowId: 53, id: 2 };
    const completedBlock = { ...before, id: 3, planningWindowId: 54 };
    const shared = { ...before, id: 4, planningWindowId: 55 };
    const finished = { ...shared, done: "true", id: 5 };
    const day = daySchedule(date, [before, due, completedBlock, shared, finished], [
      old, { ...old, id: 53 }, { ...old, id: 54, completedAt: old.endTime }, { ...old, id: 55 },
    ], []);
    expect(day.due).toEqual([due]);
    expect(day.timed).toEqual([]);
    expect(day.unscheduled).toEqual([]);
    expect(day.previous).toEqual([before, completedBlock, shared]);
    expect([...day.movable.keys()]).toEqual([1, 2]);
  });

  it("matches only explicit habit bookings and frees a recurring habit when its time ends", () => {
    const linked = { ...block, timingProvenance: { origin: "habit", habitId: 4 } };
    const later = { ...linked, id: 60, startTime: date + "T13:00", endTime: date + "T14:00" };
    expect(planHabitId(block)).toBeNull();
    expect(planHabitId({ ...linked, adHoc: true })).toBeNull();
    expect(planHabitId({ ...linked, timingProvenance: { habitId: 4 } })).toBeNull();
    expect(planHabitId({ ...linked, timingProvenance: { origin: "habit", habitId: -1 } })).toBeNull();
    const { timed } = daySchedule(date, [task], [later, linked, { ...block, id: 66 }], [event]);
    expect(nextHabitTimes(timed, ms("09:59")).get(4)).toBe(ms("09:00"));
    expect(nextHabitTimes(timed, ms("10:00")).get(4)).toBe(ms("13:00"));
    expect(nextHabitTimes(timed, ms("14:00")).size).toBe(0);
  });

  it("recognizes a deleted block only when the calendar has loaded", () => {
    const overdue = { ...task, planningWindowId: 90, dueDate: "2026-12-27" };
    const loose = { ...task, id: 2, dueDate: null };
    const later = { ...task, id: 3, dueDate: "2026-12-29" };
    const pending = daySchedule(date, [overdue, loose, later], [], [], false);
    expect(pending.backlog).toEqual({ overdue: [], undated: [loose] });
    const day = daySchedule(date, [overdue, loose, later], [], []);
    expect(day.backlog).toEqual({ overdue: [overdue], undated: [loose] });
    expect(day.due).toHaveLength(0);
  });

  it("leaves today's completed backlog task available to undo, without repeating a due or scheduled task", () => {
    const finished = { ...task, done: "true", completedAt: new Date(ms("23:59")).toISOString() };
    const loose = { ...finished, id: 2, dueDate: null };
    const timed = { ...finished, id: 3, dueDate: null, planningWindowId: block.id };
    const yesterday = { ...loose, id: 4, completedAt: "2026-12-27T23:59" };
    const day = daySchedule(date, [finished, loose, timed, yesterday], [block], []);
    expect(day.due).toEqual([finished]);
    expect(day.finished).toEqual([loose]);
    expect(day.backlog.undated).toEqual([]);
  });

  it("shows a duration-free win at midnight without disabling or blocking the day", () => {
    const logged = { ...block, adHoc: true, startTime: date + "T00:00", endTime: date + "T00:00" };
    const previous = { ...logged, id: 53, startTime: "2026-12-27T21:00", endTime: "2026-12-27T21:00" };
    const day = daySchedule(date, [], [logged, previous], []);
    expect(day.invalid).toBe(false);
    expect(day.timed.map(c => c.key)).toEqual(["plan-52"]);
    expect(day.busy).toEqual([]);
  });

  it("shows cross-midnight commitments and keeps free days and completed logs out of busy time", () => {
    const free = { ...event, id: "2", start: date, end: "2026-12-29", allDay: true, busy: false };
    const overnight = { ...block, startTime: "2026-12-27T22:45", endTime: date + "T00:30" };
    const logged = { ...block, id: 57, adHoc: true };
    const ended = { ...overnight, id: 59, endTime: date + "T00:00" };
    const day = daySchedule(date, [], [logged, overnight, ended], [event, free]);
    expect(day.timed.map(c => c.key)).toEqual(["plan-52", "plan-57", "google-1"]);
    expect(day.allDay).toHaveLength(1);
    expect(day.allDay[0]).toMatchObject(dayBounds(date));
    expect(day.busy.map(c => c.key)).toEqual(["plan-52", "google-1"]);
    const away = daySchedule(date, [], [], [{ ...free, busy: true }]);
    expect(firstGap(ms("00:00"), away.bounds.end, 1, away.busy)).toBeNull();
    expect(daySchedule("2026-12-29", [], [], [free]).allDay).toEqual([]);
  });

  it("flags unreadable and reversed event times", () => {
    expect(daySchedule(date, [], [], [{ ...event, start: "" }]).invalid).toBe(true);
    expect(daySchedule(date, [], [{ ...block, endTime: block.startTime }], []).invalid).toBe(true);
    const reversed = { ...block, endTime: date + "T08:00" };
    expect(daySchedule(date, [], [reversed], []).invalid).toBe(true);
    expect(daySchedule("2026-12-29", [], [reversed], []).invalid).toBe(false);
    expect(daySchedule("2026-12-27", [], [reversed], []).invalid).toBe(false);
    const spans = { ...block, startTime: "2026-12-29T12:00", endTime: "2026-12-27T23:00" };
    expect(daySchedule(date, [], [spans], []).invalid).toBe(true);
  });

  it("takes a full gap, honors adjacent meetings and never jumps into tomorrow", () => {
    const busy = [period("10:00", "10:10"), period("09:40", "10:05"), period("10:40", "12:00")];
    expect(firstGap(ms("09:10"), ms("12:00"), 30, busy)).toBe(ms("09:10"));
    expect(firstGap(ms("09:10") + 1, ms("12:00"), 30, busy)).toBe(ms("10:10"));
    expect(firstGap(ms("09:50"), ms("12:00"), 31, busy)).toBeNull();
    expect(makeSlot(date, "23:30", 30)?.end).toBe(dayBounds(date).end);
    for (const [time, length] of [["23:30", 31], ["24:00", 1], ["05:60", 1], ["12:00", 0], ["11:00", 1.5]] as const)
      expect(makeSlot(date, time, length)).toBeNull();
  });

  it("shows booked and suggested durations on one clipped time scale", () => {
    const picks = [period("07:30", "08:30"), period("10:30", "11:00")];
    const busy = [period("04:00", "07:00"), period("09:30", "10:00"), period("11:00", "15:00"), period("17:00", "19:00")];
    expect(comparisonAxis([], busy, dayBounds(date))).toBeNull();
    const axis = comparisonAxis(picks, busy, dayBounds(date))!;
    expect(axis.ticks).toEqual([ms("06:00"), ms("09:00"), ms("12:00")]);
    expect(axis.booked).toHaveLength(3);
    expect(axis.booked[0].left).toBe("0%");
    expect(axis.place(picks[0]).left).toBe("25%");
    expect(axis.booked[2].width).toBe(axis.place(picks[0]).width);
    expect(axis.booked[1].width).toBe(axis.place(picks[1]).width);
    expect(comparisonAxis([period("23:00", "23:59")], [], dayBounds(date))!.ticks[2]).toBe(dayBounds(date).end);
  });

  it("checks actual local clock changes including the missing spring hour", () => {
    const spring = dayBounds("2026-03-08"), fall = dayBounds("2026-11-01");
    const central = Intl.DateTimeFormat().resolvedOptions().timeZone === "America/Chicago";
    if (central) {
      expect(spring.end - spring.start).toBe(23 * 60 * minute);
      expect(fall.end - fall.start).toBe(25 * 60 * minute);
      expect(makeSlot("2026-03-08", "02:30", 20)).toBeNull();
      const second = Date.parse("2026-11-01T01:30:00-06:00");
      expect(makeSlot("2026-11-01", "01:30", 20, second)?.start).toBe(second);
      const afterMeeting = firstGap(fall.start, fall.end, 30, [{ start: fall.start, end: second }])!;
      expect(makeSlot("2026-11-01", "01:30", 30, afterMeeting)?.start).toBe(second);
    }
    expect(new Date(spring.end).getHours()).toBe(0);
    expect(new Date(fall.end).getHours()).toBe(0);
    const slot = makeSlot("2026-11-01", "00:30", 150)!;
    expect(slot.end - slot.start).toBe(150 * minute);
  });
});

const base = {
  v: 1, onboarded: true, goals: [{ want: "write", label: "A letter" }], done: [],
  loc: { lat: 30.2672, lon: -97.7431 }, wake: 7, sleep: 22.5,
};
function settings(overrides: object = {}) {
  const source = readWaveSource(JSON.stringify({ ...base, ...overrides }));
  if (source.state !== "ready") throw new Error("Invalid test settings");
  return source.settings;
}
function wave(at: string, score = 4): WaveWindow {
  return {
    start: new Date(ms(at) - 5 * minute), end: new Date(ms(at) + 10 * minute),
    at: new Date(ms(at)), score, planet: "Mercury", word: "Think",
    reason: "Mercury rising", natal: false, clash: null,
  };
}
const writing: WaveGroup = {
  want: "write", name: "Writing", step: "write one sentence", dur: 90,
  windows: [wave("07:21", 5), wave("12:23")],
};

function startWorker() {
  const dir = path.resolve(__dirname, "../artifacts/tides/static/waves");
  const src = fs.readFileSync(path.join(dir, "compass-worker.js"), "utf8");
  // Same realm for Date checks, isolated browser-script scope like the engine tests.
  const bundle = src.replace(/importScripts\("(.+?)"\);/, (_, file) =>
    fs.readFileSync(path.resolve(dir, file), "utf8") + "\nself.StarswellPlan = StarswellPlan;");
  const boot = vm.runInThisContext("(function(self){\n" + bundle + "\nreturn self;})");
  let result: unknown;
  const worker = boot({ postMessage(data: unknown) { result = data; } });
  return <T>(data: object): T => {
    result = undefined;
    worker.onmessage({ data });
    return result as T;
  };
}

describe("Astrowaves progress in Compass", () => {
  const today = new Date(ms("18:00"));
  it("records a report without claiming a wave and preserves unrelated web state on undo", () => {
    const original = settings({ words: { Mercury: "Read" }, saved: ["custom"], look: "sun" });
    const next = updateWaveLog(original, date, today, "write", "other")!;
    expect(original.done).toEqual([]);
    expect(next.done).toEqual([{
      want: "write", label: "A letter", at: today.toISOString(), how: "other",
      planet: null, word: null, wave: null, via: "compass",
    }]);
    expect(waveProgress(next, date)[0]).toMatchObject({ logged: true, skipped: false, canLog: false, canUndo: true, count: 1 });
    expect(waveChoices(date, ms("18:00"), next, [writing], [], []).gaps[0].reason).toBe("logged");
    expect(updateWaveLog(next, date, today, "write", "other")).toBeNull();
    expect(updateWaveLog(next, date, today, "write", "undo")).toEqual(original);
  });

  it("keeps a skip out of progress and never deletes a report made directly in Astrowaves", () => {
    const original = settings();
    const skip = updateWaveLog(original, date, today, "write", "skip")!;
    expect(waveProgress(skip, date)[0]).toMatchObject({ count: 0, skipped: true, canLog: false });
    expect(updateWaveLog(skip, date, today, "write", "undo")).toEqual(original);
    const native = settings({ done: [...skip.done, { want: "write", at: today.toISOString(), how: "caught", wave: "write:1" }] });
    expect(updateWaveLog(native, date, today, "write", "undo")).toBeNull();
    expect(updateWaveLog(native, date, today, "write", "skip")).toBeNull();
    expect(updateWaveLog(original, date, new Date("2026-12-29T00:00"), "write", "other")).toBeNull();
    expect(updateWaveLog(original, date, today, "read", "other")).toBeNull();
  });

  it("keeps a late answer on its original day without blocking a new pick or its own undo", () => {
    const answer = { want: "write", at: date + "T06:00", how: "other", wave: "write:123", forWaveAt: "2026-12-27T18:42" };
    const history = settings({ done: [answer] });
    expect(waveProgress(history, date)[0]).toMatchObject({ count: 0, logged: false, canLog: true });
    expect(waveProgress(history, "2026-12-27")[0]).toMatchObject({ count: 1, logged: true, canUndo: false });
    expect(waveChoices(date, ms("06:30"), history, [writing], [], []).picks[0]?.start).toBe(ms("07:21"));
    const now = updateWaveLog(history, date, today, "write", "other")!;
    expect(updateWaveLog(now, date, today, "write", "undo")).toEqual(history);
    expect(readWaveSource(JSON.stringify({ ...base, done: [{ ...answer, forWaveAt: "bad" }] }))).toEqual({ state: "invalid" });
  });

  it("allows both entries toward a twice-daily goal and only undoes the latest", () => {
    const original = settings({ goals: [{ want: "write", times: 2, per: "day" }] });
    const once = updateWaveLog(original, date, today, "write", "other")!;
    expect(waveProgress(once, date, [writing])[0]).toMatchObject({
      title: "Writing", count: 1, target: 2, period: "day", canLog: true,
    });
    const twice = updateWaveLog(once, date, new Date(ms("20:30")), "write", "other")!;
    expect(waveProgress(twice, date)[0]).toMatchObject({ count: 2, canLog: false });
    expect(updateWaveLog(twice, date, today, "write", "undo")).toEqual(once);
  });

  it("offers a second daily wave only when asked, and stops at the goal", () => {
    const done = [{ want: "write", at: date + "T07:21", how: "caught", wave: "write:" + (+writing.windows[0].start) }];
    const group = { want: "write", times: 2, per: "day", show: "all" };
    const partial = settings({ goals: [group], done });
    const now = ms("07:22");
    const options = (s: typeof partial, plans: DayPlan[] = [], at = now) =>
      waveChoices(date, at, s, [writing], plans, [], { 52: "write" }).picks;
    expect(options(partial).map(p => p.start)).toEqual([ms("12:23")]);
    expect(options(partial, [block])).toHaveLength(0);
    expect(options(partial, [block], ms("10:01"))).toHaveLength(1);
    expect(options(settings({ goals: [{ ...group, show: "best" }], done }))).toEqual([]);
    expect(options(updateWaveLog(partial, date, new Date(now), "write", "other")!)).toEqual([]);
  });

  it("counts from local Monday even across New Year and honors the saved free view", () => {
    const day = "2027-01-01";
    const s = settings({
      freeView: true,
      goals: [{ want: "write", times: 4, per: "week" }, { want: "move", times: 6, per: "month" }, { want: "focus" }],
      done: ["write", "move"].flatMap(want =>
        ["2026-12-27T23:59", "2026-12-28T00:00", "2027-01-01T00:01", "2027-01-02T12:00"].map(time =>
          ({ want, how: "other", at: new Date(time).toISOString() }))),
    });
    expect(waveProgress(s, day)).toMatchObject([
      { period: "week", target: 4, count: 2 }, { period: "month", target: 6, count: 1 },
    ]);
    expect(updateWaveLog(s, day, new Date(day + "T16:00"), "focus", "other")).toBeNull();
  });
});

describe("Astrowaves on Today", () => {
  it("separates an unused browser from unreadable web settings", () => {
    expect(readWaveSource(null).state).toBe("setup");
    expect(readWaveSource("broken").state).toBe("invalid");
    for (const invalid of [{ v: 2 }, { loc: { ...base.loc, lat: 91 } }, { loc: { ...base.loc, tz: "Mars" } },
      { wake: 23 }, { goals: [null] }, { goals: [{ want: "write", label: {} }] }, { done: [{}] }])
      expect(readWaveSource(JSON.stringify({ ...base, ...invalid })).state).toBe("invalid");
  });

  it("keeps optional chart timing in the local worker and limits activities in free preview", () => {
    const birth = { utc: "1992-06-30T14:00:00.000Z" };
    const goals = [...base.goals, { want: "move" }, { want: "create" }];
    const busy = [{ ...period("09:30", "10:00"), title: "Private appointment", location: "Home" }];
    const request = waveRequest(settings({ goals, birth, freeView: true }), busy, new Date());
    expect(request.goals).toHaveLength(2);
    expect(request.birth).toBe(birth.utc);
    expect(request.busy).toEqual([period("09:30", "10:00")]);
    expect(JSON.stringify(request)).not.toMatch(/appointment|Home|A letter/);
    expect(waveRequest(settings({ goals, birth, plus: false }), [], new Date()).birth).toBe(birth.utc);
    expect(waveRequest(settings({ goals, birth: null, freeView: true }), [], new Date()).birth).toBeUndefined();
    expect(waveRequest(settings({ goals, birth }), [], new Date()).birth).toBe(birth.utc);
    expect(waveRequest(settings({ goals, birth, chartPaused: true }), [], new Date()).birth).toBeUndefined();
  });

  it("respects Only the best after the peak passes and gives an alternative for Every good wave", () => {
    const all = settings({ goals: [{ ...base.goals[0], show: "all" }] });
    const best = waveChoices(date, ms("08:30"), settings(), [writing], [], []);
    expect(best.picks).toEqual([]);
    expect(best.gaps[0].reason).toBe("passed");
    expect(waveChoices(date, ms("08:30"), all, [writing], [], []).picks[0].start).toBe(ms("12:23"));
    expect(waveChoices(date, ms("07:25") + 1, all, [writing], [], []).picks[0]).toMatchObject({
      start: ms("07:26"), end: ms("08:56"), underway: true, title: "A letter",
    });
  });

  it("checks the whole activity even after the planetary crossing is over", () => {
    const choices = (from: string) => waveChoices(date, ms("06:30"), settings(), [writing], [], [period(from, "10:00")]);
    expect(choices("08:50").picks[0].start).toBe(ms("12:23"));
    expect(waveChoices(date, ms("06:30"), settings(), [writing], [], [period("08:50", "13:00")])
      .gaps[0].reason).toBe("busy");
    expect(choices("08:51").picks[0].start).toBe(ms("07:21"));
    expect(waveChoices(date, ms("06:00"), settings(), [{ ...writing, windows: [] }], [], []).gaps[0].reason).toBe("quiet");
    expect(waveChoices(date, ms("06:00"), settings(), [{ ...writing, windows: [wave("21:15")] }], [], []).gaps[0].reason).toBe("late");
    expect(wakingFit(ms("00:15"), ms("01:00"), undefined, 9, 25)).toBe(true);
    expect(wakingFit(ms("00:15"), ms("01:01"), undefined, 9, 25)).toBe(false);
  });

  it("keeps a full workout outside the two hours before bed", () => {
    const movement = settings({ goals: [{ want: "move" }] });
    const gym = (time: string) => ({ ...writing, want: "move", dur: 60, windows: [wave(time)] });
    expect(waveChoices(date, ms("10:00"), movement, [gym("19:30")], [], []).picks).toHaveLength(1);
    expect(waveChoices(date, ms("10:00"), movement, [gym("19:31")], [], []).gaps[0].reason).toBe("late");
  });

  it("keeps the association private to this browser and day", () => {
    const links = JSON.stringify({ date, links: { 52: "write" } });
    expect(readWaveLinks(links, date)).toEqual({ 52: "write" });
    expect(readWaveLinks(links, "2026-12-29")).toEqual({});
    for (const invalid of [null, "{", JSON.stringify({ date, links: { 52: 11 } })])
      expect(readWaveLinks(invalid, date)).toEqual({});
  });

  it("never infers activity completion from a title, and honors saved blocks, logs and skips", () => {
    const pick = (plans: DayPlan[], done: object[] = [], links = {}) =>
      waveChoices(date, ms("06:30"), settings({ done }), [writing], plans, [], links);
    expect(pick([{ ...block, title: "A letter" }]).picks).toHaveLength(1);
    expect(pick([{ ...block, title: "Different name" }], [], { 52: "write" })).toEqual({ picks: [], gaps: [] });
    expect(pick([], [], { 52: "write" }).picks).toHaveLength(1);
    for (const how of ["skip", "caught", "other"])
      expect(pick([], [{ want: "write", how, at: date + "T06:10" }]).gaps[0].reason).toBe(how === "skip" ? "skipped" : "logged");
  });

  it("runs the shipped browser engine for the Austin example, then withdraws the conflicting gym time", () => {
    const run = startWorker();
    const options = settings({
      loc: { ...base.loc, tz: "America/Chicago" }, goals: [{ want: "write" }, { want: "move" }],
    });
    const now = new Date("2026-12-28T12:30:00Z");
    const groups = run<WaveGroup[]>(waveRequest(options, [], now));
    const { picks } = waveChoices(date, +now, options, groups, [], []);
    expect(picks.map(p => new Date(p.start).toISOString())).toEqual(["2026-12-28T13:21:00.000Z", "2026-12-28T14:13:00.000Z"]);
    expect(overlaps(picks[0], picks[1])).toBe(true);
    const booked = { ...block, startTime: new Date(picks[0].start).toISOString(),
      endTime: new Date(picks[0].end).toISOString() };
    const checked = run<WaveGroup[]>(waveRequest(options, [picks[0]], now));
    for (const candidates of [groups, checked]) {
      const after = waveChoices(date, +now, options, candidates, [booked], [picks[0]], { 52: "write" });
      expect(after.picks).toHaveLength(1);
      expect(after.picks[0].want).toBe("move");
      expect(new Date(after.picks[0].start).toISOString()).toBe("2026-12-28T16:50:00.000Z");
    }
  });
});

describe("Looking for a time from a task", () => {
  it("can check a different task with an opted-in Astrowaves clock, without a Compass location or chart", () => {
    const clock = waveClock(settings({ loc: { ...base.loc, tz: "Asia/Kolkata", city: "My city" },
      goals: [{ want: "create", label: "Private title" }], birth: { utc: "1990-01-01T12:00:00Z" } }));
    const next = rescheduleSearch(date, ms("09:00"), 20, [], { ...clock, want: "write", flavor: undefined });
    expect(next).toMatchObject({ mode: "find", tz: "Asia/Kolkata", want: "write", minutes: 20 });
    expect(JSON.stringify(next)).not.toMatch(/Private|My city|1990|create/);
  });

  it("uses only the saved activity's timing preferences for a replacement in today's remaining hours", () => {
    const config = settings({ loc: { ...base.loc, tz: "Asia/Kolkata", city: "My city" },
      goals: [{ want: "create", label: "Private title", flavor: "finish" }], birth: { utc: "1990-01-01T12:00:00Z" } });
    const activity = savedActivity(config, "create")!;
    expect(savedActivity(config, "write")).toBeUndefined();
    const meeting = { ...period("11:00", "12:00"), title: "Private meeting" };
    const next = rescheduleSearch(date, ms("09:00"), 90, [meeting], activity);
    expect(next).toMatchObject({ mode: "find", want: "create", minutes: 90, wake: 7, sleep: 22.5,
      flavor: "finish", tz: "Asia/Kolkata", from: new Date(ms("09:05")), to: new Date(dayBounds(date).end),
      busy: [period("11:00", "12:00")] });
    expect(JSON.stringify(next)).not.toMatch(/Private|My city|1990/);
    expect(rescheduleSearch(date, ms("23:00"), 90, [], activity)).toEqual({ note: "too-short" });
    expect(rescheduleSearch(date, ms("09:00"), 90, [dayBounds(date)], activity)).toEqual({ note: "busy" });
  });

  it("finds a new 90 minute writing time around the studio visit using the browser worker", () => {
    const run = startWorker();
    const start = new Date("2026-12-28T11:30Z");
    const meeting = { start: Date.parse("2026-12-28T13:30Z"), end: Date.parse("2026-12-28T14:30Z") };
    const answer = run<TaskTime>({ ...base.loc, mode: "find", want: "write", wake: 7, sleep: 22.5,
      tz: "America/Chicago", now: start, from: start, to: new Date("2026-12-29T06:00Z"), minutes: 90,
      busy: [meeting] });
    expect(answer).toMatchObject({ pick: { start: new Date("2026-12-28T18:15Z"), end: new Date("2026-12-28T19:45Z") } });
  });

  it("treats bedtime after midnight as part of the previous evening", () => {
    const nightOwl = { wakeTime: "09:00", sleepTime: "01:00" };
    expect(taskHours(date, nightOwl, "write").rest).toEqual([period("01:00", "09:00")]);
    expect(taskHours(date, nightOwl, "run").rest).toEqual([
      period("00:00", "09:00"), { start: ms("23:00"), end: dayBounds(date).end },
    ]);
    expect(taskHours(date, { wakeTime: "8", sleepTime: "25:62" }).wake).toBe(7.5);
  });

  it("distinguishes bedtime, a full calendar and a task longer than the day", () => {
    const ask = (time: string, busy: ReturnType<typeof period>[] = []) =>
      taskSearch(date, ms(time), "focus", 60, 30, -97, busy);
    expect(ask("23:00")).toEqual({ note: "too-short" });
    expect(ask("20:00")).toEqual({ note: "asleep" });
    expect(ask("19:55", [period("20:59", "21:30")])).toEqual({ note: "busy" });
    const event = { ...period("21:00", "21:30"), title: "Private meeting" };
    const request = ask("19:55", [event]);
    expect(request).toMatchObject({ mode: "find", want: "focus", minutes: 60 });
    expect(JSON.stringify(request)).not.toContain(event.title);
  });

  it("uses the real activity list and one full-length, available pick", () => {
    const run = startWorker();
    const catalog = run<ActivityOption[]>({ mode: "activities" });
    expect(catalog).toContainEqual({ want: "write", name: "Writing" });
    const now = new Date("2026-12-28T12:30:00Z");
    const request = { ...base.loc, mode: "find", want: "write", tz: "America/Chicago",
      wake: 7, sleep: 22.5, now, from: now, to: new Date("2026-12-29T06:00Z"), minutes: 45 };
    const first = run<TaskTime>({ ...request, busy: [] });
    expect(first).toMatchObject({ pick: { start: new Date("2026-12-28T13:00Z"), end: new Date("2026-12-28T13:45Z") } });
    const busy = [{ start: Date.parse("2026-12-28T13:00Z"), end: Date.parse("2026-12-28T14:30Z") }];
    expect(run<TaskTime>({ ...request, busy })).toMatchObject({
      pick: { start: new Date("2026-12-28T18:15Z"), end: new Date("2026-12-28T19:00Z") },
    });
    expect(() => run({ ...request, want: "unknown" })).toThrow(/Unknown Astrowaves/);
  });
});
