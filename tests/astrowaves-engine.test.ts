/**
 * Astrowaves engine: real weeks for real kinds of people.
 *
 * The week of Monday Dec 7, 2026 is fixed, so nothing here reads the live sky. Each person has a city,
 * waking hours, two intentions and a calendar. These checks came out of the 2026-12-02 case study
 * ("How the engine does with ten real weeks"), which found strong waves inside calendar events, the same
 * crossing marked strong every day, and planetary-hour waves starting before the person was up.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "artifacts/tides/astrowaves");
// astronomy-engine is a dependency of the api-server package; the browser bundle carries its own copy.
const Astronomy = createRequire(path.join(ROOT, "artifacts/api-server/package.json"))("astronomy-engine");

type Wave = { start: Date; end: Date; at: Date; kind: string; planet: string; angle: string | null; natal: boolean; tier: string; clash: string | null; why: string[] };
type Busy = { title: string; start: Date; end: Date };
let P: any, Sky: any;

beforeAll(() => {
  const rules = JSON.parse(fs.readFileSync(path.join(DIR, "rules.json"), "utf8"));
  const src = ["sky.js", "rulebook.js", "engine.js", "core.js", "plan.js"].map((f) => fs.readFileSync(path.join(DIR, f), "utf8")).join("\n");
  // Same realm as the test (astronomy-engine checks `instanceof Date`), but its own function scope, so
  // the browser files' top-level vars don't leak into the worker's globals.
  const load = vm.runInThisContext("(function (Astronomy, RULES, MODES, DOC, module) {\n" + src + "\n;return { P: StarswellPlan, Sky: Sky };\n})");
  const out = load(Astronomy, { acts: rules.acts, pis: rules.pis },
    JSON.parse(fs.readFileSync(path.join(DIR, "modes.json"), "utf8")),
    JSON.parse(fs.readFileSync(path.join(DIR, "doctrine.json"), "utf8")), undefined);
  P = out.P; Sky = out.Sky;
});

// Local wall-clock time in a zone, as a Date.
function local(tz: string, d: number, h: number): Date {
  const guess = Date.UTC(2026, 11, d, Math.floor(h), Math.round((h % 1) * 60));
  return new Date(guess - Sky.offsetMin(new Date(guess), tz) * 60000);
}
function hourIn(t: Date, tz: string): number {
  const [hh, mm] = new Date(t).toLocaleTimeString("en-US", { timeZone: tz, hour12: false, hour: "2-digit", minute: "2-digit" }).split(":").map(Number);
  return (hh % 24) + mm / 60;
}
const awake = (h: number, wake: number, sleep: number) => (sleep > 24 ? h >= wake || h < sleep - 24 : h >= wake && h < sleep);
// [day of December, start hour, end hour, title]; an end past 24 runs into the next day.
const events = (tz: string, list: [number, number, number, string][]): Busy[] =>
  list.map(([d, a, b, title]) => ({ title, start: local(tz, d, a), end: b > 24 ? local(tz, d + 1, b - 24) : local(tz, d, b) }));
const weekdays = [7, 8, 9, 10, 11];

const PEOPLE = [
  { id: "dev", lat: 41.88, lon: -87.63, tz: "America/Chicago", wake: 5, sleep: 21.5,
    goals: [{ want: "rest", flavor: "soften", times: 4 }, { want: "connect", flavor: "home", times: 2 }],
    busy: (tz: string) => events(tz, [...weekdays.map((d) => [d, 6, 18.5, "Hospital"] as [number, number, number, string]), [12, 6, 24, "On call"], [13, 0, 9, "On call"]]) },
  { id: "rosa", lat: 29.42, lon: -98.49, tz: "America/Chicago", wake: 6, sleep: 22,
    goals: [{ want: "meditate", flavor: "soft", times: 5 }, { want: "partner", flavor: "tender", times: 1 }],
    busy: (tz: string) => events(tz, [...weekdays.map((d) => [d, 7.25, 8, "Drop-off"] as [number, number, number, string]), ...weekdays.map((d) => [d, 15, 16, "Pickup"] as [number, number, number, string]), [7, 9, 13, "Work"], [9, 9, 13, "Work"], [11, 9, 13, "Work"], [13, 10, 12, "Church"]]) },
  { id: "jules", lat: 45.52, lon: -122.68, tz: "America/Los_Angeles", wake: 7.5, sleep: 23.5, birth: "1988-01-14T15:30:00Z",
    goals: [{ want: "focus", flavor: "learning", times: 4 }, { want: "write", times: 3 }],
    busy: (tz: string) => events(tz, [[7, 10, 11, "Reading"], [7, 13, 14, "Reading"], [8, 11, 12, "Reading"], [9, 10, 11, "Reading"], [10, 16, 17, "Reading"], [11, 10, 12, "Consult"]]) },
  { id: "sam", lat: 40.71, lon: -74.01, tz: "America/New_York", wake: 6.5, sleep: 23,
    goals: [{ want: "focus", flavor: "heads-down", times: 5 }, { want: "move", flavor: "fire", times: 3 }],
    busy: (tz: string) => events(tz, [...weekdays.map((d) => [d, 10, 12, "Meetings"] as [number, number, number, string]), ...weekdays.map((d) => [d, 14, 16, "Meetings"] as [number, number, number, string])]) },
  { id: "priya", lat: 29.76, lon: -95.37, tz: "America/Chicago", wake: 15, sleep: 31,
    goals: [{ want: "move", flavor: "easy", times: 3 }, { want: "rest", flavor: "alone", times: 3 }],
    busy: (tz: string) => events(tz, [[7, 19, 31, "Night shift"], [8, 19, 31, "Night shift"], [10, 19, 31, "Night shift"]]) },
  { id: "lena", lat: 51.51, lon: -0.13, tz: "Europe/London", wake: 7, sleep: 23,
    goals: [{ want: "focus", flavor: "big-picture", times: 3 }, { want: "meditate", flavor: "still", times: 4 }],
    busy: (tz: string) => events(tz, [...weekdays.map((d) => [d, 9, 10, "Lab meeting"] as [number, number, number, string]), [8, 13, 17, "Teaching"], [10, 13, 17, "Teaching"]]) },
];

function run(p: (typeof PEOPLE)[number], withCalendar = true) {
  const now = local(p.tz, 7, 6);
  const natal = p.birth ? P.natalPositions(p.birth) : null;
  return P.plan({
    now, lat: p.lat, lon: p.lon, tz: p.tz, wake: p.wake, sleep: p.sleep, max: natal ? 12 : 2, natal,
    busy: withCalendar ? p.busy(p.tz) : undefined,
    goals: p.goals.map((g) => ({ want: g.want, act: P.actFor(g.want, g.flavor), times: g.times, per: "week" })),
  });
}

describe("Astrowaves plan, one real week per person", () => {
  const plans: Record<string, any> = {};
  beforeAll(() => { for (const p of PEOPLE) plans[p.id] = run(p); }, 120_000);

  it("never marks a wave strong when the calendar already holds it", () => {
    for (const p of PEOPLE) {
      const busy = p.busy(p.tz);
      for (const g of plans[p.id].goals) {
        const dur = P.GOALS[g.want].dur;
        for (const w of g.windows as Wave[]) {
          if (w.tier !== "strong") continue;
          const a = +new Date(w.at || w.start), b = a + dur * 60000;
          const hit = busy.find((e) => +e.start < b && +e.end > a);
          expect(hit, `${p.id} ${g.want} strong at ${new Date(a).toISOString()} overlaps ${hit && hit.title}`).toBeUndefined();
        }
      }
    }
  });

  it("still lists waves the calendar holds, and names what holds them", () => {
    const dev = plans.dev.goals.flatMap((g: any) => g.windows as Wave[]);
    const held = dev.filter((w) => w.clash);
    expect(held.length).toBeGreaterThan(0);
    expect(held.every((w) => w.tier !== "strong")).toBe(true);
    expect(held.some((w) => w.clash === "Hospital")).toBe(true);
  });

  it("starts every wave inside waking hours, including planetary-hour waves and an overnight schedule", () => {
    for (const p of PEOPLE) for (const g of plans[p.id].goals) for (const w of g.windows as Wave[]) {
      const h = hourIn(new Date(w.at || w.start), p.tz);
      expect(awake(h, p.wake, p.sleep), `${p.id} ${g.want} ${w.kind} wave at ${h.toFixed(2)}h`).toBe(true);
    }
  });

  it("marks the same planet on the same angle strong at most twice a week", () => {
    for (const p of PEOPLE) for (const g of plans[p.id].goals) {
      const n: Record<string, number> = {};
      for (const w of g.windows as Wave[]) if (w.tier === "strong" && w.kind !== "hour") {
        const k = (w.natal ? "natal " : "") + w.planet + " " + w.angle;
        n[k] = (n[k] || 0) + 1;
      }
      for (const [k, v] of Object.entries(n)) expect(v, `${p.id} ${g.want}: ${k}`).toBeLessThanOrEqual(2);
    }
  });

  it("keeps at most one strong wave a day per intention", () => {
    for (const p of PEOPLE) for (const g of plans[p.id].goals) {
      const days = (g.windows as Wave[]).filter((w) => w.tier === "strong").map((w) => new Date(w.start).toLocaleDateString("en-US", { timeZone: p.tz }));
      expect(new Set(days).size).toBe(days.length);
    }
  });

  it("treats an unread calendar as no conflict", () => {
    const plain = run(PEOPLE[0], false);
    const all = plain.goals.flatMap((g: any) => g.windows as Wave[]);
    expect(all.every((w) => w.clash === null)).toBe(true);
    expect(all.some((w) => w.tier === "strong")).toBe(true);
  }, 30_000);

  it("shows a planet the intention uses, never an unrelated hour's ruler", () => {
    // An hour ruler the activity names (meditation keeps Saturn's hours) shows up in the reasons as "Saturn hour".
    // 2026-12-04, on device: a gym wave in Austin wore Mercury and the word "Think" because the planetary hour was Mercury's.
    for (const p of PEOPLE) for (const g of p.goals) {
      const own = Object.keys(P.ACTS_PLANETS(P.actFor(g.want, g.flavor)));
      expect(own.length).toBeGreaterThan(0);
      const goal = plans[p.id].goals.find((x: any) => x.want === g.want);
      for (const w of goal.windows as Wave[]) if (!w.natal && !w.why.includes(`${w.planet} hour`)) expect(own, `${p.id} ${g.want} ${w.kind} wave wears ${w.planet}`).toContain(w.planet);
    }
  });

  it("uses one name per angle in the reasons", () => {
    for (const p of PEOPLE) for (const g of plans[p.id].goals) for (const w of g.windows as Wave[]) {
      for (const r of w.why) expect(r).not.toMatch(/ on the MC$|Descendant|Ascendant|Moon conjunction /);
    }
  });
});

describe("Reading someone's own words", () => {
  // 2026-12-06, on device: "Meditation, working out, and making art" was saved as one meditation goal.
  it("splits a list of different activities into one intention each", () => {
    expect(P.split("Meditation, working out, and making art").map((x: any) => x.want)).toEqual(["meditate", "move", "create"]);
    expect(P.split("gym & calling my mom").map((x: any) => x.want)).toEqual(["move", "connect"]);
  });
  it("leaves one activity alone, even when its words have an and in them", () => {
    expect(P.split("getting to the gym")).toEqual([]);
    expect(P.split("quiet time to pray and breathe")).toEqual([]);
    expect(P.split("lifting weights and cardio")).toEqual([]);
  });
});

describe("One best time: a wave only names crossings from its own hour", () => {
  it("never says \"Sun setting\" or \"Sun rising\" on an hour wave far from the real sunset or sunrise", () => {
    // The fresh review on 2026-12-13 found "Sun setting" on a 6:40 pm gym wave in Austin, an hour after sunset:
    // the hour wave had inherited the reason from a longer window. Checked against astronomy-engine.
    const o = { lat: 30.27, lon: -97.74, tz: "America/Chicago", wake: 7, sleep: 22.5, now: local("America/Chicago", 13, 11) };
    const obs = new Astronomy.Observer(o.lat, o.lon, 0);
    let checked = 0;
    for (const want of ["move", "meditate", "create"]) {
      const p = P.plan({ ...o, goals: [{ want, act: P.actFor(want, null), times: 1, per: "day" }] });
      for (const w of p.goals[0].windows as Wave[]) {
        if (w.kind !== "hour") continue;
        for (const r of w.why) {
          const m = r.match(/^Sun (rising|setting)$/);
          if (!m) continue;
          const dir = m[1] === "rising" ? +1 : -1;
          const t = Astronomy.SearchRiseSet(Astronomy.Body.Sun, obs, dir, new Date(+new Date(w.start) - 3 * 3600e3), 1).date;
          const s = +new Date(w.start) - 20 * 60000, e = +new Date(w.end) + 20 * 60000;
          expect(+t >= s && +t <= e, `${want} ${r} at ${new Date(w.start).toISOString()}`).toBe(true);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("Charlie's notes, 2026-12-08", () => {
  const base = { lat: 30.27, lon: -97.74, tz: "America/Chicago", wake: 7, sleep: 22.5 };
  let o: any;
  beforeAll(() => { o = { ...base, now: local("America/Chicago", 8, 8) }; });
  it("does not make the New Moon a training wave", () => {
    const p = P.plan({ ...o, goals: [{ want: "move", act: P.actFor("move", "fire"), times: 1, per: "day" }] });
    const w = p.goals[0].windows as Wave[];
    expect(w.some((x) => x.why.some((r) => /Moon (meets|conjunct) (the )?Sun/.test(r)))).toBe(false);
  });
  it("suggests everyday things around the New Moon, in the Moon's sign", () => {
    const nm = P.moonMeetings(o, 2).find((m: any) => m.newMoon);
    expect(nm.sign).toBe("Sagittarius");
    expect(nm.does[0]).toBe("setting an intention");
    expect(nm.does).toContain("studying");
    expect(nm.does.join(" ")).not.toMatch(/train|teach|present/);
  });
  it("lets an event marked free leave a wave open", () => {
    const g = [{ want: "meditate", act: P.actFor("meditate", "soft"), times: 3, per: "week" }];
    const first = (P.plan({ ...o, goals: g }).goals[0].windows as Wave[])[0];
    const at = +new Date(first.at || first.start), ev = { title: "Coffee", start: new Date(at - 600000), end: new Date(at + 3600000) };
    const inside = (w: Wave) => +new Date(w.at || w.start) >= +ev.start && +new Date(w.at || w.start) < +ev.end;
    // Marked busy: nothing inside the event is offered as open.
    expect((P.plan({ ...o, goals: g, busy: [ev] }).goals[0].windows as Wave[]).filter(inside).every((w) => w.clash === "Coffee")).toBe(true);
    // Marked free: the same wave stays, open.
    const free = P.plan({ ...o, goals: g, busy: [{ ...ev, free: true }] }).goals[0].windows as Wave[];
    expect(free.find((w) => +new Date(w.start) === +new Date(first.start))?.clash).toBeNull();
  });
  it("names a moment by an angle crossing only within 10 degrees (40 minutes)", () => {
    // Venus reaches the Midheaven in Austin at about 9:25 am on Dec 8.
    expect(P.moment({ ...o, at: local("America/Chicago", 8, 8.5) }).head?.planet).not.toBe("Venus");
    expect(P.moment({ ...o, at: local("America/Chicago", 8, 9.3) }).head?.planet).toBe("Venus");
  });
});

describe("Find a time", () => {
  it("checks the full activity before bed and preserves two hours of wind-down for exercise", () => {
    const tz = "America/Chicago";
    const query = (hour: number, want: string) => P.findTime({
      now: local(tz, 8, 6), tz, lat: 30.27, lon: -97.74, wake: 7, sleep: 23, minutes: 45, want,
      from: local(tz, 8, hour), to: local(tz, 9, 0),
    });
    expect(query(22.5, "write")).toMatchObject({ picks: [], note: "asleep" });
    expect(query(20.75, "move")).toMatchObject({ picks: [], note: "asleep" });
    const edge = query(20.25, "move");
    expect(edge.picks.map((p: { end: Date }) => +p.end)).toEqual([+local(tz, 8, 21)]);
  });

  it("uses civil day boundaries for a week containing either clock change", () => {
    const tz = "America/Chicago";
    for (const [date, length, nextMorning] of [
      ["2026-03-08", 23, "2026-03-09T12:00:00.000Z"],
      ["2026-11-01", 25, "2026-11-02T13:00:00.000Z"],
    ] as const) {
      const sameDay = new Date(date + "T12:00:00Z");
      const midnight = Sky.localAt(sameDay, tz, 0);
      const tomorrow = Sky.localAt(sameDay, tz, 24);
      expect(+tomorrow - +midnight).toBe(length * 3_600_000);
      expect(hourIn(midnight, tz)).toBe(0);
      expect(hourIn(tomorrow, tz)).toBe(0);
      expect(Sky.localAt(sameDay, tz, 31).toISOString()).toBe(nextMorning);
      const events = P.findTime({ tz, lat: 30.27, lon: -97.74, wake: 7, sleep: 23, minutes: 35, want: "write",
        now: midnight, from: Sky.localAt(sameDay, tz, 22.75), to: Sky.localAt(sameDay, tz, 31 + 35 / 60) });
      expect(events.picks.map((e: { start: Date }) => e.start.toISOString())).toEqual([nextMorning]);
    }
  });

  it("respects a later bedtime and notices a crossed rest period between two waking endpoints", () => {
    const fits = (start: number, end: number) => P.fitsSession("write", start, end, "UTC", 8, 25.5);
    const hour = 3_600_000;
    expect(fits(23 * hour, 25.5 * hour)).toBe(true);
    expect(fits(24 * hour, 25.5 * hour + 60_000)).toBe(false);
    expect(fits(23 * hour, 33 * hour)).toBe(false);
  });
  it("never offers a time inside the calendar", () => {
    const p = PEOPLE.find((x) => x.id === "lena")!;
    const busy = p.busy(p.tz);
    const r = P.findTime({ now: local(p.tz, 7, 6), lat: p.lat, lon: p.lon, tz: p.tz, wake: p.wake, sleep: p.sleep, want: "meditate", minutes: 20, from: local(p.tz, 8, 7), to: local(p.tz, 8, 13), busy });
    expect(r.picks.length).toBeGreaterThan(0);
    expect(r.skipped.busy).toBeGreaterThan(0);
    for (const c of r.picks) expect(busy.some((e) => +e.start < +new Date(c.end) && +e.end > +new Date(c.start))).toBe(false);
  }, 30_000);
});

describe("The sky underneath", () => {
  it("times the New Moon of Dec 8 within three minutes of astronomy-engine's own search", () => {
    const meet = P.moonMeetings({ now: local("America/Chicago", 7, 6) }, 8).find((m: any) => m.newMoon);
    const ref = Astronomy.SearchMoonPhase(0, new Date("2026-12-07T00:00:00Z"), 10).date;
    expect(Math.abs(+new Date(meet.at) - +ref)).toBeLessThan(3 * 60000);
  });

  it("finds the week's sky: the Full Moon within two minutes, and the aspects of Dec 9", () => {
    const ev = P.skyEvents({ now: new Date("2026-12-08T06:00:00Z") }, 24);
    const full = ev.find((e: any) => e.type === "phase" && e.phase === "full");
    const ref = Astronomy.SearchMoonPhase(180, new Date("2026-12-08T00:00:00Z"), 30).date;
    expect(Math.abs(+full.at - +ref)).toBeLessThan(2 * 60000);
    const dec9 = ev.filter((e: any) => e.type === "aspect" && e.at.toISOString().slice(0, 10) === "2026-12-09").map((e: any) => e.a + " " + e.aspect + " " + e.b);
    expect(dec9).toEqual(["Mercury square Mars", "Venus square Pluto"]);
    expect(ev.find((e: any) => e.type === "ingress" && e.body === "Sun")?.sign).toBe("Capricorn");
  });

  it("starts Monday's planetary hours in Austin with the Moon at sunrise", () => {
    const hrs = Sky.scan(30.27, -97.74, "America/Chicago", new Date("2026-12-07T06:00:00Z")).hours;
    const sunrise = Astronomy.SearchRiseSet("Sun", new Astronomy.Observer(30.27, -97.74, 0), +1, new Date("2026-12-07T06:00:00Z"), 1).date;
    const first = hrs.find((h: any) => Math.abs(+new Date(h.start) - +sunrise) < 2 * 60000);
    expect(first && first.planet).toBe("Moon");
  });
});
