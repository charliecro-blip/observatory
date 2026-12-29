import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

// Exercise the checked-in assets, including the same VM functions the web
// application uses. Times below belong to Austin, whatever the host zone.
const read = (name: string) => readFileSync(join(__dirname, "../artifacts/tides/static/waves", name), "utf8");
const page = read("index.html");
const { P, Sky, Q, WaveChart } = vm.runInThisContext(
  "(function () {\n" + read("core.js") + "\nreturn {P: StarswellPlan, Sky, Q: WaveSearch, WaveChart}; })()"
);
const minute = 60_000;
const at = new Date("2027-02-26T12:06:00Z");
const city = { lat: 30.27, lon: -97.74, tz: "America/Chicago" };
const birth = { utc: "2001-01-01T18:00:00.000Z", time: "12:00" };
const chart = P.natalPositions(birth.utc);
type Row = { want: string; score: number; why: string[]; warn: string[];
  natal?: boolean; chartHits?: { planet: string; angle: string; role: string; at: number }[] };
const options = { ...city, now: at, wake: 6, sleep: 23, acts: { write: "publish" } };
const write = (x: { ranked: Row[] }) => x.ranked.find(row => row.want === "write")!;
const rank = (natal: object | null, t: Date = at, more = {}) =>
  write(P.moment({ ...options, natal, at: t, wants: ["write"], ...more }));

