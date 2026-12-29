import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { proposalFrom } from "../artifacts/tides/src/lib/waveVisit";

// Exercise the actual, checked-in browser bundle with a fixed sky and a
// city that may be on a different date than the machine running Vitest.
const dir = join(__dirname, "../artifacts/tides");
const read = (p: string) => readFileSync(join(dir, p), "utf8");
const page = read("static/waves/index.html");
const core = read("static/waves/core.js");
const { P, Sky, Q, RULES } = vm.runInThisContext(
  "(function () {\n" + core + "\nreturn {P: StarswellPlan, Sky, Q: WaveSearch, RULES}; })()"
);
const now = new Date("2026-12-24T16:42:00Z");
const tz = "America/Chicago";
const city = { lat: 30.27, lon: -97.74, tz, wake: 7, sleep: 22.5, now };
const friday = (h: number) => Sky.localAt(now, tz, 24 + h);
const minutes = 60000;
const training = { ...city, want: "move", act: "train-hard", minutes: 60, from: friday(7), to: friday(22.5) };
const at = (h: number, m: number) => +friday(h) + minutes * m;
type Wave = { start: Date; end: Date; score: number; why: string[]; reason: string; tier: string; highlight: boolean; planet: string; kind: string };
const waves = (o: object) => P.findWaves({ ...training, ...o }).waves as Wave[];

describe("One-off searches", () => {
  it("ships the search code and keeps the activity picker in sync with the shared rule table", () => {
    expect(page).toContain('id="find-text"');
    expect(page).toContain("Choose an activity to see smaller waves too.");
    expect(page).not.toMatch(/free trial|start (your|a) trial/i);
    const rev = page.match(/name="astrowaves-build" content="Web ([a-f0-9]+)"/)?.[1];
    expect(rev).toBeTruthy();
    expect(page).toContain('src="./core.js?v=' + rev + '"');
    for (const f of ["plan.js", "engine.js", "search.js"]) {
      expect(core.includes(read("astrowaves/" + f).split("\nif (typeof module")[0]!.trim())).toBe(true);
    }
    const keys = RULES.acts.map((x: { key: string }) => x.key).sort();
    expect(Q.activities.map((x: { act: string }) => x.act).sort()).toEqual(keys);
    for (const { act, name, want } of Q.activities) {
      expect(P.GOALS[want]).toBeTruthy();
      expect(P.actFor(want, act)).toBe(act);
      expect(Q.read(name, city).activity?.act, name).toBe(act);
    }
  });

  it.each([
    ["Training on Friday", "train-hard"], ["work out", "train-hard"],
    ["Walking the dog", "gentle-movement"], ["Yoga after work", "gentle-movement"],
    ["Train for a marathon", "endurance"], ["Fix my bike", "repair"],
    ["Rehearse a talk", "teach-present"], ["Practice piano", "creative-practice"],
    ["Write a talk", "first-draft"], ["Edit my newsletter", "edit-revise"],
    ["Send my newsletter", "publish"], ["Send an email", "admin-errands"],
    ["Call my sister", "call-family"], ["See friends on Fri", "see-friends"],
    ["Talk to my boss about a raise", "negotiate"], ["Host a dinner party", "host"],
    ["Learn Spanish", "learn-skill"], ["A hard conversation", "hard-conversation"],
    ["Do a tarot reading", "divination"], ["Book a flight", "admin-errands"],
    ["A first date", "first-date"], ["Take a nap", "deep-rest"],
    ["Catch the train", undefined], ["Friday morning", undefined], ["Xyzzypop", undefined],
  ])("routes %s using the words for the activity", (text, act) => {
    expect(Q.read(text, city).activity?.act).toBe(act);
  });

  it.each([
    ["Call my sister Friday between 2 and 5 pm", "Call my sister", [14, 17], null],
    ["Call my sister after 2pm and before 5:30 pm on Friday", "Call my sister", [14, 17.5], null],
    ["Rehearse a talk Friday from 7 to 10 am", "Rehearse a talk", [7, 10], null],
    ["Rehearse a talk Friday morning for 45 minutes", "Rehearse a talk", [7, 12], 45],
    ["See friends Fri before noon", "See friends", [7, 12], null],
    ["Talk about a raise tomorrow from 11:30 am to 2 pm", "Talk about a raise", [11.5, 14], null],
    ["Write for an hour on Dec 25, 2026 after work", "Write", [17, 22.5], 60],
    ["Practice piano 12/25 from 14:00 to 17:00", "Practice piano", [14, 17], null],
    ["Training 2026-12-25 for 1.5 hours", "Training", undefined, 90],
    ["Train Friday morning between 7 and 10 am", "Train", [7, 10], null],
    ["Call Friday 12/25 from 2 to 5 pm", "Call", [14, 17], null],
    ["Practice guitar for a half hour tomorrow night", "Practice guitar", [17, 22.5], 30],
  ])("extracts the local window from %s", (text, label, range, duration) => {
    expect(Q.read(text, city)).toMatchObject({ day: "2026-12-25", label, minutes: duration, range, invalid: null });
  });

  it("rejects invalid dates, reversed hours and impossible durations", () => {
    for (const text of ["Paint Dec 32", "Paint Feb 31", "Paint 2025-12-31", "Paint 02/14/2027"]) {
      expect(Q.read(text, city).invalid).toBe("date");
    }
    expect(Q.read("Walk between 5 pm and 3 pm", city).invalid).toBe("time");
    expect(Q.read("Walk at 25:00", city).invalid).toBe("time");
    expect(Q.read("Walk at 5:75 pm", city).invalid).toBe("time");
    expect(Q.read("Walk for 0 minutes", city).invalid).toBe("duration");
    expect(Q.read("Walk for 25 hours", city).invalid).toBe("duration");
  });

  it("interprets the weekday in the chosen city across New Year and a clock change", () => {
    const late = new Date("2026-12-31T21:10:00Z");
    expect(Q.read("Walk tomorrow", { ...city, now: late }).day).toBe("2027-01-01");
    expect(Q.read("Walk tomorrow", { ...city, now: late, tz: "Asia/Kolkata" }).day).toBe("2027-01-02");
    expect(Q.read("Walk next Friday", { ...city, now: late, tz: "Asia/Kolkata" }).day).toBe("2027-01-08");
    expect(Q.read("Write Jan 3", { ...city, now: late }).day).toBe("2027-01-03");
    const march = new Date("2027-03-13T18:00:00Z");
    const next = Q.read("Walk Sunday morning", { ...city, now: march });
    expect(Q.onDate(next.day, march, tz, 7).toISOString()).toBe("2027-03-14T12:00:00.000Z");
  });
});

