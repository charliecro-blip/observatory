import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import type { GCalEvent } from "../artifacts/tides/src/hooks/useTides";
import { dayBounds, type DayPlan } from "../artifacts/tides/src/lib/compassDay";
import { addDaysLocal, localDateStr } from "../artifacts/tides/src/lib/dates";
import { nextActivityGap } from "../artifacts/tides/src/lib/dayWaveSearch";
import { addWaveLink, readWaveLinks } from "../artifacts/tides/src/lib/dayWaves";
import {
  VISIT_KEY, VISIT_TTL, RESUME_KEY, REVIEW_KEY, WAVES_URL,
  prepareVisit, proposalFrom, waveArrival, weekAvailability,
  type ResumeDay, type WaveBooking, type WaveProposal,
} from "../artifacts/tides/src/lib/waveVisit";

const date = "2026-12-28";
const minute = 60_000;
const at = (time: string, day = 0) => Date.parse(addDaysLocal(date, day) + "T" + time);
const now = at("07:00");
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const owner = "scratch-owner";
const draft: ResumeDay = {
  owner, sent: now, date, anchor: "day-tasks",
  editor: { kind: "task", id: 42, windowId: null, time: "09:30", minutes: 35, want: "write" },
  drafts: {
    task: { text: "Unfinished headline", useDate: false },
    habit: { name: "Call home", cadence: "weekly", target: "2" },
    search: { text: "Personal question", calendarScope: null }, compare: true, log: true,
  },
};
const find = { view: "find", want: "write", minutes: 35 } as const;
const wave = {
  id: "find:write:" + at("08:00", 1), start: at("08:00", 1), at: at("08:05", 1), end: at("08:35", 1),
  kind: "crossing", goal: { mine: { label: "My pages" }, want: "write", dur: 35 },
  planet: "Mercury", reason: "Mercury rising", why: ["Mercury rising", "Mercury hour"],
};
const proposal: WaveProposal = {
  title: "My pages", want: "write", start: wave.start, minutes: 35, reason: "Mercury rising",
  step: "write one sentence", sourceZone: zone,
};
const plan: DayPlan = {
  id: 51, title: "Private appointment", adHoc: false, windowType: "planning",
  startTime: new Date(wave.start).toISOString(), endTime: new Date(wave.end).toISOString(),
};
const event: GCalEvent = {
  id: "calendar-id", title: "Print workshop", start: date + "T16:00", end: date + "T17:00",
  color: null, allDay: false, location: "Private address", htmlLink: "https://calendar.invalid",
};
function tabStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; }, key: n => [...map.keys()][n] ?? null,
    getItem: key => map.get(key) ?? null, setItem: (key, value) => { map.set(key, value); },
    clear: () => map.clear(), removeItem: key => { map.delete(key); },
  };
}

// Exercise the shipping web code across the separate document boundary.
// No account, network, real clock, astronomy or test-only bridge in the app.
const dir = path.resolve(__dirname, "../artifacts/tides");
const page = fs.readFileSync(path.join(dir, "static/waves/index.html"), "utf8");
const source = fs.readFileSync(path.join(dir, "astrowaves/web/app.html"), "utf8");
const exchange = (html: string) => html.slice(html.indexOf("// The Compass web visit"), html.indexOf("// End Compass web visit"));
const ics = page.slice(page.indexOf("function icsText"), page.indexOf("function addToCalendar"));
function openWaves(storage: Storage, options: { guest?: boolean; standalone?: boolean; native?: boolean; hostname?: string } = {}) {
  const localStorage = tabStorage();
  if (!options.guest) localStorage.setItem("obs_tester_id", owner);
  const clock = { time: now + minute };
  const urls: string[] = [], messages: string[] = [];
  const location = {
    hostname: options.hostname ?? "compass.day", search: options.standalone ? "" : new URL(WAVES_URL, "https://compass.day").search,
    assign: (url: string) => urls.push(url),
  };
  const context = vm.createContext({
    P: { GOALS: { write: { step: proposal.step } } },
    S: { done: [] as Array<{ want: string; how: string; at: string }> },
    Date: class extends Date { static now() { return clock.time; } },
    HOST: options.native ? {} : null, sessionStorage: storage, localStorage, location, URLSearchParams,
    tz: () => zone, goalName: (g: { label: string }) => g.label, clash: () => null,
    word: () => "Think", toast: (text: string) => messages.push(text),
    showOf: () => "all", ymd: (t: number) => localDateStr(new Date(t)),
  });
  vm.runInContext(exchange(page) + "\n" + ics, context);
  return { web: context, clock, urls, messages, localStorage };
}

