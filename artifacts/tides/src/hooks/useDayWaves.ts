import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  WAVES_KEY, showWavesKey, addWaveLink, readWaveLinks, readWaveSource, savedActivity, updateWaveLog, waveClock, waveChoices, waveProgress, waveRequest,
  type WaveGroup, type WaveLogAction,
} from "@/lib/dayWaves";
import { runWaveJob } from "@/lib/dayWaveSearch";
import type { DayPlan, Interval } from "@/lib/compassDay";

const changed = "compass:day-waves";

function subscribe(refresh: () => void) {
  const events = ["storage", "pageshow", "focus", changed];
  events.forEach(event => window.addEventListener(event, refresh));
  return () => events.forEach(event => window.removeEventListener(event, refresh));
}

// Astrowaves web is per browser, Compass is per account. Do not silently
// display the browser's activities on a different person's dashboard.
function snapshot(key: string) {
  try {
    const stored = localStorage.getItem(WAVES_KEY);
    if (stored && localStorage.getItem(key) !== "true")
      return readWaveSource(stored).state === "setup" ? null : "off";
    return stored;
  } catch { return "unavailable"; }
}

export function useDayWaves(testerId: string, date: string, now: number,
  plans: DayPlan[], busy: Interval[], calendarReady: boolean) {
  const key = showWavesKey(testerId);
  const raw = useSyncExternalStore(subscribe, () => snapshot(key));
  const [storageError, setStorageError] = useState(false);
  const [logError, setLogError] = useState(false);
  const [retry, setRetry] = useState(0);
  const source = useMemo(() => raw === "off" ? { state: "off" as const } : readWaveSource(raw), [raw]);
  const settings = source.state === "ready" ? source.settings : null;
  const clock = useMemo(() => settings ? waveClock(settings) : undefined, [settings]);
  const linkKey = "compass-wave-links:" + testerId;
  const index = useSyncExternalStore(subscribe, () => {
    try { return settings && localStorage.getItem(linkKey); } catch { return null; }
  });
  const links = useMemo(() => readWaveLinks(index, date), [index, date]);
  const activities = useMemo(() => {
    const index = new Map<number, ReturnType<typeof savedActivity>>();
    if (settings) for (const [id, want] of Object.entries(links)) index.set(Number(id), savedActivity(settings, want));
    return index;
  }, [links, settings]);
  const linksForDate = settings && index ? (key: string) => readWaveLinks(index, key) : undefined;

  function remember(id: number, want: string, onDate = date) {
    try {
      localStorage.setItem(linkKey, addWaveLink(localStorage.getItem(linkKey), date, onDate, id, want));
      window.dispatchEvent(new Event(changed));
    } catch { setStorageError(true); }
  }

  function record(want: string, action: WaveLogAction) {
    if (!settings) return;
    try {
      // A second tab could have changed the goal, the profile, or the
      // record since this control was drawn. Never replace a newer copy.
      const next = updateWaveLog(settings, date, new Date(), want, action);
      if (!next || snapshot(key) !== raw) {
        setLogError(true);
      } else {
        localStorage.setItem(WAVES_KEY, JSON.stringify(next));
        setLogError(false);
      }
      window.dispatchEvent(new Event(changed));
    } catch { setLogError(true); }
  }

  function show(value: boolean) {
    try {
      if (value) localStorage.setItem(key, "true");
      else localStorage.removeItem(key);
      setStorageError(false);
      setLogError(false);
      window.dispatchEvent(new Event(changed));
    } catch { setStorageError(true); }
  }

  // Refresh the sky at the same cadence as /waves. The visible list and
  // conflict checks still follow the clock every minute. Task and habit
  // checkoffs don't cause the worker to run again.
  const minuteBucket = Math.floor(now / 600_000);
  const blocked = JSON.stringify(busy.map(({ start, end }) => ({ start, end })));
  // Names and activity logs are independent of the calculation. Changing
  // a count must not restart the worker or make the whole agenda jump.
  const skyKey = useMemo(() => settings ? JSON.stringify(waveRequest(settings, [], new Date(0))) : null, [settings]);
  const request = useMemo(() => skyKey && calendarReady
    ? { ...JSON.parse(skyKey), now: new Date(), busy: JSON.parse(blocked) }
    : null, [skyKey, blocked, date, calendarReady, minuteBucket, retry]);

  const [result, setResult] = useState<{ request: object; groups: WaveGroup[] | null; skyKey: string | null; date: string }>();
  useEffect(() => {
    if (!request) {
      setResult(undefined);
      return;
    }
    return runWaveJob<WaveGroup[]>(request, groups => setResult({ request, groups, skyKey, date }));
  }, [request, skyKey, date]);

  // A periodic refresh must not pull a target out from under a tap. Recheck
  // the previous calculation against today's current busy intervals while
  // its replacement runs. Never reuse across a day or profile change.
  const groups = request && date === result?.date && skyKey === result.skyKey
    ? (result.request === request ? result.groups : result.groups ?? undefined)
    : undefined;
  const progress = useMemo(() => settings ? waveProgress(settings, date, groups ?? []) : [], [settings, date, groups]);
  const choices = settings && groups ? waveChoices(date, now, settings, groups, plans, busy, links) : null;
  return {
    state: source.state, show, storageError, choices, links, linksForDate, activities, remember, progress, record, logError,
    hours: settings ? { wake: settings.wake ?? 7, sleep: settings.sleep ?? 22.5, zone: settings.loc.tz } : undefined,
    clock, city: settings?.loc.city, retry: () => setRetry(n => n + 1),
    failed: groups === null, pending: !!request && groups === undefined,
  };
}