describe("Exploring waves without changing the daily plan", () => {
  it("shows the sub-threshold Sun crossing, keeps the real shortlist and does not turn a Moon sign into hourly starts", () => {
    const options = { ...city, goals: [{ want: "move", times: 1, per: "day" }] };
    const before = P.plan(options).goals[0];
    const all = waves({});
    const solar = all.find(w => +w.start === at(12, 32));
    expect(solar).toMatchObject({ tier: "small", planet: "Sun", why: ["Sun on the Midheaven", "Sun hour", "Aries rising"] });
    expect(solar?.score).toBeCloseTo(2.97);
    expect(all.filter(w => w.highlight).map(w => +w.start)).toEqual([at(17, 37)]);
    expect(all.length).toBeGreaterThan(3);
    expect(all.some(w => w.reason === "Moon in Leo")).toBe(false);
    expect(new Set(all.map(w => +w.start)).size).toBe(all.length);
    for (const w of all) {
      expect(w.score).toBeGreaterThan(0);
      expect(+w.start % minutes).toEqual(0);
      expect(+w.end - +w.start).toBe(60 * minutes);
      expect(+w.end).toBeLessThanOrEqual(+friday(20.5));
    }
    const after = P.plan(options).goals[0];
    expect(after.windows).toEqual(before.windows);
    expect(after.minor).toEqual(before.minor);
    expect(after.windows.some((w: Wave) => Math.floor(+w.start / minutes) === at(12, 32) / minutes)).toBe(false);
  });

  it("uses the requested profile, including in narrow searches", () => {
    const talk = waves({ want: "focus", act: "teach-present", minutes: 45, to: friday(10) });
    expect(talk.find(w => +w.start === at(7, 12))?.reason).toBe("Mercury rising");
    const call = waves({ want: "connect", act: "call-family", minutes: 30, from: friday(14), to: friday(17) });
    expect(call.find(w => w.highlight)?.start.getTime()).toBe(at(14, 20));
    expect(call.every(w => +w.start >= +friday(14) && +w.end <= +friday(17))).toBe(true);
    const publish = waves({ want: "write", act: "publish", minutes: 15 });
    expect(publish.map(w => w.reason)).not.toEqual(waves({ want: "write", act: "first-draft", minutes: 15 }).map(w => w.reason));
  });

  it("handles calendar conflicts for the whole session, leaving free and adjacent events open", () => {
    const meeting = { start: friday(13), end: friday(13.5), title: "Busy" };
    const busy = [meeting, { start: friday(11), end: friday(12) }];
    const blocked = waves({ busy });
    expect(blocked.some(w => +w.start === at(12, 32))).toBe(false);
    expect(blocked.every(w => busy.every(b => +b.end <= +w.start || +b.start >= +w.end))).toBe(true);
    const open = waves({ busy: [{ ...meeting, free: true }, { start: at(13, 32), end: at(14, 30) }] });
    expect(open.some(w => +w.start === at(12, 32))).toBe(true);
    expect(P.findWaves({ ...training, busy: [{ start: friday(6), end: friday(23) }] })).toMatchObject({ waves: [], note: "busy" });
    expect(P.findWaves({ ...training, to: friday(7.5) })).toMatchObject({ waves: [], note: "too-short" });
  });

  it("scans a selected date beyond the first week without returning this week's peaks", () => {
    const from = Sky.localAt(now, tz, 23 * 24 + 7), to = Sky.localAt(now, tz, 23 * 24 + 20);
    const later = waves({ from, to, want: "focus", act: "teach-present", minutes: 30 });
    expect(later.length).toBeGreaterThan(0);
    expect(later.every(w => +w.start >= +from && +w.end <= +to)).toBe(true);
  });
});

