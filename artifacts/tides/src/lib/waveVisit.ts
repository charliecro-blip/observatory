import { addDaysLocal, localDateStr } from "./dates";
import { clockInput, dayBounds, daySchedule, type DayHabit, type DayPlan, type Interval } from "./compassDay";
import type { GCalEvent } from "@/hooks/useTides";

// The web app under /waves is a separate document. Exchange a proposal in
// this tab, never in the URL. The phone app has its own calendar and storage.
export const VISIT_KEY = "compass:astrowaves:visit";
export const REVIEW_KEY = "compass:astrowaves:review";
export const RESUME_KEY = "compass:astrowaves:resume";
export const VISIT_TTL = 2 * 60 * 60_000;
export const VISIT_DAYS = 7;
export const WAVES_URL = "/waves/index.html?from=compass";

export type WaveDestination =
  | { view: "today" | "setup" | "almanac" }
  | { view: "week"; want?: string }
  | { view: "wave"; waveId: string }
  | { view: "find"; want: string; minutes: number; oneOff?: boolean };

// Only Compass reads the local resume record. Reattach by id after fetching
// current data. A task's title is never used to guess the association.
export type ScheduleInput = (
  | { kind: "task" | "habit"; id: number; windowId: number | null }
  | { kind: "event"; name: string }
) & { minutes: number; time: string; instant?: number };

export type ResumeEditor = ScheduleInput & { want: string; selected?: boolean };

export interface DayDrafts {
  task?: { text: string; useDate: boolean };
  habit?: { name: string; cadence: DayHabit["cadence"]; target: string };
  search?: { text: string; calendarScope: string | null };
  compare?: boolean;
  log?: boolean;
}

export interface ResumeDay {
  owner: string;
  sent: number;
  date: string;
  drafts: DayDrafts;
  setup?: boolean;
  editor?: ResumeEditor;
  review?: ReviewDraft;
  origin?: string;
  anchor: "day-suggestions" | "day-waves" | "day-tasks" | "day-habits" | "day-calendar";
}

export interface WaveProposal {
  title: string;
  want: string;
  start: number;
  minutes: number;
  reason: string;
  step: string;
  sourceZone: string;
  // Sharing a category with a saved activity never makes it a booking for that activity.
  oneOff?: true;
}

// All fields stay on the Compass side. A different time for the same
// activity replaces only the clock and duration in an edited review.
export interface ReviewDraft {
  proposal: WaveProposal;
  name: string;
  time: string;
  instant?: number;
  duration: string;
  includeWaves: boolean;
}

export interface WaveBooking extends Interval {
  want: string;
}

export interface WaveArrival {
  draft?: ReviewDraft;
  booked?: WaveBooking;
  resume?: ResumeDay;
  proposal?: WaveProposal;
  expired?: boolean;
  enable?: boolean;
  openWaves?: boolean;
}

export function proposalFrom(value: unknown, now: number): WaveProposal | undefined {
  if (!value || typeof value !== "object") return;
  const { title, want, start, minutes, reason, step, sourceZone } = value as WaveProposal;
  if (typeof title !== "string" || !title.trim() || title.length > 500 ||
      typeof want !== "string" || !/^[a-z][a-z0-9-]{0,39}$/.test(want) ||
      !Number.isSafeInteger(start) || start % 60_000 !== 0 ||
      start < now - VISIT_TTL || start > now + 93 * 86_400_000 ||
      !Number.isInteger(minutes) || minutes < 1 || minutes > 1440 ||
      typeof reason !== "string" || reason.length > 500 ||
      typeof step !== "string" || step.length > 500 ||
      ("oneOff" in value && value.oneOff !== true) ||
      typeof sourceZone !== "string" || !sourceZone || sourceZone.length > 80) return;
  try { new Intl.DateTimeFormat("en-US", { timeZone: sourceZone }); } catch { return; }
  return { title: title.trim(), want, start, minutes, reason, step, sourceZone,
    ...("oneOff" in value ? { oneOff: true as const } : {}) };
}

// Use the same date handling and marked-free rules as Today. Split at
// midnight so an overnight event is also visible on the following day.
// Nothing identifying a meeting leaves Compass, even for an all-day event.
export function weekAvailability(date: string, plans: DayPlan[], events: GCalEvent[],
  linksForDate?: (date: string) => Record<number, string>) {
  const busy: Interval[] = [];
  const booked: WaveBooking[] = [];
  for (let d = 0; d < VISIT_DAYS; d++) {
    const key = addDaysLocal(date, d);
    const day = daySchedule(key, [], plans, events);
    if (day.invalid) return null;
    // Bind activities only for this account, on a visit with Today enabled.
    // A removed or moved event cannot keep a day reserved by itself.
    const links = linksForDate?.(key);
    if (links) {
      for (const item of day.timed) {
        if (item.kind !== "plan" || !item.busy || item.start < day.bounds.start) continue;
        const want = links[item.plan.id];
        if (want && /^[a-z][a-z0-9-]{0,39}$/.test(want))
          booked.push({ start: item.start, end: item.end, want });
      }
    }
    for (const item of day.busy) {
      const start = Math.max(item.start, day.bounds.start);
      const end = Math.min(item.end, day.bounds.end);
      const last = busy.at(-1);
      if (last && last.end >= start && start !== day.bounds.start) last.end = Math.max(last.end, end);
      else busy.push({ start, end });
    }
  }
  return { busy, booked, from: dayBounds(date).start, until: dayBounds(addDaysLocal(date, VISIT_DAYS)).start };
}

