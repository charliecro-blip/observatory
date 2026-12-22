import { createHash } from "node:crypto";
import { civilMidnightUTC, dayKeyInZone } from "./localClock.js";

// Primary is the entire pre-existing contract. Other calendars checked in
// Google can be shown as context or included in the availability calculation.
export type CalendarMode = "primary" | "reference" | "busy";
export const isCalendarMode = (v: unknown): v is CalendarMode =>
  v === "primary" || v === "reference" || v === "busy";

const BASE = "https://www.googleapis.com/calendar/v3/";
interface Source {
  id: string;
  timeZone?: string;
  summary?: string;
  summaryOverride?: string;
  accessRole?: string;
  primary?: boolean;
  selected?: boolean;
  hidden?: boolean;
  deleted?: boolean;
}
interface Entry {
  id: string;
  iCalUID?: string;
  status?: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  transparency?: string;
  attendees?: { self?: boolean; responseStatus?: string }[];
  colorId?: string;
  htmlLink?: string;
  location?: string;
  organizer?: { email?: string; self?: boolean };
}
type Page<T> = { items: T[]; timeZone?: string; nextPageToken?: string };
export class CalendarReadError extends Error {
  constructor(readonly reason: "fetch_failed" | "grant_expired" | "calendar_limit" | "event_limit" | "calendar_access") {
    super(reason);
  }
}

async function read<T>(path: string, query: Record<string, string>, token: string, signal: AbortSignal) {
  const url = new URL(path, BASE);
  url.search = new URLSearchParams(query).toString();
  const response = await fetch(url.toString(), { headers: { Authorization: "Bearer " + token }, signal });
  if (!response.ok) throw new CalendarReadError(response.status === 401 ? "grant_expired" : "fetch_failed");
  return await response.json() as T;
}

export async function primaryEmail(token: string) {
  // Calendar read access already covers this. No additional identity scope.
  const calendar = await read<{ id: string }>("calendars/primary", { fields: "id" }, token, AbortSignal.timeout(4000));
  return typeof calendar.id === "string" ? calendar.id : null;
}

async function sources(token: string, signal: AbortSignal): Promise<Source[]> {
  const checked: Source[] = [];
  const params: Record<string, string> = {
    maxResults: "250",
    fields: "nextPageToken,items(id,summary,summaryOverride,accessRole,selected,primary,deleted,hidden,timeZone)",
  };
  do {
    const page = await read<Page<Source>>("users/me/calendarList", params, token, signal);
    for (const source of page.items) {
      if (!source.selected || source.primary || source.hidden || source.deleted) continue;
      if (!source.id || source.accessRole === "freeBusyReader" || source.accessRole === "none") {
        throw new CalendarReadError("calendar_access");
      }
      checked.push(source);
      if (checked.length > 24) throw new CalendarReadError("calendar_limit");
    }
    params.pageToken = page.nextPageToken ?? "";
  } while (params.pageToken);
  return checked;
}

const COLORS: Record<string, string> = {
  "1":"#a4bdfc","2":"#7ae7bf","3":"#dbadff","4":"#ff887c",
  "5":"#fbd75b","6":"#ffb878","7":"#46d6db","8":"#e1e1e1",
  "9":"#5484ed","10":"#51b749","11":"#dc2127",
};
type Options = {
  token: string; start: string; end: string; mode: CalendarMode;
  signal: AbortSignal; availabilityOnly?: boolean; viewerZone?: string;
};

// Google filters an all-day entry at midnight in the source calendar.
// A UTC calendar's Tuesday can therefore be returned on Monday in Chicago.
// Fetch both boundary midnights, then return only the requested local dates.
function displayRange(source: Source, { start, end, viewerZone, availabilityOnly }: Options) {
  const from = Date.parse(start), until = Date.parse(end);
  if (availabilityOnly) return { from, until, timeMin: start, timeMax: end };
  const first = viewerZone && dayKeyInZone(new Date(from), viewerZone);
  const last = viewerZone && dayKeyInZone(new Date(until - 1), viewerZone);
  let min = from, max = until;
  if (first && last) {
    // The primary calendar is read directly, without a calendar-list
    // request. Bound an unknown zone by the possible offsets from UTC.
    const limit = 14 * 60 * 60 * 1000;
    const earliest = source.timeZone ? toInstant(first, true, source.timeZone) : Date.parse(first) - limit;
    const latest = source.timeZone ? toInstant(last, true, source.timeZone) : Date.parse(last) + limit;
    min = Math.min(from, earliest);
    max = Math.max(until, latest + 1000);
  }
  // The lower bound excludes end times equal to it, to the second.
  return { from, until, first, last, timeMin: new Date(min - 1000).toISOString(), timeMax: new Date(max).toISOString() };
}

