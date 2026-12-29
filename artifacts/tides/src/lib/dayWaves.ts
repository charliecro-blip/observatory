import { addDaysLocal, localDateStr } from "./dates";
import { dayBounds, overlaps, type DayPlan, type Interval } from "./compassDay";

export const WAVES_KEY = "astrowaves-web";
export const showWavesKey = (testerId: string) => "compass-show-waves:" + testerId;

interface Activity {
  want: string;
  label?: string;
  flavor?: string | null;
  precision?: string;
  show?: "best" | "all";
  times?: number;
  per?: "day" | "week" | "month" | "any";
}

interface WaveLog {
  want: string;
  at: string;
  how: "caught" | "other" | "skip";
  wave: string | null;
  label?: string;
  planet?: string | null;
  word?: string | null;
  via?: "compass" | "manual";
  forWaveAt?: string;
  journalOnly?: boolean;
}

// A next-morning response to yesterday's question cannot count for
// today. Its timestamp still records when the person actually replied.
function activityTime(entry: WaveLog) {
  return entry.forWaveAt ?? entry.at;
}

interface Settings {
  loc: { lat: number; lon: number; tz?: string; city?: string };
  goals: Activity[];
  birth?: { utc?: string } | null;
  chartPaused?: boolean;
  plus?: boolean;
  freeView?: boolean;
  wake?: number;
  sleep?: number;
  done: WaveLog[];
}

export type WaveSource =
  | { state: "setup" | "invalid" | "off" }
  | { state: "ready"; settings: Settings };

export function readWaveSource(value: string | null): WaveSource {
  if (!value) return { state: "setup" };
  try {
    const s = JSON.parse(value);
    if (!s || s.v !== 1 || !Array.isArray(s.goals) || !Array.isArray(s.done))
      return { state: "invalid" };
    if (!s.onboarded || !s.goals.length) return { state: "setup" };
    const { lat, lon, tz, city } = s.loc;
    if (tz != null) {
      if (typeof tz !== "string") return { state: "invalid" };
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
    }
    const wake = s.wake ?? 7, sleep = s.sleep ?? 22.5;
    if (!Number.isFinite(wake) || !Number.isFinite(sleep) || wake < 0 || wake >= 24 ||
        sleep <= wake || sleep > wake + 24 || (city != null && typeof city !== "string") ||
        (s.birth?.utc != null && (typeof s.birth.utc !== "string" || !Number.isFinite(Date.parse(s.birth.utc)))))
      return { state: "invalid" };
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 ||
        s.goals.some((g: Activity) => !g || typeof g.want !== "string" ||
          !g.want || (g.label != null && typeof g.label !== "string") ||
          (g.flavor != null && typeof g.flavor !== "string") ||
          (g.precision != null && typeof g.precision !== "string")) ||
        new Set(s.goals.map((g: Activity) => g.want)).size !== s.goals.length ||
        s.done.some((d: WaveLog) => !d || typeof d.want !== "string" ||
          typeof d.at !== "string" || !Number.isFinite(Date.parse(d.at)) ||
          (d.forWaveAt !== undefined && (typeof d.forWaveAt !== "string" || !Number.isFinite(Date.parse(d.forWaveAt)))))) return { state: "invalid" };
    return { state: "ready", settings: s };
  } catch { return { state: "invalid" }; }
}

const activeGoals = (s: Settings) => s.goals.slice(0, s.plus !== false && !s.freeView ? 12 : 2);

// A replacement time for an existing Astrowaves appointment uses the
// activity, location and waking hours that the person currently has there.
// No appointment title, birth chart or log needs to reach Find a time.
export function savedActivity(s: Settings, want: string) {
  const goal = activeGoals(s).find(g => g.want === want);
  if (!goal) return;
  return { want, flavor: goal.flavor, ...waveClock(s) };
}

// A person who has only chosen a city in Astrowaves can still check
// a one-off task locally. Keep the birth chart and goals out of it.
export function waveClock(s: Settings) {
  const { lat, lon, city, tz } = s.loc;
  return {
    lat, lon, city,
    tz: tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    wake: s.wake ?? 7, sleep: s.sleep ?? 22.5,
  };
}

export type WaveLogAction = "other" | "skip" | "undo";

