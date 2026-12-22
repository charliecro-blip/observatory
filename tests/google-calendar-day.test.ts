import { describe, it, expect, vi, afterEach } from "vitest";
import { readGoogleCalendars, busyTimes } from "../artifacts/api-server/src/lib/googleCalendar";
import { calendarGoogleDays, eventGridMinutes, daySchedule } from "../artifacts/tides/src/lib/compassDay";
import { localDateStr } from "../artifacts/tides/src/lib/dates";
import { weekAvailability } from "../artifacts/tides/src/lib/waveVisit";

const options = {
  token: "test", mode: "primary" as const, signal: new AbortController().signal,
  start: "2026-03-08T06:00:00Z", end: "2026-03-10T05:00:00Z",
};
const day = { id: "closed", summary: "Closed", start: { date: "2026-03-08" }, end: { date: "2026-03-09" } };
const event = {
  id: "one", iCalUID: "series", summary: "Book club",
  start: { dateTime: "2026-03-09T15:00:00Z" }, end: { dateTime: "2026-03-09T16:00:00Z" },
};
const selected = { id: "shared@group.calendar.google.com", summary: "Club", summaryOverride: "Local club", selected: true };
const calls: URL[] = [];
function provider(respond: (url: URL) => unknown) {
  vi.stubGlobal("fetch", async (url: string, opts: RequestInit) => {
    const u = new URL(url);
    expect(u.origin).toBe("https://www.googleapis.com");
    expect(opts.headers).toMatchObject({ Authorization: "Bearer test" });
    calls.push(u);
    const reply = respond(u);
    return reply instanceof Response ? reply : Response.json(reply);
  });
}
afterEach(() => { calls.length = 0; vi.unstubAllGlobals(); });