describe("Calendar information in a visit", () => {
  it("uses seven civil dates, including weeks starting before either US clock change", () => {
    for (const start of ["2026-03-07", "2026-10-31", date]) {
      const c = weekAvailability(start, [], [])!;
      expect(c.from).toBe(dayBounds(start).start);
      expect(c.until).toBe(dayBounds(addDaysLocal(start, 7)).start);
      const delta = start === "2026-03-07" ? -1 : start === "2026-10-31" ? 1 : 0;
      expect((c.until - c.from) / 3_600_000).toBe(168 + (zone === "America/Chicago" ? delta : 0));
    }
  });

  it("keeps only busy times, splits midnight, merges overlaps and excludes logs and free events", () => {
    const c = weekAvailability(date, [plan, { ...plan, id: 52, adHoc: true, startTime: date + "T14:00" }], [
      event, { ...event, start: date + "T16:30", end: date + "T18:00" },
      { ...event, busy: false, end: date + "T20:00" },
      { ...event, start: date + "T23:00", end: "2026-12-29T00:15" },
      { ...event, allDay: true, start: "2026-12-30", end: "2027-01-01" },
      { ...event, start: "2027-01-04T08:00", end: "2027-01-04T09:00" },
    ]);
    expect(c?.busy).toEqual([
      { start: at("16:00"), end: at("18:00") },
      { start: at("23:00"), end: at("00:00", 1) },
      { start: at("00:00", 1), end: at("00:15", 1) },
      { start: wave.start, end: wave.end },
      { start: at("00:00", 2), end: at("00:00", 3) },
      { start: at("00:00", 3), end: at("00:00", 4) },
    ]);
    expect(c?.booked).toEqual([]);
    expect(weekAvailability(date, [], [{ ...event, end: "bad date" }])).toBeNull();
  });

  it("separates private drafts and meeting names from the Astrowaves request and URL", () => {
    const tab = tabStorage();
    prepareVisit(tab, draft, find, weekAvailability(date, [plan], [event]));
    expect(JSON.parse(tab.getItem(VISIT_KEY)!)).toEqual({
      owner, sent: now, destination: find,
      calendar: { from: at("00:00"), until: at("00:00", 7), booked: [],
        busy: [{ start: at("16:00"), end: at("17:00") }, { start: wave.start, end: wave.end }] },
    });
    expect(WAVES_URL).toBe("/waves/index.html?from=compass");
    expect(JSON.parse(tab.getItem(RESUME_KEY)!)).toEqual(draft);
    const { web, clock, localStorage } = openWaves(tab);
    expect(web.compassBlocks().map((b: GCalEvent) => b.title)).toEqual(["Busy in Compass", "Busy in Compass"]);
    clock.time = now + 10 * minute;
    expect(web.compassBlocks()).toEqual([]);
    expect(web.compassVisit()).toBeTruthy();
    localStorage.setItem("obs_tester_id", "different");
    expect(web.compassVisit()).toBeNull();
  });

  it("restores older links, remembers future dates, and releases deleted and moved reservations", () => {
    const old = JSON.stringify({ date, links: { 42: "walk" } });
    const tomorrow = addDaysLocal(date, 1);
    const next = addWaveLink(old, date, tomorrow, plan.id, "write");
    const lookup = (d: string) => readWaveLinks(next, d);
    expect(lookup(date)).toEqual({ 42: "walk" });
    expect(lookup(tomorrow)).toEqual({ 51: "write" });
    expect(weekAvailability(date, [], [], lookup)?.booked).toEqual([]);
    const moved = addWaveLink(next, date, date, plan.id, "write");
    expect(readWaveLinks(moved, tomorrow)).toEqual({});
    expect(readWaveLinks(moved, date)).toEqual({ 42: "walk", 51: "write" });
    expect(weekAvailability(date, [plan], [], d => readWaveLinks(moved, d))?.booked).toEqual([]);
  });
});

