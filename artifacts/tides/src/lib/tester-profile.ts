const KEY_ID = "obs_tester_id";
const KEY_NAME = "obs_display_name";
const KEY_LOC = "obs_location";
const KEY_CHRONOTYPE = "obs_chronotype";
const KEY_CAUTION_PLANETS = "obs_caution_planets";
const KEY_RECOVERY_CODE = "obs_recovery_code";

/** The default profile for the original single-user data. */
export const DEFAULT_TESTER_ID = "obs_default_charlie";
export const DEFAULT_TESTER_NAME = "Charlie";

export type ChronotypeProfile = "early_bird" | "night_owl" | "steady" | "napper";
export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type WindowFlexibility = "rigid" | "flex" | "very_flex";

export interface FreeWindow {
  start: string;   // "HH:MM", 24h
  end: string;     // "HH:MM", 24h
  flexibility: WindowFlexibility;
}

export interface Chronotype {
  profile: ChronotypeProfile;
  description?: string;               // user's own words from onboarding
  freeWindows: Record<Weekday, FreeWindow>;
  // Typical wake/sleep — the solar profile. Lets the tide chart shade the
  // user's personal night (high water at 3am is useless if you're asleep)
  // and best-times demote sleeping-hours windows.
  wakeTime?: string;                  // "HH:MM", 24h
  sleepTime?: string;                 // "HH:MM", 24h
  // True when these values are a DEFAULT the app assumed (the user skipped the
  // rhythm step) rather than something they told us. Skipping used to store
  // nothing at all, which left sleepIntervals() empty and let the planner
  // cheerfully propose a 3am window; a typical rhythm is a much better prior
  // than none. Flagged so the app never presents an assumption as a statement,
  // and so Settings can invite the real answer.
  assumed?: boolean;
  updatedAt: string;                  // ISO
}

/**
 * The rhythm groups.
 *
 * Reframed 2026-08-02 from "what kind of person are you" to **when are you
 * actually available** — the only thing the app does with this. The old
 * descriptions ("Sharpest in the morning", "Works in bursts") asked for
 * self-diagnosis and still left the app without hours, so the step also had to
 * ask for wake and sleep times separately. Each group now CARRIES its hours,
 * so picking one is a complete answer and the time pickers become fine-tuning
 * (owner: "make the intake something that simple — big groups people can
 * select from").
 *
 * Keys are unchanged so nothing stored needs migrating.
 */
export const CHRONOTYPE_OPTIONS: {
  key: ChronotypeProfile; label: string; desc: string;
  /** Implied hours — what selecting this group means in wall-clock terms. */
  wake: string; sleep: string;
}[] = [
  { key: "early_bird", label: "Early riser", desc: "Up with the light, done by evening", wake: "06:00", sleep: "22:00" },
  { key: "steady",     label: "Regular hours", desc: "Ordinary morning, ordinary night",  wake: "07:30", sleep: "23:00" },
  { key: "napper",     label: "Slow starter", desc: "Late morning, and a long evening",   wake: "09:30", sleep: "00:30" },
  { key: "night_owl",  label: "Night owl",    desc: "Alive after dark — genuinely up late", wake: "11:00", sleep: "03:00" },
];

/** The hours a group implies, for filling in when someone picks one. */
export const CHRONOTYPE_HOURS: Record<ChronotypeProfile, { wake: string; sleep: string }> =
  Object.fromEntries(CHRONOTYPE_OPTIONS.map(o => [o.key, { wake: o.wake, sleep: o.sleep }])) as
    Record<ChronotypeProfile, { wake: string; sleep: string }>;

export const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export const WEEKDAY_LABELS: Record<Weekday, string> = {
  mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun",
};

// "Caution Periods" diagnosis — which planets the user has self-reported as
// personal triggers. Any planet can be one, not just the classic "heavy"
// outer planets — mirrors PLANET_ARCHETYPE in artifacts/api-server/src/lib/natal.ts.
export const CAUTION_PLANETS = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"] as const;
export type CautionPlanet = (typeof CAUTION_PLANETS)[number];