// Count the activity itself. Like Astrowaves, weeks start on Monday and
// skips never add to a count. Use Compass's local date for the whole view.
export function waveProgress(s: Settings, date: string, groups: WaveGroup[] = []) {
  const monday = addDaysLocal(date, -((new Date(date + "T12:00").getDay() + 6) % 7));
  const logs = s.done.filter(entry => !entry.journalOnly).map(entry => ({ entry, day: localDateStr(new Date(activityTime(entry))) }));
  return activeGoals(s).map(goal => {
    const title = goal.label?.trim() || groups.find(g => g.want === goal.want)?.name || goal.want;
    const period = goal.per === "day" || goal.per === "month" ? goal.per : "week";
    const from = period === "day" ? date : period === "month" ? date.slice(0, 8) + "01" : monday;
    const target = goal.per && goal.per !== "any" && goal.times && Number.isInteger(goal.times) && goal.times > 0
      ? goal.times : null;
    const entries = logs.filter(l => l.entry.want === goal.want && l.day >= from && l.day <= date);
    const count = entries.filter(l => l.entry.how !== "skip").length;
    const today = entries.filter(l => l.day === date);
    const logged = today.some(l => l.entry.how !== "skip");
    const skipped = !logged && today.length > 0;
    const canUndo = today.at(-1)?.entry.via === "compass";
    const canLog = !skipped && (!logged || (period === "day" && target !== null && count < target));
    return { want: goal.want, title, count, period, target, logged, skipped, canUndo, canLog };
  });
}

// Append only an explicit report. The time a person checks a box is not
// evidence of when they did the work or of a particular planet's influence.
// Never undo a native log, edit another day's history, or add account data.
export function updateWaveLog(s: Settings, date: string, now: Date, want: string, action: WaveLogAction) {
  if (localDateStr(now) !== date) return null;
  const item = waveProgress(s, date).find(row => row.want === want);
  if (!item) return null;
  const done = s.done.slice();
  if (action === "undo") {
    if (!item.canUndo) return null;
    const index = done.findLastIndex(entry => !entry.journalOnly && entry.want === want && localDateStr(new Date(activityTime(entry))) === date);
    done.splice(index, 1);
  } else {
    if (!item.canLog || (action === "skip" && item.logged)) return null;
    const goal = s.goals.find(g => g.want === want)!;
    done.push({ want, label: goal.label, at: now.toISOString(), how: action,
      wave: null, planet: null, word: null, via: "compass" });
  }
  return { ...s, done };
}

export function waveRequest(s: Settings, busy: Interval[], now: Date) {
  return {
    now, lat: s.loc.lat, lon: s.loc.lon,
    tz: s.loc.tz || Intl.DateTimeFormat().resolvedOptions().timeZone,
    wake: s.wake ?? 7, sleep: s.sleep ?? 22.5,
    // This is a same-device worker message. Personal timing stays available
    // in the free preview, just as it does in the Astrowaves web app.
    birth: s.chartPaused ? undefined : s.birth?.utc,
    goals: activeGoals(s).map(({ want, flavor, precision }) => ({ want, flavor, precision })),
    busy: busy.map(({ start, end }) => ({ start, end })),
  };
}

export interface WaveWindow {
  start: Date;
  end: Date;
  at: Date;
  planet: string;
  word: string;
  reason: string;
  natal: boolean;
  score: number;
  clash: string | null;
}

export interface WaveGroup {
  want: string;
  name: string;
  dur: number;
  step: string;
  windows: WaveWindow[];
}

export interface WavePick extends Interval {
  key: string;
  kind: "wave";
  title: string;
  step: string;
  minutes: number;
  want: string;
  wave: WaveWindow;
  underway: boolean;
}

export interface WaveGap {
  title: string;
  want: string;
  reason: "busy" | "passed" | "quiet" | "logged" | "skipped" | "late";
}

export function otherSuggestions(picks: WavePick[]) {
  if (!picks.length) return "";
  if (picks.length === 1) return "Overlaps “" + picks[0].title + "”";
  const first = picks.reduce((a, b) => a.start <= b.start ? a : b);
  return "Overlaps “" + first.title + "” and " + (picks.length === 2 ? "one other suggestion" :
    (picks.length - 1) + " other suggestions");
}

export function waveReason(reason: string | undefined) {
  return reason?.replace("on the Midheaven", "at the top of the sky")
    .replace("on the IC", "at its lowest point")
    .replace(/^Moon conjunct /, "The Moon meets ")
    .replace(/^Moon sextile (.+)$/, "The Moon is 60° from $1")
    .replace(/^Moon square (.+)$/, "The Moon is 90° from $1")
    .replace(/^Moon trine (.+)$/, "The Moon is 120° from $1")
    .replace(/^Moon opposite /, "The Moon is opposite ");
}

// A calendar save sends the confirmed event to Compass. Only this browser
// remembers the connection between its id and a private Astrowaves activity.
// Keep a future booking on its own date. Read the original single-day
// format too. A damaged index must never hide a suggestion.
type Links = Record<number, string>;
function linkDays(raw: string | null): Record<string, Links> {
  const days: Record<string, Links> = {};
  try {
    const data = raw && JSON.parse(raw);
    const source = data?.date ? { [data.date]: data.links } : data?.days;
    for (const [date, links] of Object.entries(source ?? {})) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && links && typeof links === "object" &&
          !Array.isArray(links) && Object.entries(links).every(([key, value]) =>
            /^[1-9]\d*$/.test(key) && typeof value === "string")) days[date] = links as Links;
    }
  } catch { /* A damaged index must never hide a suggestion. */ }
  return days;
}

