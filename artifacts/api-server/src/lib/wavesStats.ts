/**
 * WHAT ASTROWAVES' OPT-IN USAGE STATS MAY CARRY.
 *
 * Testers turn this on themselves (off until they do). What comes in is a
 * random install id the app made up, an event name from the list below, and a
 * few short fields from a second list. No names, no free text, no birth
 * details, no calendar titles and no location: an activity is sent as its
 * catalog key ("move", "meditate"), never the words the person typed.
 *
 * Allowlist, not passthrough, for the same reason as feedbackContext: a client
 * that starts attaching more state cannot quietly fill an analytics table with
 * it. Anything new is added here on purpose, and the privacy page says what
 * this list says.
 */
export const STAT_EVENTS = [
  "open",          // the app came to the front
  "tab",           // a main screen was opened (prop: view)
  "setup",         // reached a setup step (prop: step)
  "goal",          // an activity was added or removed (props: want, op)
  "remind",        // asked to be reminded of a wave (props: want, tier)
  "log",           // checked in or logged a separate activity (props: want, how)
  "anyway",        // after a caught wave: would they have done it without Astrowaves? (props: want, how = yes, no, unsure)
  "find",          // ran Find a time (prop: want)
  "explain",       // opened an explanation of an astrology phrase
  "fold",          // opened a folded list (prop: view)
  "calendar",      // calendar access on or off (prop: state)
] as const;
export type StatEvent = (typeof STAT_EVENTS)[number];

// These are the public plan catalog keys, never a custom activity label.
// A length limit alone still lets a first name, city or birthday through.
export const STAT_ACTIVITIES = [
  "meditate", "move", "walk", "run", "focus", "write", "create", "admin",
  "connect", "partner", "rest", "journal", "cook", "friends",
] as const;
const allowed: Record<string, readonly string[]> = {
  view: ["today", "now", "week", "almanac", "you"],
  step: ["s0", "s1", "s2", "s3", "s4", "s5", "nobirth", "done"],
  want: STAT_ACTIVITIES,
  op: ["add", "edit", "remove"],
  tier: ["strong", "supportive", "open"],
  how: ["caught", "other", "skip", "manual", "yes", "no", "unsure"],
  state: ["on", "off"],
  surface: ["web", "phone"],
};
export const STAT_PROPS = Object.keys(allowed);
const ID_RE = /^aw_[a-z0-9]{8,32}$/;

export function isStatEvent(e: unknown): e is StatEvent {
  return typeof e === "string" && (STAT_EVENTS as readonly string[]).includes(e);
}
export function isInstallId(id: unknown): id is string {
  return typeof id === "string" && ID_RE.test(id);
}
/** No arbitrary strings or stringification of arrays and objects. */
export function cleanStatProps(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object") return {};
  const src = raw as Record<string, unknown>, out: Record<string, string> = {};
  for (const k of STAT_PROPS) {
    const v = src[k];
    if (typeof v === "string" && allowed[k]!.includes(v.toLowerCase())) out[k] = v.toLowerCase();
  }
  return out;
}
/** A batch from one install: at most 50 events, unknown ones dropped. */
export function cleanBatch(raw: unknown): { event: StatEvent; props: Record<string, string>; at: Date }[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  return raw.filter(x => x && isStatEvent((x as { e?: unknown }).e)).slice(0, 50).flatMap(x => {
    const r = x as { e: StatEvent; p?: unknown; t?: unknown };
    // Setup is the only queue kept until consent. Never re-date an old setup
    // to the day the person happened to turn sharing on.
    if (r.e === "setup" && typeof r.t === "number" && r.t <= now - 7 * 864e5) return [];
    const t = typeof r.t === "number" && r.t > now - 7 * 864e5 && r.t <= now + 6e4 ? r.t : now;
    return { event: r.e, props: cleanStatProps(r.p), at: new Date(t) };
  });
}