export const CAUTION_PLANET_ARCHETYPE: Record<CautionPlanet, { label: string; feel: string }> = {
  Sun:     { label: "Ego friction",   feel: "clashes with authority (including your own pride), burnout from overexertion, vitality dips" },
  Moon:    { label: "Emotional",      feel: "moodiness, emotional overwhelm, feeling reactive or easily thrown" },
  Mercury: { label: "Mental",         feel: "miscommunication, mental fog or scatter, decision paralysis, information overload" },
  Venus:   { label: "Relational",     feel: "relationship friction, overspending, aesthetic or values clashes, feeling under-appreciated" },
  Mars:    { label: "Combustible",    feel: "irritability, conflict, impulsiveness, accidents, frustration boiling over" },
  Uranus:  { label: "Disruptive",     feel: "sudden shifts, things breaking from routine, feeling knocked off course" },
  Neptune: { label: "Hazy / diffuse", feel: "fog, low motivation, sleepiness, things feeling unclear or hard to pin down" },
  Saturn:  { label: "Heavy",          feel: "weight, restriction, anxiety, a sense of being tested or held back" },
  Pluto:   { label: "Intense",        feel: "high stakes, power struggles, things feeling scarier or more consequential than usual" },
  Jupiter: { label: "Excess",         feel: "overdoing it — overcommitting, overspending, overindulging" },
};

export interface TesterProfile {
  testerId: string;
  displayName: string;
  lat?: number;
  lon?: number;
  locationLabel?: string;
  chronotype?: Chronotype;
  cautionPlanets?: CautionPlanet[];
  // Account key from /api/account/sync — the human-friendly secret that
  // restores this identity on another device. Shown in Settings.
  recoveryCode?: string;
}

function generateTesterId(): string {
  const random = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);
  return `obs_${random}`;
}

/**
 * Give an existing account the assumed default rhythm it never got.
 *
 * Accounts created before 2026-08-02 could skip the rhythm step and have
 * NOTHING stored, which left `sleepIntervals()` empty: no personal-night
 * shading on the tide chart, and no demotion of sleeping-hours windows. New
 * accounts now always get a default, so without this backfill the oldest
 * users — the beta testers — keep the worst version of the feature.
 *
 * Written with `assumed: true`, which matters: the dead-of-night floor treats
 * assumed hours as NOT consent, so this quietly improves the display without
 * granting the app permission to suggest 3am on their behalf. Settings still
 * owns the real answer whenever they want to give it.
 */
