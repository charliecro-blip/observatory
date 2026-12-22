import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetchJson";
import type { TidesNow, TidesWeek, PlanningWindow, SkyEvent } from "@/lib/types";
import { localDayRange } from "@/lib/dates";

function authHeaders(testerId: string | null): Record<string, string> {
  return testerId ? { "x-tester-id": testerId } : {};
}

function loc(lat: number, lon: number) {
  return `lat=${lat}&lon=${lon}`;
}

// Browser timezone offset in minutes (Date.getTimezoneOffset convention: minutes to
// ADD to local time to reach UTC — e.g. +300 for US Central). Sent to endpoints that
// compute a whole local-day window server-side, so they use the viewer's day, not UTC.
function tzParam() {
  return `tz=${new Date().getTimezoneOffset()}`;
}

export function useNorthStars(testerId: string | null) {
  return useQuery<any[]>({
    queryKey: ["north-stars", testerId],
    queryFn: async () => {
      return fetchJson("/api/planning/north-stars", { headers: authHeaders(testerId) });
    },
    enabled: !!testerId,
    staleTime: 30_000,
  });
}

export function useCurrents(testerId: string | null, houseSystem: string) {
  return useQuery<any>({
    queryKey: ["currents", testerId, houseSystem],
    queryFn: async () => {
      const r = await fetch(`/api/currents?houseSystem=${encodeURIComponent(houseSystem)}`, { headers: authHeaders(testerId) });
      return r.json();
    },
    enabled: !!testerId,
    staleTime: 3600_000,
  });
}

export interface NatalAngleEvent {
  planet: string; natalSign: string; natalDegree: number;
  angle: "ASC" | "MC"; at: string; approximate: boolean;
}

/** When your natal degrees rise/culminate at this location today — personal timing. */
export function useNatalAngles(testerId: string | null, lat: number, lon: number) {
  return useQuery<{ timeKnown: boolean; events: NatalAngleEvent[] }>({
    queryKey: ["natal-angles", testerId, lat.toFixed(2), lon.toFixed(2)],
    queryFn: async () => {
      const r = await fetch(`/api/natal-chart/angles-today?lat=${lat}&lon=${lon}`, { headers: authHeaders(testerId) });
      if (!r.ok) return { timeKnown: false, events: [] };
      return r.json();
    },
    enabled: !!testerId,
    staleTime: 30 * 60_000,
  });
}

export interface CautionDayHit {
  triggerPlanet: string;  // the fast body (Sun) lighting up the flagged placement
  cautionPlanet: string;  // the flagged natal planet
  aspect: string;
  orb: number;
  severity: string;
}

/** Forward scan of the user's self-reported caution planets — the data behind
 *  ⚠ marks on the Ahead calendar. planets come from the tester profile
 *  (client-side), so they're passed as a param rather than read server-side. */
export function useCautionDays(testerId: string | null, planets: string[] | undefined, days = 45) {
  const list = (planets ?? []).join(",");
  return useQuery<{ hasChart: boolean; days: { date: string; hits: CautionDayHit[] }[] }>({
    queryKey: ["caution-days", testerId, list, days],
    queryFn: async () => {
      const r = await fetch(
        `/api/currents/caution-days?planets=${encodeURIComponent(list)}&days=${days}&${tzParam()}`,
        { headers: authHeaders(testerId) },
      );
      return r.json();
    },
    enabled: !!testerId && list.length > 0,
    staleTime: 3600_000,
  });
}

export function useTidesNow(testerId: string | null, lat = 40.7, lon = -74.0) {
  return useQuery<TidesNow>({
    queryKey: ["tides-now", testerId, lat, lon],
    queryFn: async () => {
      return fetchJson<TidesNow>(`/api/tides/now?${loc(lat, lon)}&${tzParam()}`, { headers: authHeaders(testerId) });
    },
    refetchInterval: 60_000,
  });
}