describe("Compass → Astrowaves → Compass", () => {
  it("tests the same code that ships under /waves", () => {
    expect(exchange(source)).toEqual(exchange(page));
    expect(source).toContain(ics);
  });

  it("returns to the same editor with its drafts when no time was selected, including browser Back", () => {
    const tab = tabStorage();
    prepareVisit(tab, draft, find, null);
    const { web, urls } = openWaves(tab);
    expect(web.VISIT.destination).toEqual(find);
    expect(waveArrival(tab, owner, now + minute, false)).toBeUndefined();
    expect(waveArrival(tab, owner, now + minute, false, now)?.resume).toEqual(draft);
    web.goToCompass(null);
    expect(urls).toEqual(["/?from=astrowaves"]);
    const arrival = waveArrival(tab, owner, now + minute, true);
    expect(arrival?.resume).toEqual(draft);
    expect(arrival?.proposal).toBeUndefined();
    expect(arrival?.enable).toBe(false);
  });

  it("uses the displayed session start for both a calendar file and a review, without saving", () => {
    const tab = tabStorage();
    prepareVisit(tab, draft, find, null);
    const { web, urls } = openWaves(tab);
    expect(web.compassStart(wave)).toBe(wave.start);
    web.goToCompass(wave, 35, wave.start);
    expect(urls).toEqual(["/?from=astrowaves"]);
    expect(waveArrival(tab, owner, now + minute, true)).toMatchObject({ resume: draft, proposal });
    const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const file = web.icsEvent(wave, 35, 10);
    expect(file).toContain("DTSTART:" + stamp(wave.start));
    expect(file).toContain("DTEND:" + stamp(wave.end));
    expect(file).toContain("TRIGGER:-PT10M");
    expect(web.icsText("Write, read;\nrepeat")).toBe("Write\\, read\\;\\nrepeat");
    expect(tab.getItem(REVIEW_KEY)).not.toContain("Unfinished headline");
  });

  it("keeps an open wave's minute stable and never shifts a timed search or expired peak", () => {
    const { web, clock } = openWaves(tabStorage());
    const live = { ...wave, id: "write:7", at: now - minute, end: now + 5 * minute, start: now - 2 * minute };
    clock.time += 1200;
    web.updateWaveOffer(live);
    expect(web.compassStart(live)).toBe(now + 2 * minute);
    clock.time += minute;
    expect(web.compassStart(live)).toBe(now + 2 * minute);
    const past = { ...live, end: now };
    web.updateWaveOffer(past);
    expect(web.compassStart(past)).toBe(live.at);
    expect(web.compassButton(past, true)).toBe("");
    expect(web.compassStart(wave)).toBe(wave.start);
  });

  it("keeps week choices visible while excluding overlaps, empty exports and elapsed times", () => {
    const { web, clock } = openWaves(tabStorage());
    const call = { ...wave, start: wave.start + 30 * minute, score: 9,
      goal: { ...wave.goal, mine: { label: "Call home" }, dur: 15 } };
    const walk = { ...wave, start: wave.start + 45 * minute, score: 6,
      goal: { ...wave.goal, mine: { label: "A walk" }, dur: 30 } };
    const first = { ...wave, score: 7 };
    const choices = [first, call, walk];
    const selected = web.initialWeekSelection(choices);
    expect(selected).toEqual([call, walk]);
    expect(choices).toEqual([first, call, walk]);
    expect(web.checkWeek(selected)).toBe("");
    expect(web.checkWeek([first, walk])).toBe("");
    expect(web.checkWeek([first, call])).toContain("Call home");
    expect(web.checkWeek([])).toContain("at least one");
    clock.time = call.start + 2 * minute;
    expect(web.checkWeek([call])).toContain("passed");
  });

  it("shows a real booking in Week and comes back to it without creating another proposal", () => {
    const tab = tabStorage();
    const c = weekAvailability(date, [plan], [], () => ({ 51: "write" }));
    prepareVisit(tab, draft, { view: "week" }, c);
    const { web } = openWaves(tab);
    const booked: WaveBooking = { start: wave.start, end: wave.end, want: "write" };
    expect(c?.booked).toEqual([booked]);
    expect(web.dayStatus({ want: "write" }, addDaysLocal(date, 1))).toEqual({ booked });
    expect(web.dayStatus({ want: "write" }, date)).toBeNull();
    web.goToCompass(null, null, null, false, booked);
    expect(waveArrival(tab, owner, now + minute, true)).toEqual({ resume: draft, booked });
    web.goToCompass(null, null, null, false, { ...booked, start: now });
    expect(waveArrival(tab, owner, now + minute, true)?.expired).toBe(true);
  });

  it("respects a skip or log and allows the remaining part of a twice-daily activity", () => {
    const { web } = openWaves(tabStorage());
    const goal = { want: "write", per: "day", times: 2 };
    web.S.done.push({ want: "write", how: "other", at: new Date(now).toISOString() });
    expect(web.dayStatus(goal, date)).toBeNull();
    expect(web.dayStatus({ ...goal, times: 1 }, date)).toEqual({ label: "Logged today" });
    web.S.done[0].how = "skip";
    expect(web.dayStatus(goal, date)).toEqual({ label: "Skipped today" });
  });

  it("only enables Today after the person chooses to, on the same setup visit", () => {
    const tab = tabStorage();
    prepareVisit(tab, { ...draft, setup: true }, { view: "setup" }, null);
    const { web } = openWaves(tab);
    web.goToCompass(null);
    expect(waveArrival(tab, owner, now + minute, true)?.enable).toBe(false);
    web.goToCompass(null, null, null, true);
    expect(waveArrival(tab, owner, now + minute, true)?.enable).toBe(true);
    prepareVisit(tab, draft, find, null);
    web.goToCompass(null, null, null, true);
    expect(waveArrival(tab, owner, now + minute, true)?.enable).toBe(false);
  });

  it("uses a saved goal's wording and preferences only after an explicit choice", () => {
    const tab = tabStorage();
    prepareVisit(tab, draft, { ...find, oneOff: true }, null);
    const { web } = openWaves(tab);
    web.S.goals = [{ want: "write", label: "My novel", flavor: "custom" }];
    web.P.GOALS.write.name = "Writing";
    web.esc = (s: string) => s;
    vm.runInContext(page.slice(page.indexOf("var FIND ="), page.indexOf("function findPlace()")), web);
    web.FIND = { want: "write", oneOff: web.VISIT.destination.oneOff, text: "" };
    expect(web.findGoal()).toEqual({ want: "write", label: "Writing", oneOff: true });
    expect(web.findOptions()).toContain('value="write" selected>Writing');
    expect(web.findOptions()).not.toContain('value="saved:write" selected');
    web.goToCompass({ ...wave, oneOff: true, goal: { ...wave.goal, mine: web.findGoal() } }, 35, wave.start);
    const oneOff = waveArrival(tab, owner, now + minute, true)?.proposal;
    expect(oneOff).toMatchObject({ oneOff: true, title: "Writing", minutes: 35 });
    web.FIND.text = "Notes for the exhibit";
    expect(web.findGoal().label).toBe(web.FIND.text);
    web.FIND.oneOff = false;
    expect(web.findGoal()).toBe(web.S.goals[0]);
    expect(web.findOptions()).toContain('value="saved:write" selected>My novel');
  });

  it("takes a new event on a round trip without sending its title or inventing a task", () => {
    const tab = tabStorage();
    const editor = { kind: "event", name: "Text for the museum", time: "10:45",
      instant: at("10:45"), minutes: 35, want: "write" } as const;
    prepareVisit(tab, { ...draft, anchor: "day-calendar", editor }, find, null);
    expect(tab.getItem(VISIT_KEY)).not.toContain(editor.name);
    const { web } = openWaves(tab);
    web.goToCompass(null);
    expect(waveArrival(tab, owner, now + minute, true)?.resume?.editor).toEqual(editor);
    web.goToCompass(wave, 35, wave.start);
    const arrival = waveArrival(tab, owner, now + minute, true);
    expect(arrival?.draft).toMatchObject({
      name: editor.name, time: "08:00", instant: wave.start, duration: "35", includeWaves: false,
    });
    expect(arrival?.resume?.editor).not.toHaveProperty("id");
    expect(tab.getItem(REVIEW_KEY)).not.toContain(editor.name);
  });

  it("keeps edited fields local when someone compares again, and accepts a different selection", () => {
    const tab = tabStorage();
    const review = { proposal, name: "Draft chapter", time: "08:30", duration: "40", includeWaves: false };
    prepareVisit(tab, { ...draft, review }, find, null);
    expect(tab.getItem(VISIT_KEY)).not.toContain(review.name);
    const { web } = openWaves(tab);
    web.goToCompass(null);
    expect(waveArrival(tab, owner, now + minute, true)).toMatchObject({ proposal, draft: review });
    web.goToCompass(wave, 40, wave.start);
    expect(waveArrival(tab, owner, now + minute, true)?.draft).toMatchObject({
      name: "Draft chapter", duration: "40", time: "08:00", instant: wave.start, includeWaves: false,
    });
    const other = { ...wave, goal: { ...wave.goal, want: "walk", mine: { label: "A walk" } } };
    web.goToCompass(other, 20, wave.start);
    expect(waveArrival(tab, owner, now + minute, true)?.draft).toBeUndefined();
    expect(waveArrival(tab, owner, now + minute, true)?.proposal?.title).toBe("A walk");
  });

  it("reads an in-progress suggestion and drops malformed fields before rendering them", () => {
    const tab = tabStorage();
    const selected = { ...draft.editor!, selected: true, instant: at("09:30") };
    prepareVisit(tab, { ...draft, editor: selected }, find, null);
    expect(waveArrival(tab, owner, now + minute, false, now)?.resume?.editor).toEqual(selected);
    for (const corrupt of [
      { drafts: null }, { drafts: { task: { text: ["x"], useDate: true } } },
      { drafts: { search: { text: 1 } } }, { origin: 5 }, { editor: { ...selected, id: "42" } },
      { review: { name: "x" } }, { editor: { ...selected, time: "13:90" } },
    ]) {
      tab.setItem(RESUME_KEY, JSON.stringify({ ...draft, ...corrupt }));
      expect(waveArrival(tab, owner, now + minute, false, now)).toBeUndefined();
    }
  });

  it("reopens one exact calendar option on leaving guest sign-in and consumes it only once", () => {
    const tab = tabStorage();
    const { web, clock, localStorage } = openWaves(tab, { guest: true, standalone: true });
    web.goToCompass(wave, 45, wave.start);
    expect(web.takeGuestChoice()).toBeNull();
    web.location.search = "?from=review";
    const selection = web.takeGuestChoice();
    expect(selection).toMatchObject({ start: wave.start, end: wave.start + 45 * minute,
      goal: { mine: { label: "My pages" }, want: "write", dur: 45 } });
    expect(web.compassStart(selection)).toBe(wave.start);
    expect(web.takeGuestChoice()).toBeNull();
    web.goToCompass(wave, 45, wave.start);
    localStorage.setItem("obs_tester_id", "other-account");
    expect(web.takeGuestChoice()).toBeNull();
    localStorage.clear();
    clock.time += VISIT_TTL;
    expect(web.takeGuestChoice()).toBeNull();
  });

  it("can arrive from a signed-out web visit without inheriting any preceding account's draft", () => {
    const tab = tabStorage();
    prepareVisit(tab, draft, find, weekAvailability(date, [plan], []));
    const { web } = openWaves(tab, { guest: true, standalone: true });
    expect(web.VISIT).toBeNull();
    web.goToCompass(wave, 35, wave.start);
    const arrival = waveArrival(tab, "", now + minute, true);
    expect(arrival?.proposal).toEqual(proposal);
    expect(arrival?.resume).toBeUndefined();
    expect(waveArrival(tab, "new-account", now + minute, true)?.proposal).toEqual(proposal);
    web.goToCompass(null);
    expect(waveArrival(tab, "", now + minute, true)).toEqual({ openWaves: true });
  });

  it("leaves the native app and an independent embed in charge of their own calendar", () => {
    for (const settings of [{ native: true }, { hostname: "notcompass.day" }]) {
      const tab = tabStorage();
      prepareVisit(tab, draft, find, weekAvailability(date, [plan], []));
      const { web, urls } = openWaves(tab, settings);
      expect(web.compassBlocks()).toEqual([]);
      expect(web.compassButton(wave, true)).toBe("");
      web.goToCompass(wave, 35, wave.start);
      expect(urls).toEqual([]);
      expect(tab.getItem(REVIEW_KEY)).toBeNull();
    }
  });

  it("discards expired, malformed and wrong-account visits", () => {
    const tab = tabStorage();
    prepareVisit(tab, draft, find, null);
    const { web } = openWaves(tab);
    web.goToCompass(wave, 35, wave.start);
    expect(waveArrival(tab, "another", now + minute, true)).toEqual({ expired: true });
    expect(waveArrival(tab, owner, now + minute + VISIT_TTL, true)).toEqual({ expired: true });
    expect(waveArrival(tab, "another", now + minute, false, draft.sent)).toBeUndefined();
    tab.setItem(REVIEW_KEY, "{");
    expect(waveArrival(tab, owner, now + minute, true)).toEqual({ expired: true });
    for (const invalid of [null, {}, { minutes: 0 }, { minutes: 1.1 }, { minutes: 1441 }, { sourceZone: "bad" },
      { title: "" }, { start: 1 }, { start: wave.start + 1 }, { want: "<!" }, { start: now + 100 * 86400000 }]) {
      expect(proposalFrom(invalid && Object.keys(invalid).length ? { ...proposal, ...invalid } : invalid, now)).toBeUndefined();
    }
  });

  it("offers another gap only for a full, awake session and respects the saved time zone", () => {
    const hours = { zone: "America/Chicago", wake: 7, sleep: 23 };
    const start = Date.parse("2026-12-28T12:00Z");
    expect(nextActivityGap(start, start + 6 * 60 * minute, 40,
      [{ start: start + 80 * minute, end: start + 90 * minute }], "walk", hours)).toBe(start + 90 * minute);
    const evening = Date.parse("2026-12-29T02:30Z");
    expect(nextActivityGap(evening, evening + 90 * minute, 40, [], "run", hours)).toBeNull();
  });
});