function backfillAssumedChronotype(): Chronotype | undefined {
  try {
    const seeded: Chronotype = {
      profile: "steady",
      freeWindows: {} as Chronotype["freeWindows"],
      wakeTime: "07:30",
      sleepTime: "23:00",
      assumed: true,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(KEY_CHRONOTYPE, JSON.stringify(seeded));
    return seeded;
  } catch {
    return undefined;   // private mode — the app runs fine without it
  }
}

/** Read just the account id. Storage events also fire for unrelated
 * settings, so this check must not parse or backfill the entire profile. */
export function storedTesterId(): string | null {
  try { return localStorage.getItem(KEY_ID); } catch { return null; }
}

/** Load the saved profile from localStorage, or null if none. */
export function loadProfile(): TesterProfile | null {
  const testerId = storedTesterId();
  const displayName = localStorage.getItem(KEY_NAME);
  if (testerId && displayName) {
    const locRaw = localStorage.getItem(KEY_LOC);
    const loc = locRaw ? JSON.parse(locRaw) : {};
    const chronoRaw = localStorage.getItem(KEY_CHRONOTYPE);
    const chronotype = chronoRaw ? JSON.parse(chronoRaw) : backfillAssumedChronotype();
    const cautionRaw = localStorage.getItem(KEY_CAUTION_PLANETS);
    const cautionPlanets = cautionRaw ? JSON.parse(cautionRaw) : undefined;
    const recoveryCode = localStorage.getItem(KEY_RECOVERY_CODE) ?? undefined;
    return {
      testerId, displayName, ...loc,
      ...(chronotype ? { chronotype } : {}),
      ...(cautionPlanets ? { cautionPlanets } : {}),
      ...(recoveryCode ? { recoveryCode } : {}),
    };
  }
  return null;
}

/** Persist a profile to localStorage. */
export function saveProfile(profile: TesterProfile): void {
  // An account restored without an optional field should never inherit
  // the last person's location, preferences or recovery code.
  const previous = storedTesterId();
  if (previous && previous !== profile.testerId) clearProfile();
  localStorage.setItem(KEY_ID, profile.testerId);
  localStorage.setItem(KEY_NAME, profile.displayName);
  if (profile.lat != null && profile.lon != null) {
    localStorage.setItem(KEY_LOC, JSON.stringify({ lat: profile.lat, lon: profile.lon, locationLabel: profile.locationLabel }));
  }
  if (profile.chronotype) {
    localStorage.setItem(KEY_CHRONOTYPE, JSON.stringify(profile.chronotype));
  }
  if (profile.cautionPlanets) {
    localStorage.setItem(KEY_CAUTION_PLANETS, JSON.stringify(profile.cautionPlanets));
  }
  if (profile.recoveryCode) {
    localStorage.setItem(KEY_RECOVERY_CODE, profile.recoveryCode);
  }
}

/** Save the account recovery key (from /api/account/sync). */
export function saveRecoveryCode(code: string): void {
  localStorage.setItem(KEY_RECOVERY_CODE, code);
}

/** Save location separately (e.g. from Settings page). */
export function saveLocation(lat: number, lon: number, label: string): void {
  localStorage.setItem(KEY_LOC, JSON.stringify({ lat, lon, locationLabel: label }));
}

/** Save chronotype separately (from onboarding or Settings). */
export function saveChronotype(chronotype: Chronotype): void {
  localStorage.setItem(KEY_CHRONOTYPE, JSON.stringify(chronotype));
}

/** Save self-reported caution-period planets (from the questionnaire). */
export function saveCautionPlanets(planets: CautionPlanet[]): void {
  localStorage.setItem(KEY_CAUTION_PLANETS, JSON.stringify(planets));
}

/**
 * Create a profile for a new user. Reuses a tester ID already stashed in
 * localStorage if present — the onboarding name step generates a temp ID and
 * saves it here so it can POST natal-chart data before the profile officially
 * exists. Generating a fresh ID here instead would orphan that birth data
 * under the old ID, and the app would re-prompt for birth info right after
 * onboarding completes (the "asks for my info twice" bug).
 */
export function createProfile(displayName: string): TesterProfile {
  const profile: TesterProfile = {
    testerId: localStorage.getItem(KEY_ID) || generateTesterId(),
    displayName: displayName.trim(),
  };
  saveProfile(profile);
  return profile;
}

/** Clear the current profile from localStorage (does not delete server data). */
export function clearProfile(): void {
  localStorage.removeItem(KEY_ID);
  localStorage.removeItem(KEY_NAME);
  localStorage.removeItem(KEY_LOC);
  localStorage.removeItem(KEY_CHRONOTYPE);
  localStorage.removeItem(KEY_CAUTION_PLANETS);
  localStorage.removeItem(KEY_RECOVERY_CODE);
}

/**
 * Wipe every trace of this install from the browser — for account deletion,
 * where `clearProfile()` is not enough: it leaves preferences, dismissed
 * banners, felt ratings and Studio settings behind, so the next person to open
 * this browser inherits the deleted user's setup.
 *
 * Matches by NAMESPACE rather than a list of key names, for the same reason the
 * server derives its table list instead of hardcoding one: an enumerated list
 * silently stops being complete the first time someone adds a key.
 */
// Every prefix the client writes under. The app has been renamed twice
// (Tides → Auspice → Compass) and keys were coined in both separator styles,
// so this covers hyphen and underscore variants of each. `tests/regressions`
// derives the real set from the source and fails if one is missing — the first
// pass of this list omitted `compass_` and left the task-rollover state behind.
const LOCAL_NAMESPACES = ["obs_", "obs-", "tides_", "tides-", "tw_", "tw-", "compass_", "compass-"];

export function purgeLocalData(): void {
  const doomed: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && LOCAL_NAMESPACES.some((p) => key.startsWith(p))) doomed.push(key);
  }
  for (const key of doomed) localStorage.removeItem(key);
}

/** Short version of a tester ID for display — first 12 chars after "obs_". */
export function shortId(testerId: string): string {
  const inner = testerId.startsWith("obs_") ? testerId.slice(4) : testerId;
  return inner.slice(0, 12) + (inner.length > 12 ? "…" : "");
}