export function readWaveLinks(raw: string | null, date: string): Links {
  return linkDays(raw)[date] ?? {};
}

export function addWaveLink(raw: string | null, today: string, date: string, id: number, want: string) {
  const days = linkDays(raw);
  const horizon = addDaysLocal(today, 94);
  for (const day of Object.keys(days)) {
    delete days[day][id];
    if (day < today || day > horizon || !Object.keys(days[day]).length) delete days[day];
  }
  days[date] = { ...days[date], [id]: want };
  return JSON.stringify({ days });
}

// Mirror the WIND activities in Astrowaves plan.js. The whole session has
// to clear the end of waking time, including the two hours before bed.
export const windDownHours = (want?: string) =>
  ["move", "run", "focus", "admin"].includes(want ?? "") ? 2 : 0;

// A wave is a good start, not a reservation. A full session can run past
// its peak but has to fit before sleep, including for a night owl.
export function wakingFit(start: number, end: number, tz: string | undefined, wake: number, sleep: number) {
  if (sleep <= wake) return false;
  const clock = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz,
  });
  function awake(at: number) {
    const [h, m] = clock.format(at).split(":").map(Number);
    const time = h + m / 60;
    return time >= wake && time < sleep || time + 24 < sleep;
  }
  if (end <= start || !awake(end - 1)) return false;
  for (let at = start; at < end; at += 15 * 60_000) if (!awake(at)) return false;
  return true;
}

export function waveChoices(date: string, now: number, settings: Settings,
  groups: WaveGroup[], plans: DayPlan[], busy: Interval[], links: Record<number, string> = {}) {
  const bounds = dayBounds(date);
  const onDay = (at: number) => at >= bounds.start && at < bounds.end;
  const picks: WavePick[] = [], gaps: WaveGap[] = [];
  for (const pg of groups) {
    const goal = settings.goals.find(g => g.want === pg.want);
    if (!goal) continue;
    const title = goal.label?.trim() || pg.name;
    const log = settings.done.filter(d => d.want === pg.want && onDay(Date.parse(activityTime(d))));
    // A partial daily count can still have another opening. Keep the
    // one-pick preference and never repeat a wave already marked caught.
    const count = log.filter(d => d.how !== "skip").length;
    const repeat = goal.show === "all" && goal.per === "day" && Number.isInteger(goal.times)
      && count > 0 && count < (goal.times ?? 0) && count === log.length;
    if (plans.some(p => links[p.id] === pg.want && onDay(Date.parse(p.startTime)) &&
      (!repeat || Date.parse(p.endTime) > now))) continue;
    if (log.length && !repeat) {
      gaps.push({ title, want: pg.want, reason: count ? "logged" : "skipped" });
      continue;
    }
    const today = pg.windows.filter(w => onDay(+w.at) &&
      !log.some(d => d.wave === pg.want + ":" + (+w.start)));
    // The worker chooses candidates using busy time. Recheck their actual
    // whole-minute slots against the live calendar, even during a refresh.
    // Exclude blocked times before choosing the best, as /waves does.
    const nextMinute = Math.ceil(now / 60_000) * 60_000;
    const stop = (settings.sleep ?? 22.5) - windDownHours(pg.want);
    const ranked = today.sort((a, b) => b.score - a.score || +a.start - +b.start)
      .map(wave => {
        const peak = Math.floor(+wave.at / 60_000) * 60_000;
        const past = +wave.end <= nextMinute;
        const start = past ? peak : Math.max(peak, nextMinute);
        return { wave, past, start, end: start + pg.dur * 60_000 };
      });
    const fits = ranked.filter(o => o.end <= bounds.end &&
      wakingFit(o.start, o.end, settings.loc.tz, settings.wake ?? 7, stop));
    const available = fits.filter(o => !busy.some(b => overlaps(b, o)));
    // With "Only the best", an earlier open winner stays today's best even
    // after it passes. "Every good wave" lets us move on to the next one.
    const pick = (goal.show === "all" ? available : available.slice(0, 1)).find(o => !o.past);
    if (!pick) {
      const reason = !today.length ? "quiet" : !ranked.some(o => !o.past) || available[0]?.past ? "passed" :
        !fits.some(o => !o.past) ? "late" : "busy";
      gaps.push({ title, want: pg.want, reason });
      continue;
    }
    const { wave, start, end } = pick;
    picks.push({
      kind: "wave", key: pg.want + ":" + (+wave.start), want: pg.want, title,
      minutes: pg.dur, step: pg.step, start, end, wave, underway: now >= +wave.at,
    });
  }
  return { picks, gaps };
}
