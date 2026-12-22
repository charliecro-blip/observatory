import { dayBounds, firstGap, type Interval } from "./compassDay";
import { wakingFit, windDownHours, type savedActivity } from "./dayWaves";
import type { Chronotype } from "./tester-profile";

export type ActivityOption = { want: string; name: string };
export type SavedActivity = NonNullable<ReturnType<typeof savedActivity>>;
export type TaskTime =
  | { pick: { start: Date; end: Date; why: string[]; warn: string[] } }
  | { note: "too-short" | "busy" | "asleep" | "quiet" };

function hours(time: string | undefined, fallback: number) {
  if (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return fallback;
  const [h, m] = time.split(":").map(Number);
  return h + m / 60;
}

// The task search uses the Compass clock and profile. It works without
// Astrowaves setup and never reads personal goals from the browser.
type Rhythm = Pick<Chronotype, "wakeTime" | "sleepTime">;

export function taskHours(date: string, rhythm?: Rhythm, want?: string) {
  const wake = hours(rhythm?.wakeTime, 7.5);
  const bed = hours(rhythm?.sleepTime, 23);
  const sleep = bed <= wake ? bed + 24 : bed;
  // Mirror plan.js WIND for the entire session, including when bedtime
  // falls after midnight. Personal hours are civil times, not offsets.
  const stop = sleep - windDownHours(want);
  const { start, end } = dayBounds(date);
  function wall(h: number) {
    return new Date(start).setMinutes(Math.round(h * 60));
  }
  const rest: Interval[] = [];
  if (stop <= wake) rest.push({ start, end });
  else {
    rest.push({ start: wall(Math.max(stop - 24, 0)), end: wall(wake) });
    if (stop < 24) rest.push({ start: wall(stop), end });
  }
  return { wake, sleep, rest: rest.filter(b => b.end > b.start), end };
}

// When an offered time goes away, suggest a real gap. Check the saved
// Astrowaves hours on their own clock even on a trip to a different zone.
export function nextActivityGap(from: number, until: number, minutes: number, busy: Interval[],
  want?: string, hours?: { wake: number; sleep: number; zone?: string }) {
  let start = firstGap(from, until, minutes, busy);
  while (start != null && hours && !wakingFit(start, start + minutes * 60_000,
    hours.zone, hours.wake, hours.sleep - windDownHours(want))) {
    start = firstGap(start + 300_000, until, minutes, busy);
  }
  return start;
}

export function taskSearch(date: string, now: number, want: string, minutes: number,
  lat: number, lon: number, busy: Interval[], rhythm?: Rhythm) {
  const { wake, sleep, rest, end } = taskHours(date, rhythm, want);
  const start = now + 5 * 60_000;
  if (start + minutes * 60_000 > end) return { note: "too-short" } as const;
  if (firstGap(start, end, minutes, rest) == null) return { note: "asleep" } as const;
  const blocked = [...rest, ...busy.map(({ start, end }) => ({ start, end }))];
  if (firstGap(start, end, minutes, blocked) == null) return { note: "busy" } as const;
  return {
    mode: "find" as const, now: new Date(now), from: new Date(start), to: new Date(end),
    lat, lon, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, wake, sleep,
    minutes, want, busy: blocked,
  };
}

export function rescheduleSearch(date: string, now: number, minutes: number, busy: Interval[],
  activity: SavedActivity) {
  const { want, flavor, lat, lon, tz, wake, sleep } = activity;
  const start = now + 5 * 60_000;
  const { end } = dayBounds(date);
  if (start + minutes * 60_000 > end) return { note: "too-short" } as const;
  if (firstGap(start, end, minutes, busy) == null) return { note: "busy" } as const;
  return {
    mode: "find" as const, now: new Date(now), from: new Date(start), to: new Date(end),
    want, flavor, lat, lon, tz, wake, sleep, minutes,
    busy: busy.map(({ start, end }) => ({ start, end })),
  };
}

// One job per worker keeps Astrowaves' script state separate, and lets a
// change of day, duration or profile cancel the old calculation immediately.
export function runWaveJob<T>(request: object, onResult: (result: T | null) => void) {
  let worker: Worker | undefined;
  let timeout: number | undefined;
  let stopped = false;
  function cancel() {
    stopped = true;
    worker?.terminate();
    window.clearTimeout(timeout);
  }
  function finish(result: T | null) {
    if (stopped) return;
    cancel();
    onResult(result);
  }
  try {
    worker = new Worker("/waves/compass-worker.js");
    worker.onmessage = e => finish(e.data);
    worker.onerror = e => { e.preventDefault(); finish(null); };
    worker.onmessageerror = () => finish(null);
    timeout = window.setTimeout(() => finish(null), 30_000);
    worker.postMessage(request);
  } catch { finish(null); }
  return cancel;
}
