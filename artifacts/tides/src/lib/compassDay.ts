import type { GCalEvent } from "@/hooks/useTides";
import { localDateStr, localDayRange } from "./dates";
import { alsoOpen } from "./dayList";

export interface DayTask {
  id: number;
  title: string;
  dueDate: string | null;
  originalDueDate?: string | null;
  nextStep?: string | null;
  done: string;
  completedAt?: string | null;
  planningWindowId?: number | null;
  estMinutes?: number | null;
  bestWindowType?: string | null;
}

export interface DayHabit {
  id: number;
  name: string;
  cadence: "daily" | "weekly" | "most_days" | "occasional" | "several";
  doneToday: boolean;
  bestWindowType?: string | null;
  minimumViable?: string | null;
  countToday: number;
  targetPerDay?: number | null;
  windowTarget?: number;
  windowDone?: number;
}

export interface DayPlan {
  id: number;
  title: string;
  startTime: string;
  endTime: string;
  completedAt?: string | null;
  adHoc: boolean;
  windowType: string;
  updatedAt?: string;
  timingProvenance?: { origin?: string; habitId?: number } | null;
}

export function planHabitId(plan: DayPlan | null) {
  const ref = plan?.timingProvenance;
  if (plan?.adHoc || ref?.origin !== "habit") return null;
  const id = ref.habitId;
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** The first unexpired time for each habit. A second occurrence can be
 * scheduled after the first ends, even on the same day. */
export function nextHabitTimes(agenda: Commitment[], now: number) {
  const times = new Map<number, number>();
  for (const item of agenda) {
    if (item.kind !== "plan" || item.end <= now) continue;
    const id = planHabitId(item.plan);
    if (id && !times.has(id)) times.set(id, item.start);
  }
  return times;
}

export interface Interval {
  start: number;
  end: number;
}

export function overlaps(a: Interval, b: Interval) {
  return a.start < b.end && b.start < a.end;
}

export type Commitment = Interval & {
  key: string;
  title: string;
  busy: boolean;
  allDay: boolean;
} & (
  | { kind: "google"; event: GCalEvent }
  | { kind: "plan"; plan: DayPlan; tasks: DayTask[] }
);

// A meeting can move after a reservation was confirmed. Flag only the
// portion that is still ahead, using the same busy intervals as the editor.
export function upcomingConflict(item: Commitment, busy: Commitment[], now: number) {
  if (item.kind !== "plan" || !item.busy || item.end <= now) return;
  return busy.find(other => other.busy && item.key !== other.key &&
    other.end > now && overlaps(item, other));
}

export function dayBounds(date: string): Interval {
  const range = localDayRange(date);
  return { start: Date.parse(range.from), end: Date.parse(range.to) };
}

// All-day Google dates are floating calendar dates with an exclusive end.
// Parsing a bare YYYY-MM-DD as a timestamp would put it on the previous evening.
function googleTime(value: string) {
  return Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + "T00:00:00" : value);
}

export function googleIsInstant(event: Pick<GCalEvent, "start" | "end">) {
  return googleTime(event.start) === googleTime(event.end);
}

// A reminder can have a time or just a date and take up no minutes.
// At midnight it belongs to the new day, never to both days.
function occursOnDay(bounds: Interval, entry: Interval) {
  return entry.start === entry.end
    ? entry.start >= bounds.start && entry.start < bounds.end
    : entry.start < entry.end && overlaps(bounds, entry);
}

/** Month and week use the same half-open local days as Today. Only visit
 * dates on screen, even for a multi-year subscription or all-day event. */
export function calendarGoogleDays(dates: string[], events: GCalEvent[]) {
  const map = new Map<string, GCalEvent[]>();
  const spans = events.map(event => ({
    event, start: googleTime(event.start), end: googleTime(event.end),
  }));
  for (const date of dates) {
    const range = dayBounds(date);
    map.set(date, spans.filter(e => occursOnDay(range, e)).map(e => e.event));
  }
  return map;
}

export function eventGridMinutes(event: GCalEvent, date: string) {
  const range = dayBounds(date);
  const start = new Date(event.start), end = new Date(event.end);
  return {
    start: +start <= range.start ? 0 : start.getHours() * 60 + start.getMinutes(),
    end: +end >= range.end ? 1440 : end.getHours() * 60 + end.getMinutes(),
  };
}