async function readEvents(source: Source, options: Options) {
  const { token, signal, mode, availabilityOnly } = options;
  const prefix = source.primary ? "" : createHash("sha256").update(source.id).digest("hex").slice(0, 20) + "-";
  const reference = !source.primary && mode === "reference";
  const path = "calendars/" + encodeURIComponent(source.id) + "/events";
  const info = availabilityOnly ? "" : ",summary,colorId,htmlLink,location,organizer(email,self)";
  const { from, until, first, last, timeMin, timeMax } = displayRange(source, options);
  const params: Record<string, string> = {
    timeMin, timeMax, singleEvents: "true", orderBy: "startTime", maxResults: "500",
    fields: "nextPageToken,timeZone,items(id,iCalUID,status,start,end,transparency,attendees(self,responseStatus)" + info + ")",
  };
  const entries = [];
  // Even a short page can have a continuation token.
  let pages = 0;
  do {
    if (++pages > 20) throw new CalendarReadError("event_limit");
    const page = await read<Page<Entry>>(path, params, token, signal);
    for (const item of page.items) {
      if (item.status === "cancelled" || item.attendees?.some(a => a.self && a.responseStatus === "declined")) continue;
      const start = item.start?.dateTime ?? item.start?.date;
      const end = item.end?.dateTime ?? item.end?.date;
      if (!item.id || !start || !end || !!item.start?.dateTime !== !!item.end?.dateTime) {
        throw new CalendarReadError("fetch_failed");
      }
      const startMs = Date.parse(start), endMs = Date.parse(end);
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
        throw new CalendarReadError("fetch_failed");
      }
      const allDay = !item.start?.dateTime;
      const instant = startMs === endMs;
      if (allDay && first && last) {
        if (start > last || (instant ? start < first : end <= first)) continue;
      } else if (!availabilityOnly && !allDay) {
        if (startMs >= until || (instant ? startMs < from : endMs <= from)) continue;
      } else if (!availabilityOnly && !instant && page.timeZone && toInstant(end, true, page.timeZone) <= from) {
        continue;
      }
      const event = {
        id: prefix + item.id, start, end, allDay,
        title: item.summary?.trim() || "Untitled event", reference,
        busy: !instant && !reference && item.transparency !== "transparent",
        color: item.colorId ? COLORS[item.colorId] : null,
        htmlLink: item.htmlLink, location: item.location,
        organizer: item.organizer?.self ? "self" : item.organizer?.email,
        calendarName: source.primary ? undefined : source.summaryOverride || source.summary || "Shared calendar",
      };
      // Copies of an invitation may exist in several calendars. The primary
      // copy wins, including its free/busy choice. Preserve recurring dates.
      const key = JSON.stringify([item.iCalUID || event.id, startMs, endMs, event.allDay]);
      entries.push({ key, event, zone: page.timeZone });
    }
    params.pageToken = page.nextPageToken ?? "";
  } while (params.pageToken);
  return entries;
}

export async function readGoogleCalendars(options: Options) {
  const { token, signal, mode, availabilityOnly } = options;
  const includeOthers = mode === "busy" || (mode === "reference" && !availabilityOnly);
  const primary = { id: "primary", primary: true };
  // A secondary outage must not erase a perfectly good primary calendar.
  // In busy mode a partial response is display-only: no availability claim.
  async function otherEvents() {
    if (!includeOthers) return { count: 0, events: [] };
    const others = await sources(token, signal);
    const events = [];
    // Limit fan-out on accounts with a long list of public subscriptions.
    for (let i = 0; i < others.length; i += 4) {
      const results = await Promise.all(others.slice(i, i + 4).map(source => readEvents(source, options)));
      for (const result of results) events.push(...result);
    }
    return { count: others.length, events };
  }
  const [entries, others] = await Promise.all([
    readEvents(primary, options),
    otherEvents().catch((error: unknown) => {
      if (availabilityOnly) throw error;
      return { count: 0, events: [], problem: error instanceof CalendarReadError ? error.reason : "fetch_failed" };
    }),
  ]);
  entries.push(...others.events);
  const seen = new Set<string>();
  return {
    calendarCount: others.count + 1,
    problem: "problem" in others ? others.problem : undefined,
    entries: entries.filter(({ key }) => {
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => Date.parse(a.event.start) - Date.parse(b.event.start)),
  };
}

function toInstant(value: string, allDay: boolean, zone?: string): number {
  if (!allDay) return Date.parse(value);
  if (!zone) throw new CalendarReadError("fetch_failed");
  const [y, m, d] = value.split("-").map(Number);
  return +civilMidnightUTC(y, m, d, zone);
}

export function busyTimes({ entries, problem }: Awaited<ReturnType<typeof readGoogleCalendars>>) {
  if (problem) throw new CalendarReadError(problem);
  return entries.flatMap(({ event, zone }) => {
    if (!event.busy) return [];
    const startMs = toInstant(event.start, event.allDay, zone);
    const endMs = toInstant(event.end, event.allDay, zone);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) throw new CalendarReadError("fetch_failed");
    return endMs > startMs ? [{ startMs, endMs }] : [];
  });
}