// Localize a UTC "HH:MM" fallback via the `at` instant, in the viewer's timezone.
function localizeClock(at: string | undefined, fallback: string): string {
  if (!at) return fallback;
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return fallback;
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * @param back  days BEFORE today to include. A month grid needs them: on the
 *              13th, the first twelve cells are in the past and rendered
 *              blank until the route learned to look backwards.
 */
export function useTidesWeek(days = 7, lat = 40.7, lon = -74.0, back = 0, enabled = true) {
  return useQuery<TidesWeek>({
    queryKey: ["tides-week", days, lat, lon, back],
    enabled,
    queryFn: async () => {
      const data = await fetchJson<TidesWeek>(`/api/tides/week?days=${days}&back=${back}&${loc(lat, lon)}&${tzParam()}`);
      for (const day of data.days ?? []) {
        if (day.crossings) {
          day.crossings = day.crossings.map(c => ({ ...c, time: localizeClock(c.at, c.time) }));
        }
      }
      return data;
    },
    refetchInterval: 300_000,
  });
}

// Server sends timed events with an `at` ISO-UTC instant. Localize date/time to the
// viewer's own timezone here, so every downstream consumer's string-based date/time
// logic stays correct regardless of the server's timezone (UTC on Railway).
function localizeSkyEvent(e: SkyEvent): SkyEvent {
  if (!e.at) return e;
  const d = new Date(e.at);
  if (Number.isNaN(d.getTime())) return e;
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return { ...e, date, time };
}

export function useSkyEvents(days = 30, lat = 40.7, lon = -74.0) {
  return useQuery<{ events: SkyEvent[] }>({
    queryKey: ["sky-events", days, lat, lon],
    queryFn: async () => {
      const data = await fetchJson<{ events: SkyEvent[] }>(`/api/tides/events?days=${days}&${loc(lat, lon)}`);
      return { events: (data.events ?? []).map(localizeSkyEvent) };
    },
    refetchInterval: 3_600_000,
  });
}

// `usePractices` lived here until 2026-08-15. Its route reads the legacy
// cultivations table — unpopulatable from the UI since the 2026-07-09 merge —
// so the hook faithfully fetched an empty list for every post-merge account.
// Its consumers read habit resonance now (HOME study M4); the server route
// remains for accounts holding pre-merge cultivation data.


export function useTodayWindows(testerId: string | null, date: string) {
  return useQuery<PlanningWindow[]>({
    queryKey: ["planning-windows", testerId, date],
    queryFn: async () => {
      // `date` stays for readability in logs; from/to are what actually bound
      // the query, in the viewer's local day rather than UTC's.
      const { from, to } = localDayRange(date);
      return fetchJson<PlanningWindow[]>(
        `/api/planning/windows?date=${date}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        { headers: authHeaders(testerId) },
      );
    },
    enabled: !!testerId,
    refetchInterval: 120_000,
  });
}

export interface GCalEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  /** Google events marked free stay visible without blocking the time. */
  busy?: boolean;
  color: string | null;
  htmlLink?: string;
  reference?: boolean;
  location?: string;
  description?: string;
  organizer?: string;
  calendarName?: string;
}

/**
 * `needsReconnect` is a THIRD state, distinct from connected/disconnected: the
 * user did connect, and Google has since dropped the grant — which happens to
 * every tester every 7 days while the OAuth app sits in Testing mode. Telling
 * them "not connected" would be a lie about what they did; showing "connected"
 * while returning no events is the bug this replaces.
 */
export type CalendarMode = "primary" | "reference" | "busy";
export interface GCalStatus {
  connected: boolean;
  mode?: CalendarMode;
  email?: string;
  configured?: boolean;
  needsReconnect?: boolean;
}

export async function loadGCalStatus(testerId: string | null, signal?: AbortSignal) {
  const status = await fetchJson<GCalStatus>("/api/integrations/google-cal/status", { headers: authHeaders(testerId), signal });
  if (typeof status?.connected !== "boolean") throw new Error("Invalid Google Calendar status");
  return status;
}

export function useGCalStatus(testerId: string | null) {
  return useQuery<GCalStatus>({
    queryKey: ["gcal-status", testerId],
    queryFn: ({ signal }) => loadGCalStatus(testerId, signal),
    enabled: !!testerId,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

export type GoogleEvents = { events: GCalEvent[]; mode?: CalendarMode; calendarCount?: number; otherCalendarsUnavailable?: string };
export class GoogleReadError extends Error {
  constructor(readonly reason: string, readonly partial?: GoogleEvents) { super("Google Calendar: " + reason); }
}

export async function loadGCalEvents(testerId: string | null, start: string, end: string, signal?: AbortSignal) {
  // The written date of a reminder can start before our local midnight
  // on a shared calendar. Timed appointments still use the exact range.
  const query = new URLSearchParams({ start, end });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone) query.set("viewerZone", zone);
  const data = await fetchJson<GoogleEvents & { error?: string; connected?: boolean }>(
    `/api/integrations/google-cal/events?${query}`,
    { headers: authHeaders(testerId), signal }
  );
  // The route answers 200 with `error` set when Google itself failed or the
  // token would not refresh. That is a failed read, not a free calendar.
  if (data.error) throw new GoogleReadError(data.error, data.otherCalendarsUnavailable && Array.isArray(data.events) ? data : undefined);
  if (data.connected === false) throw new GoogleReadError("disconnected");
  if (!Array.isArray(data.events)) throw new Error("Invalid Google Calendar events");
  return data;
}

export function useGCalEvents(testerId: string | null, start: string, end: string, enabled: boolean, mode?: CalendarMode) {
  const query = useQuery<GoogleEvents>({
    queryKey: ["gcal-events", testerId, start, end, mode ?? "primary"],
    queryFn: ({ signal }) => loadGCalEvents(testerId, start, end, signal),
    enabled: !!testerId && enabled,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchInterval: 300_000,
    retry: (count, error) => count === 0 && !(error instanceof GoogleReadError),
  });
  // Render current primary appointments in preference to stale data from a
  // previous read. Leave the query in its failed state for every time check.
  if (query.error instanceof GoogleReadError && query.error.partial) return { ...query, data: query.error.partial };
  return query;
}

export function useTidesWindows(lat = 40.7, lon = -74.0) {
  return useQuery<{ windows: Array<{ startTime: string; endTime: string; element: string; voidOfCourse: boolean; planetaryHour: string; quality: string }> }>({
    queryKey: ["tides-windows", lat, lon],
    queryFn: async () => {
      return fetchJson(`/api/tides/windows?hours=18&${loc(lat, lon)}`);
    },
    refetchInterval: 1_800_000,
  });
}
