import { busyTimes, type readGoogleCalendars } from "./googleCalendar.js";
import { dayKeyInZone } from "./localClock.js";
import { localDayStarts } from "./localday.js";

type Span = { from: number; until: number };
type Block = { start: number; end: number };

// Seven local dates including today. A change of clocks can add or remove an hour.
export function intakeRange(now: Date, zone: string) {
  const days = localDayStarts(dayKeyInZone(now, zone), 8, zone);
  return { from: days[0]!, until: days[7]!, checkedAt: +now };
}

// Count fully occupied dates in the chosen city. A date-only event in a
// different time zone may only cover part of a local day.
export function fullDates(span: Span, zone: string, merged: Block[]): number {
  const days = localDayStarts(dayKeyInZone(new Date(span.from), zone), 8, zone);
  return days.slice(0, 7).filter((start, i) =>
    merged.some(row => row.start <= start && row.end >= days[i + 1]!)).length;
}

// Split before merging so a date-only hold never hides timed appointments
// when someone excludes all-day events. Both entry paths use this rule.
export function waveBlocks(span: Span, zone: string, google: Awaited<ReturnType<typeof readGoogleCalendars>> | null) {
  const blocks = (allDay: boolean) => mergeBusyTimes(span, google ? busyTimes({
    ...google, entries: google.entries.filter(({ event }) => event.allDay === allDay),
  }).map(b => ({ start: b.startMs, end: b.endMs })) : []);
  const holds = blocks(true);
  return { timed: blocks(false), holds, days: fullDates(span, zone, holds) };
}

// Pass only the union of occupied minutes across sources, without identifiers,
// source calendars or details of individual events.
export function mergeBusyTimes({ from, until }: Span, rows: Block[]): Block[] {
  const result: Block[] = [];
  const ordered = rows.map(({ start, end }) => {
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
      throw new Error("Invalid calendar interval");
    }
    return { start: Math.max(start, from), end: Math.min(end, until) };
  }).sort((a, b) => a.start - b.start);
  for (const row of ordered) {
    if (row.end <= row.start) continue;
    const last = result.at(-1);
    if (last && row.start <= last.end) last.end = Math.max(last.end, row.end);
    else result.push(row);
  }
  return result;
}
