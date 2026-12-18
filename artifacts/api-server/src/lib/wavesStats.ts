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
  "log",           // marked a wave caught, done another time, or skipped (props: want, how)
  "anyway",        // after a caught wave: would they have done it without Astrowaves? (props: want, how = yes, no, unsure)
  "find",          // ran Find a time (prop: want)
  "explain",       // opened an explanation of an astrology phrase
  "fold",          // opened a folded list (prop: view)
  "calendar",      // calendar access on or off (prop: state)
] as const;
export type StatEvent = (typeof STAT_EVENTS)[number];

export const STAT_PROPS = ["view", "step", "want", "op", "tier", "how", "state", "surface", "build"] as const;
const VALUE_MAX = 40;
const ID_RE = /^aw_[a-z0-9]{8,32}$/;

export function isStatEvent(e: unknown): e is StatEvent {
  return typeof e === "string" && (STAT_EVENTS as readonly string[]).includes(e);
}
export function isInstallId(id: unknown): id is string {
  return typeof id === "string" && ID_RE.test(id);
}
/** Short tokens only: lowercase letters, digits, dashes. A sentence cannot get through. */
export function cleanStatProps(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object") return {};
  const src = raw as Record<string, unknown>, out: Record<string, string> = {};
  for (const k of STAT_PROPS) {
    const v = src[k];
    if (v == null) continue;
    const s = String(v).toLowerCase().slice(0, VALUE_MAX);
    if (/^[a-z0-9-]+$/.test(s)) out[k] = s;
  }
  return out;
}
/** A batch from one install: at most 50 events, unknown ones dropped. */
export function cleanBatch(raw: unknown): { event: StatEvent; props: Record<string, string>; at: Date }[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  return raw.filter(x => x && isStatEvent((x as { e?: unknown }).e)).slice(0, 50).map(x => {
    const r = x as { e: StatEvent; p?: unknown; t?: unknown };
    const t = typeof r.t === "number" && r.t > now - 7 * 864e5 && r.t <= now + 6e4 ? r.t : now;
    return { event: r.e, props: cleanStatProps(r.p), at: new Date(t) };
  });
}