export function daySchedule(date: string, tasks: DayTask[], plans: DayPlan[], events: GCalEvent[], plansKnown = true) {
  const bounds = dayBounds(date);
  const blocks = new Map(plans.map(p => [p.id, p]));
  const links = new Map<number, DayTask[]>();
  for (const task of tasks) {
    if (!task.planningWindowId) continue;
    const linked = links.get(task.planningWindowId) ?? [];
    linked.push(task);
    links.set(task.planningWindowId, linked);
  }

  const commitments: Commitment[] = [];
  for (const plan of plans) {
    commitments.push({
      key: "plan-" + plan.id, kind: "plan", title: plan.title, plan,
      tasks: links.get(plan.id) ?? [], allDay: false, busy: !plan.adHoc,
      start: Date.parse(plan.startTime), end: Date.parse(plan.endTime),
    });
  }
  for (const event of events) {
    const start = googleTime(event.start), end = googleTime(event.end);
    commitments.push({
      key: "google-" + event.id, title: event.title, kind: "google", event,
      busy: !event.reference && event.busy !== false && start < end,
      allDay: event.allDay, start, end,
    });
  }
  // Google reminders and Log Done can have no duration. A Compass
  // reservation still needs an end later than its start.
  let invalid = false;
  const valid = commitments.filter(c => {
    if (c.start < c.end || (c.start === c.end && (c.kind === "google" || c.plan.adHoc))) return true;
    // The full calendar can include old zero-length reservations. Never
    // treat a broken interval as free time, or let a different day's
    // mistake disable all scheduling forever.
    if (!Number.isFinite(c.start) || !Number.isFinite(c.end) ||
        (c.start >= bounds.start && c.end < bounds.end)) invalid = true;
    return false;
  });
  const agenda = valid.filter(c => occursOnDay(bounds, c)).sort((a, b) => a.start - b.start);
  const inAgenda = new Set(agenda.flatMap(c => c.kind === "plan" ? c.tasks.map(t => t.id) : []));
  // An actual foreign key joins a task to its block. A matching title never
  // does. Keep a deadline in sight if its block is on a different day.
  const due = tasks.filter(t => !inAgenda.has(t.id) && t.dueDate === date);
  // Deleting a calendar block can leave a stale link on its task. Only a
  // complete calendar can tell us that an id no longer resolves.
  const unscheduled = tasks.filter(t => t.done !== "true" && (!t.planningWindowId ||
    (plansKnown && !blocks.has(t.planningWindowId))));
  const backlog = alsoOpen(unscheduled, date, date, plansKnown ? blocks : undefined);

  // Keep unfinished work from older appointments reachable without
  // moving it into today or changing its deadline. Only a private, open
  // appointment can move with a single task.
  const previous: DayTask[] = [];
  const movable = new Map<number, DayPlan>();
  for (const task of tasks) {
    if (task.done === "true" || !task.planningWindowId) continue;
    const plan = blocks.get(task.planningWindowId);
    if (!plan || plan.adHoc || !(Date.parse(plan.endTime) <= bounds.start)) continue;
    if (task.dueDate !== date) previous.push(task);
    if (!plan.completedAt && !planHabitId(plan) && links.get(plan.id)?.length === 1)
      movable.set(task.id, plan);
  }
  // Keep a way to undo a check-off from the undated or past-due list.
  const finished = tasks.filter(t => t.done === "true" && !!t.completedAt &&
    localDateStr(new Date(t.completedAt)) === date && t.dueDate !== date && !inAgenda.has(t.id));
  // Keep a short list visible when it would otherwise look as if there
  // were no tasks at all. Its original dates and group labels stay put.
  const openCount = previous.length + backlog.overdue.length + backlog.undated.length;
  const hasTimedTasks = inAgenda.size > 0;
  const expandOpenTasks = !hasTimedTasks && !due.length && openCount > 0 && openCount <= 3;
  return {
    blocks, bounds, due, backlog, unscheduled, finished, previous, movable,
    hasTimedTasks, expandOpenTasks,
    allDay: agenda.filter(c => c.allDay),
    timed: agenda.filter(c => !c.allDay),
    busy: agenda.filter(c => c.busy),
    invalid,
  };
}

/** One axis for every activity. Use elapsed time so the repeated fall hour
 * occupies room, and clip each busy block to the displayed part of today. */
export function comparisonAxis(picks: Interval[], busy: Interval[], day: Interval) {
  if (!picks.length) return null;
  const hour = 3_600_000;
  const earliest = Math.min(...picks.map(p => p.start)) - day.start;
  const latest = Math.max(...picks.map(p => p.end)) - day.start;
  const start = day.start + Math.max(0, Math.floor(earliest / hour) - 1) * hour;
  const end = Math.min(day.end, day.start + (Math.ceil(latest / hour) + 1) * hour);
  const place = (item: Interval) => ({
    left: (Math.max(start, item.start) - start) * 100 / (end - start) + "%",
    width: (Math.min(end, item.end) - Math.max(start, item.start)) * 100 / (end - start) + "%",
  });
  return {
    ticks: [start, (start + end) / 2, end],
    booked: busy.filter(b => overlaps(b, { start, end })).map(place),
    place,
  };
}

export function clockInput(ms: number) {
  const d = new Date(ms);
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

// Use a local wall clock for entry and elapsed minutes for the duration.
// Check the round trip so spring-forward cannot silently change a choice.
export function makeSlot(date: string, time: string, minutes: number, original?: number): Interval | null {
  if (!/^\d{2}:\d{2}$/.test(time) || !Number.isInteger(minutes) || minutes < 1) return null;
  // Editing the second 1:30 am when clocks fall back must keep that
  // occurrence. Parsing its local HH:MM alone would move it an hour earlier.
  const start = original != null && clockInput(original) === time ? original : Date.parse(date + "T" + time + ":00");
  const end = start + minutes * 60_000;
  if (!Number.isFinite(start) || localDateStr(new Date(start)) !== date ||
      clockInput(start) !== time || end > dayBounds(date).end) return null;
  return { start, end };
}

export function firstGap(from: number, until: number, minutes: number, busy: Interval[]) {
  if (!Number.isInteger(minutes) || minutes < 1) return null;
  const length = minutes * 60_000;
  const roundUp = (time: number) => Math.ceil(time / 300_000) * 300_000;
  let start = roundUp(from);
  for (const block of [...busy].sort((a, b) => a.start - b.start)) {
    if (start + length <= block.start) break;
    if (start < block.end) start = roundUp(block.end);
  }
  return start + length <= until ? start : null;
}