function webBrowser() {
  const take = (a: string, b: string) => {
    const i = page.indexOf(a), j = page.indexOf(b, i);
    if (i < 0 || j <= i) throw new Error("Missing app section " + a);
    return page.slice(i, j) + "\n";
  };
  const S = { loc: { ...city, city: "Austin" }, birth: { ...birth } as typeof birth | null,
    words: {}, glyphs: false, wake: 6, sleep: 23,
    goals: [{ want: "write", flavor: "publish", label: "Publish my essay" }] };
  const web = vm.createContext({ S, P, Sky, WaveSearch: Q, WaveChart, COMPASS_WEB: false, Journal: null, NOW_OFF: 0,
    Date: class extends Date {
      constructor(d: any = +at) { super(d); }
      static now() { return +at; }
    },
    plan: () => null, goalColor: () => "teal", whyLine: () => "", pn: (pl: string) => pl,
    FOUND: {}, FIND: {}, save() {}, render() {},
  });
  vm.runInContext(take("var tz = function", "function isArtifact()") +
    take("function natal()", "function plan()") +
    take("var MCACHE = {}", "// ---------- Week") +
    take("function localReasons(", "function finderChoice(") +
    take("function compassStart(", "// Freeze the offered") +
    take("function icsText(", "function addToCalendar("), web);
  return { S, web };
}
describe("Optional chart in Now and the wave finder", () => {
  it("covers only the planet/activity pairs the timing engine uses", () => {
    let pairs = 0;
    for (const { act } of Q.activities) {
      const weights = P.ACTS_PLANETS(act);
      for (const pl of Object.keys(P.WORD)) {
        const phrase = WaveChart.connection(act, pl);
        expect(Boolean(phrase), act + "/" + pl).toBe(Boolean(weights[pl]));
        if (phrase) pairs++;
      }
    }
    expect(pairs).toBe(125);
    expect(WaveChart.connection("first-draft", "Jupiter")).toBe("");
    expect(WaveChart.explain({ planet: "Mars", angle: "rise", at: +at, role: "now" }, "publish")).toBeNull();
    expect(WaveChart.explain({ planet: "Jupiter", angle: "bad", at: +at, role: "now" }, "publish")).toBeNull();
  });
  it("keeps the sky, warnings and unrelated activities unchanged", () => {
    const plain = P.moment(options), personal = P.moment({ ...options, natal: chart });
    expect(P.moment({ ...options, natal: null })).toEqual(plain);
    expect(P.moment({ ...options, natal: { Jupiter: NaN, Mercury: -1, Sun: 360 } })).toEqual(plain);
    for (const k of ["head", "hour", "rising", "moon", "next", "until"]) expect(personal[k]).toEqual(plain[k]);
    const row = write(personal);
    expect(row.chartHits).toHaveLength(1);
    expect(row.chartHits![0]).toMatchObject({ planet: "Jupiter", angle: "ic", role: "now" });
    expect(Math.floor(row.chartHits![0].at / minute)).toBe(+at / minute);
    expect(row.score).toBe(write(plain).score + 1.5);
    for (const r of personal.ranked as Row[]) {
      const old: Row = plain.ranked.find((x: Row) => x.want === r.want);
      expect(r.warn).toEqual(old.warn);
      if (!r.chartHits) expect(r).toEqual(old);
      else {
        expect(r.score - old.score).toBeLessThanOrEqual(1.500001);
        expect(r.score).toBeGreaterThan(old.score);
        expect(Object.keys(r.chartHits[0]).sort()).toEqual(["angle", "at", "planet", "role"]);
        expect(r.chartHits).toHaveLength(1);
      }
    }
  });
  it("uses a single strongest match, including recent crossings, with a bounded taper", () => {
    const a = Sky.chartAngles(at, city.lat, city.lon);
    const natal = { Mercury: a.asc, Jupiter: a.mc, Sun: a.ic };
    const bonus = (offset: number) => {
      const t = new Date(+at + offset * minute);
      // 9 minutes before 6:06 is outside the normal 6 am example window.
      return Math.round(10 * (rank(natal, t, { wake: 5 }).score - rank(null, t, { wake: 5 }).score));
    };
    expect(rank(natal).chartHits).toHaveLength(1);
    expect(bonus(0)).toBe(15);
    expect(bonus(-9)).toBe(15);
    expect(bonus(9)).toBe(15);
    expect(bonus(25)).toBeGreaterThan(0);
    expect(bonus(25)).toBeLessThan(15);
    expect(bonus(41)).toBe(0);
    expect(rank(natal, new Date(+at - 9 * minute)).chartHits).toBeUndefined();
    expect(rank(natal, at, { wake: 7 }).chartHits).toBeUndefined();
    expect(rank({ Jupiter: a.mc }, at, { acts: { write: "first-draft" } }).chartHits).toBeUndefined();
    const night = new Date("2027-02-27T04:00:00Z");
    const training = P.moment({ ...options, at: night, acts: { move: "train-hard" }, wants: ["move"],
      natal: { Mars: Sky.chartAngles(night, city.lat, city.lon).asc } });
    expect(training.ranked[0].chartHits).toBeUndefined();
  });
  it("tracks the local horizon at a sign wrap, midnight and a daylight saving change", () => {
    for (const t of [new Date("2027-03-14T08:01:00Z"), new Date("2027-11-07T07:01:00Z"), new Date("2027-02-26T06:01:00Z")]) {
      const when = new Date(+t - 3 * minute);
      const r = rank({ Jupiter: Sky.chartAngles(when, city.lat, city.lon).mc }, t, { wake: 0, sleep: 24 });
      expect(r.chartHits![0].angle).toBe("mc");
      expect(Math.abs(r.chartHits![0].at - +when)).toBeLessThan(5_000);
    }
    const t = Sky.localAt(at, city.tz, 12);
    const before = Sky.chartAngles(t, city.lat, city.lon).mc;
    const approx = new Date(+t + (360 - before) / 360 * 86_164_000);
    const hit = rank({ Jupiter: 0 }, approx, { wake: 0, sleep: 24 }).chartHits![0];
    expect(hit.angle).toBe("mc");
    const value = Sky.chartAngles(new Date(hit.at), city.lat, city.lon).mc;
    expect(Math.min(360 - value, value)).toBeLessThan(0.01);
  });
  it("rebuilds the actual Now rows when the chart, place, hour or purpose changes", () => {
    const { web, S } = webBrowser();
    const initial = web.momentAt(at);
    expect(web.momentAt(+at + 59_900)).toBe(initial);
    expect(web.nowView()).toContain("Jupiter in your chart");
    expect(web.nowView()).toContain("2°07′ Gemini");
    expect(web.nowView()).toContain(" in Austin, that point");
    expect(web.nowView()).not.toContain("2°07′ Gemini · Austin");
    expect(web.nowView()).toContain("reaching a wider audience");
    expect(web.nowView()).toContain("strong with or without your chart");
    expect(WaveChart.nowChange(4, 1.5)).toContain("supportive to strong");
    expect(WaveChart.nowChange(2, 1)).toContain("into the supportive range");
    expect(WaveChart.nowChange(3, 1)).toContain("supportive with or without");
    expect(WaveChart.nowChange(1.5, 1)).toContain("falls short of a supportive match");
    expect(WaveChart.nowChange(1.5, 0)).toBe("");
    expect(web.nowView()).not.toContain("Your natal Jupiter");
    S.birth!.time = "";
    expect(web.nowView()).toContain("Noon estimate");
    S.loc.lon -= 35;
    expect(web.momentAt(at)).not.toBe(initial);
    expect(write(web.momentAt(at)).chartHits?.[0]?.angle).not.toBe("ic");
    S.loc.lon = city.lon;
    S.goals[0].flavor = "first-draft";
    expect(write(web.momentAt(at)).chartHits).toBeUndefined();
    S.goals[0].flavor = "publish";
    S.wake = 7;
    expect(write(web.momentAt(at)).chartHits).toBeUndefined();
    S.wake = 6;
    expect(write(web.momentAt(at)).chartHits).toBeDefined();
    S.birth = null;
    expect(write(web.momentAt(at))).toEqual(rank(null));
    expect(web.nowView()).not.toContain("personal-reading");
    expect(web.chartDetails(write(initial), "publish", at)).toBe("");
  });
  it("pauses personal suggestions without deleting a chart or a saved activity", () => {
    const { web, S } = webBrowser();
    const before = JSON.stringify([S.goals, S.birth]);
    const personal = web.momentAt(at);
    web.FIND.result = { rows: personal.ranked };
    web.FOUND = { saved: write(personal) };
    web.toggleChartTiming();
    expect(web.natal()).toBeNull();
    expect(web.FIND.result).toBeUndefined();
    expect(web.FOUND).toEqual({});
    expect(web.nowView()).not.toContain("personal-reading");
    expect(write(web.momentAt(at))).toEqual(rank(null));
    web.toggleChartTiming();
    expect(write(web.momentAt(at))).toEqual(write(personal));
    expect(JSON.stringify([S.goals, S.birth])).toBe(before);
  });
  it("keeps a wave's own minute and the natal minute separate, including in exported events", () => {
    const { web, S } = webBrowser();
    const q = { ...options, now: Sky.localAt(at, city.tz, 0), from: at, to: Sky.localAt(at, city.tz, 23),
      want: "write", act: "publish", minutes: 60, hours: [6, 23], natal: chart };
    const rows = P.findWaves(q).waves;
    const attach = (w: object) => ({ ...w, id: "find:demo", goal: { want: "write", mine: S.goals[0], dur: 60 } });
    const near = attach(rows.find((w: any) => web.tm(w.start) === "6:19 am"));
    const standalone = attach(rows.find((w: any) => w.chartHits?.[0].role === "peak"));
    const detail = web.waveDetail(near);
    for (const text of ["6:06 am", "6:19 am", "2°07′ Gemini", "Jupiter in your chart", "Mercury rising", "20 minutes"]) {
      expect(detail).toContain(text);
    }
    expect(detail).not.toContain("Your natal");
    expect(web.waveDetail(standalone)).toContain("sets the start of the wave");
    expect(web.waveDetail(standalone)).not.toMatch(/Your natal|on the IC/);
    expect(web.icsEvent(near, 60, 10)).toContain("DTSTART:20270226T121900Z");
    for (const w of [near, standalone]) {
      const ics = web.icsEvent(w, 60, 10);
      expect(ics).not.toMatch(/natal|your chart|2001-01|2°07′|chartHits/i);
      expect(ics).toContain("Publish my essay");
    }
  });
});
