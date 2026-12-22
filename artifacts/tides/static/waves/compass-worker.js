// Compass Today runs the same classic script as /waves. Keep ephemeris work
// off the interface thread. No account, activity titles or event names cross
// this boundary. Results are structured clones, including the Date objects.
importScripts("./core.js");

self.onmessage = function ({ data }) {
  const P = self.StarswellPlan;
  if (data.mode === "activities") {
    self.postMessage(Object.entries(P.GOALS).map(([want, goal]) => ({ want, name: goal.name })));
    return;
  }
  if (data.mode === "find") {
    if (!Object.hasOwn(P.GOALS, data.want)) throw new Error("Unknown Astrowaves activity");
    const result = P.findTime({ ...data, act: P.actFor(data.want, data.flavor) });
    const pick = result.picks.find(p => p.tier !== "open" && !p.warn.includes("close to bedtime"));
    self.postMessage(pick ? { pick } : { note: result.note || "quiet" });
    return;
  }
  const { goals, now, lat, lon, tz, wake, sleep, birth, busy } = data;
  if (goals.some(g => !Object.hasOwn(P.GOALS, g.want))) {
    throw new Error("Unknown Astrowaves activity");
  }
  const plan = P.plan({
    now, lat, lon, tz, wake, sleep, busy,
    natal: birth ? P.natalPositions(birth) : null,
    max: goals.length,
    goals: goals.map(g => ({
      want: g.want, act: P.actFor(g.want, g.flavor),
      times: 1, per: "day", precision: g.precision,
    })),
  });
  self.postMessage(plan.goals.map(({ want, name, dur, step, windows }) => ({
    want, name, dur, step, windows,
  })));
};
