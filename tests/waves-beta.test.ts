import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const tides = join(__dirname, "../artifacts/tides");
const read = (p: string) => readFileSync(join(tides, p), "utf8");
const app = read("astrowaves/web/app.html");
const guide = read("static/waves/beta.html");

function beta(hash: string, onboarded = false, saved = false, search = "") {
  const S = { goals: saved ? [{ want: "run" }] : [], onboarded };
  const OB = { step: 0, text: "" };
  let cleared = false;
  const fn = app.slice(app.indexOf("function betaStart("), app.indexOf("var betaExample ="));
  const starters = app.split("\n").find(line => line.startsWith("var STARTERS ="));
  const result = vm.runInNewContext(starters + "\n" + fn + "\nbetaStart(hash)", {
    S, OB, hash, COMPASS_WEB: true, location: { search, pathname: "/waves/" },
    history: { replaceState: () => { cleared = true; } },
  });
  return { result, S, OB, cleared };
}

describe("Astrowaves beta entry", () => {
  it("prefills an editable example and never writes a new activity from a link", () => {
    const links = [...guide.matchAll(/href="\.\/index\.html(#try-\w+)"/g)].map(m => m[1]!);
    expect(links).toEqual(["#try-own", "#try-write", "#try-move", "#try-create"]);
    for (const hash of links) {
      const { S, OB, cleared } = beta(hash);
      expect(cleared).toBe(true);
      expect(OB.step).toBe(1);
      expect(S.goals).toEqual([]);
    }
    expect(beta("#try-write").OB).toMatchObject({ pick: "write", text: "Writing" });
    expect(beta("#try-own").OB.text).toBe("");
    expect(beta("#try-move", true, true)).toMatchObject({ S: { goals: [{ want: "run" }] }, result: ["Getting to the gym", "move"] });
    expect(beta("#try-move", false, true).OB.step).toBe(0);
    expect(beta("#try-move", false, false, "?from=compass").cleared).toBe(false);
    expect(beta("#try-arbitrary").OB.step).toBe(0);
  });

  it("uses the Astrowaves type system and explains optional personalization without a beta price", () => {
    for (const f of ["static/waves/stats.html", "static/waves/privacy.html", "static/waves/beta.html"]) {
      const doc = read(f);
      expect(doc).toContain("fonts/astrowaves/faces.css");
      expect(doc).toContain("Newsreader");
      expect(doc).toContain("Gloock");
      expect(doc).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    }
    expect(guide).toContain("https://testflight.apple.com/join/");
    expect(app).not.toMatch(/\$5\.99|\$39\.99/);
    const natal = app.split("\n").find(line => line.startsWith("function natal()"));
    const context = vm.createContext({ S: { plus: false, freeView: true, birth: { utc: "chart" } }, P: { natalPositions: (x: string) => x } });
    vm.runInContext(natal!, context);
    expect(context.natal()).toBe("chart");
    context.S.birth = null;
    expect(context.natal()).toBeNull();
  });

  it("reproduces the example with the browser engine in Austin rather than the tester’s timezone", () => {
    const engine = vm.runInThisContext("(function () {" + read("static/waves/core.js") + "\nreturn StarswellPlan})()");
    const tz = "America/Chicago";
    const result = engine.plan({ now: new Date("2026-12-28T11:30:00Z"), lat: 30.27, lon: -97.74,
      tz, wake: 7, sleep: 22.5, max: 12, busy: [], natal: null,
      goals: ["write", "move", "create"].map(want => ({ want, act: engine.actFor(want, engine.FLAVORS[want]?.[0]?.[0]),
        times: 1, per: "day" })) });
    for (const g of result.goals) {
      const w = g.windows.filter((x: any) => !x.clash &&
        new Date(x.start).toLocaleDateString("en-US", { timeZone: tz }) === "12/28/2026" &&
        engine.fitsSession(g.want, +x.at, +x.at + g.dur * 60_000, tz, 7, 22.5))
        .sort((a: any, b: any) => b.score - a.score || +a.start - +b.start)[0];
      const when = new Date(w.at).toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).toLowerCase();
      const example = guide.split('data-kind="' + g.want + '"')[1]!.split("</a>")[0]!.replace(/<[^>]+>/g, "");
      expect(example).toContain(when);
      expect(example).toContain(w.planet);
    }
    expect(result.goals).toHaveLength(3);
  });
});