export function prepareVisit(store: Storage, resume: ResumeDay, destination: WaveDestination,
  calendar: ReturnType<typeof weekAvailability>) {
  store.removeItem(REVIEW_KEY);
  store.setItem(RESUME_KEY, JSON.stringify(resume));
  store.setItem(VISIT_KEY, JSON.stringify({
    sent: resume.sent, owner: resume.owner, destination, calendar,
  }));
}

function recent(sent: unknown, now: number) {
  return typeof sent === "number" && sent <= now && now - sent < VISIT_TTL;
}

const validClock = (time: unknown, instant: unknown) =>
  typeof time === "string" && (!time || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) &&
  (instant === undefined || (Number.isSafeInteger(instant) && Number.isFinite(new Date(instant as number).getTime())));

// The tab may have been open across a release. Ignore incompatible drafts
// before they can reach a controlled text field or select a different task.
function validResume(s: ResumeDay, now: number): boolean {
  const { drafts, editor, review } = s;
  if (!drafts || typeof drafts !== "object" || Array.isArray(drafts) ||
      !["day-suggestions", "day-waves", "day-tasks", "day-habits", "day-calendar"].includes(s.anchor) ||
      (s.origin != null && typeof s.origin !== "string") ||
      [s.setup, drafts.compare, drafts.log].some(flag => flag != null && typeof flag !== "boolean")) return false;
  const { task, habit, search } = drafts;
  if (task != null && (typeof task.text !== "string" || typeof task.useDate !== "boolean")) return false;
  if (habit != null && (typeof habit.name !== "string" || typeof habit.target !== "string" ||
      !["daily", "weekly", "most_days", "occasional", "several"].includes(habit.cadence))) return false;
  if (search != null && (typeof search.text !== "string" ||
      (search.calendarScope !== null && (typeof search.calendarScope !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(search.calendarScope))))) return false;
  if (editor != null && (editor.kind === "event" ? typeof editor.name !== "string" :
      !["task", "habit"].includes(editor.kind) || !Number.isSafeInteger(editor.id) || editor.id < 1 ||
      !(editor.windowId === null || Number.isSafeInteger(editor.windowId)))) return false;
  if (editor != null && (typeof editor.want !== "string" || !/^[a-z][a-z0-9-]{0,39}$/.test(editor.want) ||
      !Number.isInteger(editor.minutes) || editor.minutes < 1 || editor.minutes > 1440 ||
      !validClock(editor.time, editor.instant) ||
      (editor.selected != null && typeof editor.selected !== "boolean"))) return false;
  return review == null || (!!proposalFrom(review.proposal, now) &&
    typeof review.name === "string" && typeof review.duration === "string" &&
    typeof review.includeWaves === "boolean" && validClock(review.time, review.instant));
}

// An explicit return can originate in Astrowaves without an account. In
// that case carry only the chosen time through sign-in. Never pick up the
// resume record from some earlier trip that happens to be in this tab.
export function waveArrival(store: Storage, owner: string, now: number, returning: boolean,
  backId?: number): WaveArrival | undefined {
  if (!returning && !backId) return;
  try {
    const review = returning ? JSON.parse(store.getItem(REVIEW_KEY) || "null") : null;
    if (returning && (!review || !recent(review.sent, now) ||
        (review.owner !== null && review.owner !== owner))) return { expired: true };
    const visitId = returning ? review.visit : backId;
    const source: ResumeDay | null = visitId ? JSON.parse(store.getItem(RESUME_KEY) || "null") : null;
    const resume = source && source.sent === visitId && source.owner === owner &&
      recent(source.sent, now) && source.date === localDateStr(new Date(now)) &&
      validResume(source, now) ? source : undefined;
    const proposal = proposalFrom(review?.proposal, now);
    if (review?.proposal && !proposal) return { resume, expired: true };
    if (!resume && !proposal) return returning ? (visitId ? { expired: true } : { openWaves: true }) : undefined;
    if (review?.booked && resume && !proposal) {
      const visit = JSON.parse(store.getItem(VISIT_KEY) || "null");
      const { start, end, want } = review.booked;
      if (visit?.sent === resume.sent && visit.owner === owner && visit.calendar?.booked?.some(
        (b: WaveBooking) => b.start === start && b.end === end && b.want === want)) {
        return { resume, booked: { start, end, want } };
      }
      return { resume, expired: true };
    }
    const saved = resume?.review;
    if (saved && !proposal) return { resume, proposal: saved.proposal, draft: saved };
    const event = resume?.editor?.kind === "event" ? resume.editor : undefined;
    if (proposal && (saved?.proposal.want === proposal.want || event)) {
      return { resume, proposal, draft: {
        proposal, includeWaves: saved?.includeWaves ?? false,
        name: saved && saved.name !== saved.proposal.title ? saved.name : event?.name.trim() || proposal.title,
        time: clockInput(proposal.start), instant: proposal.start, duration: String(proposal.minutes),
      } };
    }
    return { resume, proposal, enable: !!resume?.setup && review?.enable === true };
  } catch { return { expired: true }; }
}

export function fromAstrowaves() {
  return new URLSearchParams(location.search).get("from") === "astrowaves";
}

export function readArrival(owner: string) {
  try {
    return waveArrival(sessionStorage, owner, Date.now(), fromAstrowaves(), history.state?.compassVisit);
  } catch { return fromAstrowaves() ? { expired: true } as WaveArrival : undefined; }
}

export function clearArrival() {
  if (!fromAstrowaves() && !history.state?.compassVisit) return;
  const url = new URL(location.href);
  if (fromAstrowaves()) url.searchParams.delete("from");
  const { compassVisit: _, ...state } = history.state ?? {};
  history.replaceState(state, "", url);
  try {
    for (const key of [REVIEW_KEY, RESUME_KEY, VISIT_KEY]) sessionStorage.removeItem(key);
  } catch { /* the URL has been consumed */ }
}