describe("the calendars on Today", () => {
  it("consults only primary by default, follows even a short first page, and honors busy, free and declined events", async () => {
    provider(u => u.searchParams.has("pageToken") ? {
      items: [day, { ...event, transparency: "transparent" },
        { ...event, id: "ignored", attendees: [{ self: true, responseStatus: "declined" }] },
        { ...day, status: "cancelled", id: "gone" }], timeZone: "America/Chicago",
    } : { items: [], nextPageToken: "next" });
    const result = await readGoogleCalendars(options);
    expect(calls).toHaveLength(2);
    expect(calls.every(url => url.pathname.endsWith("/primary/events"))).toBe(true);
    expect(calls[1].searchParams.get("pageToken")).toBe("next");
    expect(Date.parse(calls[1].searchParams.get("timeMin")!)).toBe(Date.parse(options.start) - 1000);
    expect(result.entries.map(e => e.event.title)).toEqual(["Closed", "Book club"]);
    expect(busyTimes(result)).toEqual([{ startMs: +new Date(options.start), endMs: +new Date("2026-03-09T05:00:00Z") }]);
    expect(daySchedule("2026-03-08", [], [], result.entries.map(e => e.event)).allDay).toHaveLength(1);
  });

  it.each(["reference", "busy"] as const)("uses checked calendars in %s mode, without duplicating an invitation", async mode => {
    provider(u => {
      if (u.pathname.endsWith("/calendarList")) return u.searchParams.has("pageToken") ? { items: [selected] }
        : { items: [
          { ...selected, id: "owner", primary: true }, { ...selected, selected: false }, { ...selected, hidden: true },
          { ...selected, deleted: true }], nextPageToken: "second" };
      if (u.pathname.endsWith("/primary/events")) return { items: [event] };
      expect(u.pathname).toContain("shared%40group.calendar.google.com");
      return { items: [
        { ...event, id: "copy" },
        { ...event, start: { dateTime: "2026-03-09T17:00:00Z" }, end: { dateTime: "2026-03-09T18:00:00Z" } },
      ] };
    });
    const data = await readGoogleCalendars({ ...options, mode });
    expect(data.calendarCount).toBe(2);
    expect(calls).toHaveLength(4);
    const events = data.entries.map(e => e.event);
    expect(events).toHaveLength(2);
    expect(events[0].id).toBe("one");
    expect(events[1].id).not.toBe(events[0].id);
    expect(events[1]).toMatchObject({ calendarName: "Local club", busy: mode === "busy", reference: mode === "reference" });
    expect(busyTimes(data)).toHaveLength(mode === "busy" ? 2 : 1);
    const week = weekAvailability("2026-03-09", [], events);
    expect(JSON.stringify(week)).not.toContain("club");
    expect(JSON.stringify(week)).toContain(String(Date.parse(event.start.dateTime)));
  });

  it.each(["reference", "busy"] as const)("keeps a date and nine times without a duration in %s mode, without reserving time", async mode => {
    const date = "2026-03-09";
    const reminders = Array.from({ length: 9 }, (_, i) => {
      const dateTime = new Date(date + "T0" + i + ":00").toISOString();
      return { id: "time-" + i, start: { dateTime }, end: { dateTime } };
    });
    provider(u => u.pathname.endsWith("/calendarList") ? { items: [selected] }
      : u.pathname.endsWith("/primary/events") ? { items: [event] }
      : { items: [{ id: "anniversary", start: { date }, end: { date } }, ...reminders] });
    const result = await readGoogleCalendars({ ...options, mode });
    const events = result.entries.map(e => e.event);
    const dates = ["2026-03-08", date, "2026-03-10"];
    const schedule = daySchedule(date, [], [], events);
    expect(schedule.invalid).toBe(false);
    expect(schedule.allDay).toHaveLength(1);
    expect(schedule.timed).toHaveLength(10);
    expect(schedule.timed[0].start).toEqual(schedule.bounds.start);
    expect([...calendarGoogleDays(dates, events).values()].map(rows => rows.length)).toEqual([0, 11, 0]);
    expect(events.filter(e => e.busy)).toEqual([expect.objectContaining({ id: "one" })]);
    expect(schedule.busy).toHaveLength(1);
    expect(busyTimes(result)).toEqual([{ startMs: Date.parse(event.start.dateTime), endMs: Date.parse(event.end.dateTime) }]);
    expect(weekAvailability(date, [], events)?.busy).toEqual([{ start: Date.parse(event.start.dateTime), end: Date.parse(event.end.dateTime) }]);
  });

  it("includes a reminder right at the lower boundary without carrying over an appointment ending then", async () => {
    const boundary = { dateTime: options.start };
    const items = [
      { id: "yesterday", start: { dateTime: "2026-03-08T05:00:00Z" }, end: boundary },
      { id: "midnight", start: boundary, end: boundary },
    ];
    // Google applies an exclusive lower bound to END times, to the second.
    provider(u => {
      const min = Math.floor(Date.parse(u.searchParams.get("timeMin")!) / 1000);
      return { items: items.filter(item => Date.parse(item.end.dateTime) / 1000 > min) };
    });
    const result = await readGoogleCalendars(options);
    expect(result.entries.map(e => e.event.id)).toEqual(["midnight"]);
    expect(busyTimes(result)).toEqual([]);
    const availability = await readGoogleCalendars({ ...options, availabilityOnly: true });
    expect(calls[1].searchParams.get("timeMin")).toBe(options.start);
    expect(busyTimes(availability)).toEqual([]);
  });

  it("accepts equivalent offsets from a cached response and still rejects reversed or unreadable events", () => {
    const date = "2026-03-09";
    const point = { id: "p", title: "Reminder", start: "2026-03-09T09:00:00-05:00", end: "2026-03-09T14:00:00Z", allDay: false, busy: true, color: null };
    const schedule = daySchedule(date, [], [], [point]);
    expect(schedule.invalid).toBe(false);
    expect(schedule.timed).toHaveLength(1);
    expect(schedule.busy).toEqual([]);
    for (const end of ["2026-03-09T13:59:00Z", "unreadable"]) {
      const events = [{ ...point, end }];
      expect(daySchedule(date, [], [], events).invalid).toBe(true);
      expect(calendarGoogleDays([date], events).get(date)).toEqual([]);
      expect(weekAvailability(date, [], events)).toBeNull();
    }
  });

  it("preserves a floating date from another zone and rejects a reversed interval from the provider", async () => {
    const date = { date: "2026-03-08" };
    provider(() => ({ timeZone: "Asia/Kolkata", items: [{ id: "date", start: date, end: date }] }));
    const result = await readGoogleCalendars(options);
    expect(result.entries[0].event).toMatchObject({ allDay: true, busy: false });
    expect(daySchedule(date.date, [], [], result.entries.map(e => e.event)).allDay).toHaveLength(1);
    provider(() => ({ items: [{ ...event, start: event.end, end: event.start }] }));
    await expect(readGoogleCalendars(options)).rejects.toMatchObject({ reason: "fetch_failed" });
  });

  it("finds a UTC subscription’s Tuesday date on Tuesday in Chicago and keeps timed events on local time", async () => {
    const dates = ["2026-12-21", "2026-12-22", "2026-12-23"];
    const pin = { id: "pin", start: { date: dates[1] }, end: { date: dates[1] } };
    const night = { id: "evening", start: { dateTime: dates[1] + "T03:00Z" }, end: { dateTime: dates[1] + "T04:00Z" } };
    const closed = { id: "closed", start: { date: dates[0] }, end: { date: dates[1] } };
    provider(u => {
      if (u.pathname.endsWith("/calendarList")) return { items: [{ ...selected, timeZone: "UTC" }] };
      if (u.pathname.endsWith("/primary/events")) return { items: [] };
      const min = Date.parse(u.searchParams.get("timeMin")!), max = Date.parse(u.searchParams.get("timeMax")!);
      return { timeZone: "UTC", items: [pin, night, closed].filter(e =>
        Date.parse("date" in e.end ? e.end.date : e.end.dateTime) > min &&
        Date.parse("date" in e.start ? e.start.date : e.start.dateTime) < max) };
    });
    const readDay = async (i: number) => {
      const data = await readGoogleCalendars({ ...options, mode: "reference", viewerZone: "America/Chicago",
        start: dates[i] + "T06:00:00Z", end: dates[i+1] + "T06:00:00Z" });
      return data.entries.map(e => e.event.start).sort();
    };
    expect(await readDay(0)).toEqual([dates[0], night.start.dateTime]);
    expect(await readDay(1)).toEqual([dates[1]]);
  });

  it("covers the same written date across the date line without returning other appointments", async () => {
    // A July 2 marker at midnight in UTC-11 is later than July 2 ends in UTC+14.
    const date = "2026-07-02";
    const point = { id: "pin", start: { date }, end: { date } };
    const outside = { id: "other", start: { dateTime: date + "T10:00Z" }, end: { dateTime: date + "T11:00Z" } };
    provider(u => ({ timeZone: "Pacific/Pago_Pago", items:
      Date.parse(u.searchParams.get("timeMax")!) > Date.parse(date + "T11:00Z") ? [point, outside] : [] }));
    const result = await readGoogleCalendars({ ...options, viewerZone: "Pacific/Kiritimati",
      start: "2026-07-01T10:00Z", end: date + "T10:00Z" });
    expect(result.entries.map(e => e.event.id)).toEqual(["pin"]);
    expect(busyTimes(result)).toEqual([]);
  });

  it("does not need the secondary calendar list to calculate availability in reference mode", async () => {
    provider(() => ({ items: [event] }));
    const result = await readGoogleCalendars({ ...options, mode: "reference", availabilityOnly: true });
    expect(busyTimes(result)).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0].searchParams.get("fields")).not.toContain("summary");
  });

  it("keeps an unreadable shared calendar or failed continuation from looking like a free day", async () => {
    provider(u => u.pathname.endsWith("/calendarList") ? { items: [{ ...selected, accessRole: "freeBusyReader" }] } : { items: [] });
    await expect(readGoogleCalendars({ ...options, mode: "busy", availabilityOnly: true })).rejects.toMatchObject({ reason: "calendar_access" });
    provider(u => u.searchParams.has("pageToken") ? new Response("", { status: 503 }) : { items: [day], nextPageToken: "more" });
    await expect(readGoogleCalendars(options)).rejects.toMatchObject({ reason: "fetch_failed" });
    provider(() => new Response(null, { status: 401 }));
    await expect(readGoogleCalendars(options)).rejects.toMatchObject({ reason: "grant_expired" });
  });

  it("preserves primary events when another calendar fails but never treats the partial response as availability", async () => {
    provider(u => u.pathname.endsWith("/primary/events") ? { items: [event] } : new Response(null, { status: 503 }));
    const result = await readGoogleCalendars({ ...options, mode: "busy" });
    expect(result.problem).toBe("fetch_failed");
    expect(result.entries[0].event.title).toBe("Book club");
    expect(() => busyTimes(result)).toThrow();
  });

  it("shows a two-day event on the same dates in Today and Calendar and clips an overnight meeting at midnight", () => {
    const dates = ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22"];
    const events = [
      { id: "a", title: "Away", allDay: true, start: dates[1], end: dates[3], color: null },
      { id: "b", title: "Night shift", allDay: false, start: new Date(dates[1]+"T22:00").toISOString(), end: new Date(dates[2]+"T07:00").toISOString(), color: null },
    ];
    const map = calendarGoogleDays(dates, events);
    expect([...map.values()].map(days => days.length)).toEqual([0, 2, 2, 0]);
    expect(dates.map(d => daySchedule(d, [], [], events).busy.length)).toEqual([0, 2, 2, 0]);
    expect(eventGridMinutes(events[1], dates[1])).toEqual({ start: 1320, end: 1440 });
    expect(eventGridMinutes(events[1], dates[2])).toEqual({ start: 0, end: 420 });
    expect(localDateStr(new Date(events[1].start))).toBe(dates[1]);
  });
});
