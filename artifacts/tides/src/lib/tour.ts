// The first-run spotlight tour — step definitions and persistence.
//
// Copy lives here, OUTSIDE the page components, so the tour reads as one piece
// of writing and a page refactor can't orphan half a sentence. Each step
// anchors to a real element via [data-tour="…"]; the overlay finds it at show
// time, so the tour teaches the actual interface rather than a diagram of it
// (beta pass 2026-08-01 — this replaces the "New here?" reading strip).

// v2 (2026-08-18): the walkthrough moved to HOME, because that is where a new
// account actually lands. v1 anchored its first stop to Today's hero and was
// armed only on Today, so for anyone who followed the default path it never
// ran at all (AUDIT-JOURNEY-2026-08-18, J1). Bumping the version deliberately
// re-offers the tour to accounts that carry a v1 verdict: the walkthrough they
// answered is not the one that exists now, and most of them never saw it.
export const TOUR_VERSION = 4;

export interface TourStep {
  /** Matches a data-tour attribute somewhere in the live DOM. */
  anchor: string;
  title: string;
  body: string;
  /** Label for the advance button on this step (default "Next"). */
  cta?: string;
}

// Both shells show these anchors even when the day is empty or offline.
// Keep the tour on Today, and leave a previous skip or completion alone.
export const TOUR_STEPS: TourStep[] = [
  {
    anchor: "day-calendar",
    title: "Your calendar",
    body: "Use the plus sign to add a time to Compass. If you’ve connected Google Calendar, its events appear here too.",
  },
  {
    anchor: "day-tasks",
    title: "What’s due",
    body: "Type a task and press Enter to make it due today, or include a date like Friday. The clock beside a task lets you put it on the calendar.",
  },
  {
    anchor: "day-habits",
    title: "What you repeat",
    body: "If you’re aiming for several times a day, check off the habit each time to see your count.",
  },
  {
    anchor: "day-waves",
    title: "Astrowaves",
    body: "You can compare suggested times for activities you’ve saved in this browser and choose which ones to put on your calendar.",
    cta: "Back to my day",
  },
];

// ── Persistence — versioned and tester-scoped ────────────────────────────────
// Not one global browser flag: a second tester on the same machine gets their
// own first run, and bumping TOUR_VERSION after a major nav change can justify
// showing a new short tour without re-running this one for everyone.

export interface TourRecord {
  tourVersion: number;
  completedAt?: string;
  skippedAt?: string;
  lastStep?: number;
}

const key = (testerId: string | null) => `compass-tour-${testerId ?? "anon"}`;

export function tourRecord(testerId: string | null): TourRecord | null {
  try {
    const raw = localStorage.getItem(key(testerId));
    return raw ? (JSON.parse(raw) as TourRecord) : null;
  } catch {
    return null;
  }
}

/**
 * Should the tour auto-run right now?
 *
 * ONLY FOR SOMEONE WHO HAS NEVER GIVEN A VERDICT. Completing it or skipping
 * it both count, and they count FOREVER — not per version.
 *
 * This used to re-run whenever TOUR_VERSION changed, which meant the nav
 * change of 2026-08-19 re-explained the app to someone who had been using it
 * for weeks (owner, same day: "I pulled up compass again and got the intro
 * again, even though I've already used it"). The version was doing two jobs
 * and the second one was wrong: a layout that moved is not a reason to teach
 * somebody their own app again. It still RECORDS which version they saw,
 * which is the useful half.
 *
 * If a change ever genuinely warrants re-teaching, that is a deliberate act —
 * Settings has "Replay the walkthrough" — and not a side effect of an
 * unrelated commit bumping a constant.
 */
export function tourPending(testerId: string | null): boolean {
  const r = tourRecord(testerId);
  return !r || (!r.completedAt && !r.skippedAt);
}

export function saveTourRecord(testerId: string | null, patch: Partial<TourRecord>): void {
  try {
    const prev = tourRecord(testerId);
    const next: TourRecord = { tourVersion: TOUR_VERSION, ...(prev?.tourVersion === TOUR_VERSION ? prev : {}), ...patch };
    localStorage.setItem(key(testerId), JSON.stringify(next));
  } catch { /* private mode — the tour just re-offers next time */ }
}

/** Settings → "Replay the walkthrough". Clears the verdict; Today re-runs it. */
export function resetTour(testerId: string | null): void {
  try { localStorage.removeItem(key(testerId)); } catch { /* ignore */ }
}
