import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { STAT_ACTIVITIES, cleanBatch } from "../artifacts/api-server/src/lib/wavesStats.js";

const waves = join(__dirname, "../artifacts/tides");
const page = readFileSync(join(waves, "astrowaves/web/app.html"), "utf8");
const dashboard = readFileSync(join(waves, "static/waves/stats.html"), "utf8");
function code(from: string, to: string) {
  const start = page.indexOf(from), end = page.indexOf(to, start);
  if (start < 0 || end < 0) throw Error("Missing web section " + from);
  return page.slice(start, end);
}

function client() {
  const sent: { events: { e: string; p: object }[] }[] = [];
  const S = { done: [], goals: [{ want: "write", label: "Private letter" }], birth: { city: "Private city" } };
  let stored = JSON.stringify(S);
  const web = vm.createContext({
    S, HOST: null, Journal: null, KEY: "astrowaves-web", location: { hostname: "localhost" },
    localStorage: { getItem: () => stored }, save: () => { stored = JSON.stringify(S); },
    crypto: { getRandomValues: (values: Uint8Array) => values.fill(13) },
    fetch: async (_url: string, req: { body: string }) => { sent.push(JSON.parse(req.body)); },
    document: { addEventListener() {} }, setTimeout() {}, clearTimeout() {}, render() {}, word() {},
    findWave: () => null, seenWave: () => null,
  });
  vm.runInContext(code("var STATQ =", "// ---------- the first week") +
    code("function statClick(", "document.addEventListener('click',"), web);
  return { web, sent, revoke: () => { stored = JSON.stringify({ ...S, stats: false }); } };
}

describe("Opt-in check-ins", () => {
  it("keeps its category allowlist in step with the actual planner", () => {
    const plan = readFileSync(join(waves, "astrowaves/plan.js"), "utf8");
    const keys = Array.from(plan.matchAll(/^    (\w+):\s+\{ act:/gm), m => m[1]);
    expect([...STAT_ACTIVITIES].sort()).toEqual(keys.sort());
  });

  it("sends no activity before consent, even with setup waiting on the device", () => {
    const { web, sent } = client();
    web.stat("setup", { step: "s0" });
    web.logDone("write", "other", null);
    web.flushStats();
    expect(sent).toHaveLength(0);
    web.setStats(true);
    web.flushStats();
    expect(sent[0]!.events.map(e => e.e)).toEqual(["setup", "open"]);
    expect(JSON.stringify(sent)).not.toMatch(/write|Private/);
    web.logDone("write", "other", null);
    web.setStats(false);
    web.flushStats();
    expect(sent).toHaveLength(1);
  });

  it("drops a pending batch if another tab has withdrawn consent", () => {
    const { web, sent, revoke } = client();
    web.setStats(true);
    web.logDone("write", "other", null);
    revoke();
    web.flushStats();
    expect(sent).toHaveLength(0);
    expect(web.STATQ).toHaveLength(0);
  });

  it("counts the recorded action once, classifies manual logs and excludes a stale tap", () => {
    const { web, sent } = client();
    web.setStats(true);
    const element = { hasAttribute: () => false, getAttribute: () => "caught" };
    web.statClick("log", element, "gone", null);
    web.statClick("lognow", element, null, null);
    web.logDone("write", "caught", null); // the sky alone can't establish a catch
    web.logDone("write", "caught", { id: "local-id", at: new Date(), planet: "Mercury" });
    web.flushStats();
    const data = cleanBatch(sent[0]!.events);
    expect(data.map(d => [d.event, d.props.want, d.props.how])).toEqual([
      ["open", undefined, undefined], ["log", "write", "manual"], ["log", "write", "caught"],
    ]);
    expect(JSON.stringify(sent)).not.toMatch(/local-id|Private|Mercury/);
  });
});

async function dashboardView(summary: object) {
  const controls: any = { tok: { value: "" }, out: {}, days: { value: "7" }, status: {},
    filters: { addEventListener() {} } };
  const web = vm.createContext({
    document: { getElementById: (id: string) => controls[id] }, localStorage: { getItem: () => "test" },
    fetch: async (url: string) => ({ ok: true, json: async () => url.includes("feedback") ? { entries: [] } : summary }),
  });
  vm.runInContext(dashboard.split("<script>")[1]!.split("</script>")[0]!, web);
  await new Promise(resolve => setImmediate(resolve));
  return controls.out.innerHTML;
}
describe("Owner's summary", () => {
  const reports = { active: { period: 2, today: 1 }, logs: [{ how: "manual", n: 1 }, { how: "other", n: 2 }, { how: "skip", n: 4 }] };
  it("separates unanswered, unavailable and actual responses, including on an older API", async () => {
    expect(await dashboardView(reports)).toContain("didn’t return the answer breakdown");
    const ready = await dashboardView({ ...reports, anyway: [{ how: "no", n: 1 }],
      fortnight: { complete: 6, first: 4, second: 4, both: 3, same: 2, inProgress: 3 } });
    expect(ready).toContain("Probably not");
    expect(ready).toContain("3 of 6");
    expect(ready).toContain("2 of 6");
    expect(ready).toContain("<b>3</b>");
    expect(ready).not.toContain("undefined");
    const pending = await dashboardView({ ...reports, anyway: [], fortnight: { complete: 0, inProgress: 2 } });
    expect(pending).toContain("No install finished");
    expect(pending).not.toContain("0 of 0");
  });
});