// Keep the actual browser handlers for the finder, export and handoff.
// Only the dialog's DOM, the clock and the receiving tab are stand-ins.
function browser() {
  const take = (from: string, to: string) => {
    const start = page.indexOf(from), end = page.indexOf(to, start);
    if (start < 0 || end <= start) throw Error("Missing app section " + from);
    return page.slice(start, end) + "\n";
  };
  const fields: Record<string, any> = {};
  const storage = new Map<string, string>();
  const urls: string[] = [];
  let html = "";
  const S = { loc: { ...city, city: "Austin" }, words: {}, wake: city.wake, sleep: city.sleep, glyphs: true,
    goals: [{ want: "move", label: "Private saved label", flavor: "steady" }], done: [], saved: [] };
  const web = vm.createContext({
    P, Sky, WaveSearch: Q, S, COMPASS_WEB: true, HOST: null, Journal: null, VISIT: null, BUSY: [],
    Date: class extends Date {
      constructor(date: any = now.getTime()) { super(date); }
      static now() { return now.getTime(); }
    },
    GL: { Sun: "☉", Mars: "♂", Moon: "☽" }, V: "",
    document: { getElementById(id: string) {
      return fields[id] ??= { setAttribute(k: string, value: string) { this[k] = value; } };
    } },
    layer: { querySelectorAll() { return []; } },
    sheet(s: string) { html = s; },
    calendarPaused: () => false, natal: () => null, compassOwner: () => "tester",
    sessionStorage: { setItem(k: string, v: string) { storage.set(k, v); } },
    location: { hostname: "compass.day", assign(url: string) { urls.push(url); } },
    whyLine: (reason: string) => reason, pn: (p: string) => ["Sun", "Moon"].includes(p) ? "the " + p : p,
  });
  vm.runInContext(take("var tz = function", "function isArtifact()") +
    take("function compassCalendar()", "function compassBookings(") +
    take("function compassStart(", "function takeGuestChoice(") +
    take("function timingActions(", "function durationPicker(") +
    take("var FIND =", "var GS =") + take("function icsText(", "function addToCalendar("), web);
  return { web, fields, storage, urls, S, html: () => html };
}
describe("Web finder, calendar and Compass", () => {
  it("keeps a typed one-off separate, exports the selected minute, and sends only the selected activity on review", () => {
    const { web, fields, html, storage, urls, S } = browser();
    const before = JSON.stringify(S);
    web.findSheet();
    web.readSearch("Training Friday for an hour");
    web.findSheet();
    expect(html()).toContain('value="act:train-hard" selected');
    expect(html()).toContain('value="2026-12-25"');
    expect(html()).not.toContain('value="saved:move" selected');
    web.findResults();
    expect(html()).toContain("All waves");
    expect(html()).toContain("Highlights (1)");
    expect(fields["find-detail"].innerHTML).toContain("Mars hour");
    expect(fields["find-detail"].innerHTML).toContain("at sunset");
    const result = web.FIND.result;
    const i = result.rows.findIndex((w: Wave) => +w.start === at(12, 32));
    web.chooseWave(i);
    const w = result.rows[i];
    expect(fields["find-detail"].innerHTML).toContain("Sun at its highest");
    expect(fields["find-detail"].innerHTML).toContain("Smaller wave");
    expect(fields["find-detail"].innerHTML).toContain("2.97 points");
    expect(fields["find-detail"].innerHTML).toContain("Mars more weight than the Sun");
    expect(fields["find-plot"]["aria-valuetext"]).toContain("12:32 pm");
    expect(web.FOUND[w.id]).toBe(w);
    const event = web.icsEvent(w, w.goal.dur, 10);
    expect(event).toContain("DTSTART:20261225T183200Z\r\nDTEND:20261225T193200Z");
    expect(event).toContain("SUMMARY:Training · Brighten");
    expect(event).not.toMatch(/Private saved label|gym clothes|Friday for/);
    expect(storage.size).toBe(0);
    expect(JSON.stringify(S)).toBe(before);
    web.goToCompass(w, w.goal.dur, web.compassStart(w));
    expect(urls).toEqual(["/?from=astrowaves"]);
    const review = JSON.parse(storage.get("compass:astrowaves:review")!);
    expect(proposalFrom(review.proposal, +now)).toMatchObject({ title: "Training", minutes: 60, oneOff: true,
      start: at(12, 32), sourceZone: tz, step: "", reason: "Sun on the Midheaven" });
    result.showAll = false;
    web.showSearch();
    expect(result.rows.length).toBe(1);
    expect(fields["find-detail"].innerHTML).toContain("5:37 pm");
    expect(html()).not.toContain("12:32 pm");
    expect(JSON.stringify(S)).toBe(before);
  });

  it("requires an activity for an unfamiliar phrase and escapes the label on screen", () => {
    const { web, html } = browser();
    web.findSheet();
    web.readSearch('Flibbertigibbet <img src=x> Friday between 2 and 5 pm');
    web.findSheet();
    expect(html()).toContain('data-act="find-go" disabled');
    expect(html()).not.toContain("<img");
    Object.assign(web.FIND, { confirmed: true, want: "connect", act: "call-family" });
    web.findResults();
    expect(html()).toContain("Flibbertigibbet &lt;img src=x&gt;");
    expect(html()).not.toContain("<img");
    expect(web.findGoal()).toMatchObject({ label: "Flibbertigibbet <img src=x>", oneOff: true, flavor: "call-family" });
  });

  it("respects the saved preference when expressly chosen and keeps the one-off duration editable", () => {
    const { web, S } = browser();
    web.findSheet();
    expect(web.findGoal()).toBe(S.goals[0]);
    expect(web.actOf(web.findGoal())).toBe("endurance");
    web.readSearch("Rehearse a talk Friday morning for 35 minutes");
    expect(web.findMinutes()).toBe(35);
    expect(web.actOf(web.findGoal())).toBe("teach-present");
    web.readSearch("Rehearse a talk");
    expect(web.findMinutes()).toBe(45);
    expect(web.findRange()).toEqual([7, 22.5]);
    expect(web.FIND.day).toBe("2026-12-24");
  });

  it("applies the chosen hours each day of a week and keeps smaller waves available on each date", () => {
    const { web, html } = browser();
    web.findSheet();
    web.readSearch("Call my sister next week between 2 and 5 pm");
    expect(web.FIND.when).toBe("nextweek");
    web.findResults();
    const r = web.FIND.result;
    expect(Q.iso(r.win[2], tz)).toBe("2026-12-28");
    expect(Q.iso(r.win[3], tz)).toBe("2027-01-04");
    expect(r.waves.length).toBeGreaterThan(1);
    expect(new Set(r.waves.map((w: Wave) => Q.iso(w.start, tz))).size).toBeGreaterThan(1);
    for (const w of r.waves) {
      expect(+w.start).toBeGreaterThanOrEqual(+Sky.localAt(w.start, tz, 14));
      expect(+w.end).toBeLessThanOrEqual(+Sky.localAt(w.start, tz, 17));
    }
    expect(html()).toContain("Choose a day");
    expect(html()).not.toContain("NaN");
  });

  it("requires a real activity in a guest search and doesn't invent a wave during wind-down", () => {
    const { web, S, html } = browser();
    S.goals.length = 0;
    web.findSheet();
    expect(html()).toContain('data-act="find-go" disabled');
    web.readSearch("Hard training Friday from 9 to 10 pm");
    web.findResults();
    expect(web.FIND.result.waves).toEqual([]);
    expect(html()).toContain("Try the whole day");
    expect(html()).not.toMatch(/Download calendar file|NaN|undefined/);
    expect(S.goals).toEqual([]);
  });
});
