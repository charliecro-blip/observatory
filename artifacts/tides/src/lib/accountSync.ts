import { clearProfile, freshProfile, loadProfile, PROFILE_KEYS, saveProfile, storedTesterId, type TesterProfile } from "./tester-profile";
import { KEY_SESSION_TOKEN, loadSessionToken, saveSessionToken } from "./session";
import { PREFERENCES_KEY } from "./preferences";
import { showWavesKey } from "./dayWaves";

export async function requestSync(p: TesterProfile) {
  const response = await fetch("/api/account/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-tester-id": p.testerId },
    body: JSON.stringify({
      displayName: p.displayName,
      chronotype: p.chronotype ?? null,
      cautionPlanets: p.cautionPlanets ?? null,
      lat: p.lat ?? null,
      lon: p.lon ?? null,
      locationLabel: p.locationLabel ?? null,
    }),
  });
  if (!response.ok) throw new Error("account-sync");
  return await response.json() as { recoveryCode?: string; sessionToken?: string };
}

// The first response is the only one carrying a session. Wait for it before
// mounting Today, which immediately reads private data and saves first tasks.
// A restore in another tab takes precedence over a late response here.
export async function registerAccount(name: string) {
  const previous = storedTesterId();
  const profile = freshProfile(name);
  const { recoveryCode, sessionToken } = await requestSync(profile);
  if (!recoveryCode || !sessionToken || storedTesterId() !== previous) throw new Error("account-changed");
  const account = { ...profile, recoveryCode };
  saveProfile(account);
  saveSessionToken(sessionToken);
  if (loadSessionToken() !== sessionToken) throw new Error("session-storage");
  return account;
}

type Recovery = { ok: true; profile: TesterProfile } | { ok: false; message: string };
interface RecoveryOptions { showWaves?: boolean; rememberCurrent?: boolean; signal?: AbortSignal }

// An explicit "keep signed in" moves this browser's existing login into
// the switcher. Nothing from it is included in another account's requests.
const SAVED = "obs_saved_accounts";
type Saved = { profile: TesterProfile; token: string };

function savedLogins(): Saved[] {
  const rows = JSON.parse(localStorage.getItem(SAVED) || "[]");
  if (!Array.isArray(rows)) throw new Error("invalid-account-list");
  return rows;
}

function saveLogins(rows: Saved[]) {
  if (rows.length) localStorage.setItem(SAVED, JSON.stringify(rows));
  else localStorage.removeItem(SAVED);
}

export function savedAccounts() {
  try {
    return savedLogins().filter(({ profile }) => profile.testerId !== storedTesterId())
      .map(({ profile: { testerId, displayName } }) => ({ testerId, displayName }));
  } catch { return []; }
}

export function forgetSavedAccount(testerId: string) {
  saveLogins(savedLogins().filter(({ profile }) => profile.testerId !== testerId));
}

const changed = { ok: false, message: "Your account changed in another tab. Reload Compass before you try again." } as const;
const storageFailure = { ok: false, message: "Compass couldn’t save this sign-in. Check that your browser allows site storage and try again." } as const;

export async function switchToSavedAccount(testerId: string, options: RecoveryOptions = {}): Promise<Recovery> {
  const previous = storedTesterId();
  const previousToken = loadSessionToken();
  let saved: Saved | undefined;
  try { saved = savedLogins().find(row => row.profile.testerId === testerId); }
  catch { return storageFailure; }
  if (!saved?.token || !saved.profile.displayName || previous === testerId) return changed;
  const expired = { ok: false, message: "This sign-in has expired. Enter the account key to open your lists." } as const;
  const retry = { ok: false, message: "Compass couldn’t check the saved sign-in. Please try again in a moment." } as const;
  try {
    const response = await fetch("/api/account/sessions", {
      method: "GET", cache: "no-store", redirect: "error", signal: options.signal,
      headers: { "x-tester-id": testerId, "x-session-token": saved.token },
    });
    if (response.status === 401 || response.status === 403) return expired;
    if (!response.ok) return retry;
    const { sessions } = await response.json();
    if (!Array.isArray(sessions) || !sessions.some(row => row?.current === true)) return expired;
  } catch { return retry; }
  try {
    if (options.signal?.aborted || storedTesterId() !== previous || loadSessionToken() !== previousToken ||
        !savedLogins().some(row => row.profile.testerId === testerId && row.token === saved.token)) return changed;
    installAccount(saved.profile, saved.token, options);
    return { ok: true, profile: saved.profile };
  } catch { return storageFailure; }
}

// All writes happen together after proof of ownership. A storage failure
// (including saveSessionToken silently hitting a quota) must leave the
// previous account usable. The rollback snapshot stays in memory.
function installAccount(profile: TesterProfile, token: string, options: RecoveryOptions) {
  const previous = storedTesterId();
  const owner = profile.testerId;
  const waves = showWavesKey(owner);
  const outgoing = PREFERENCES_KEY + ":" + previous;
  const incoming = PREFERENCES_KEY + ":" + owner;
  const keys = [...PROFILE_KEYS, KEY_SESSION_TOKEN, SAVED, "compass-tester-id", PREFERENCES_KEY, outgoing, incoming, waves, "obs_birth_skipped"];
  const before = new Map(keys.map(key => [key, localStorage.getItem(key)]));
  try {
    if (previous !== owner) {
      const saved = savedLogins().filter(row => row.profile.testerId !== owner && row.profile.testerId !== previous);
      if (previous && options.rememberCurrent) {
        const current = loadProfile();
        const token = before.get(KEY_SESSION_TOKEN);
        if (current?.testerId !== previous || !token) throw new Error("account-changed");
        saved.push({ profile: current, token });
      }
      saveLogins(saved);
      // The old device's preferences may be newer than the restored
      // account's server copy. They must never win that comparison.
      const currentPrefs = before.get(PREFERENCES_KEY);
      const returningPrefs = before.get(incoming);
      localStorage.removeItem(PREFERENCES_KEY);
      localStorage.removeItem(incoming);
      if (previous && currentPrefs) localStorage.setItem(outgoing, currentPrefs);
      if (returningPrefs) localStorage.setItem(PREFERENCES_KEY, returningPrefs);
      clearProfile();
    }
    saveProfile(profile);
    if (before.get("compass-tester-id") != null) localStorage.setItem("compass-tester-id", owner);
    // A returning user can still add a chart in Settings.
    localStorage.setItem("obs_birth_skipped", "1");
    if (options.showWaves) localStorage.setItem(waves, "true");
    saveSessionToken(token);
    if (loadSessionToken() !== token || storedTesterId() !== owner ||
        localStorage.getItem("obs_recovery_code") !== (profile.recoveryCode ?? null)) throw new Error("account-storage");
  } catch (error) {
    // Free newly allocated space first, then put the original values back.
    for (const [key, value] of before) {
      if (value === null) localStorage.removeItem(key);
    }
    for (const [key, value] of before) {
      if (value !== null && localStorage.getItem(key) !== value) localStorage.setItem(key, value);
    }
    throw error;
  }
}

export async function recoverAccount(raw: string, options: RecoveryOptions = {}): Promise<Recovery> {
  const match = /^(?:TIDE)?([A-Z0-9]{4})([A-Z0-9]{4})$/.exec(raw.toUpperCase().replace(/[\s-]/g, ""));
  if (!match) return { ok: false, message: "Enter the eight characters after TIDE or paste the full account key." };
  const code = "TIDE-" + match[1] + "-" + match[2];
  const previous = storedTesterId();
  const previousToken = loadSessionToken();
  const retry = { ok: false, message: "Compass couldn’t check your key just now, so please try again in a moment." } as const;
  let profile: TesterProfile, token: string;
  try {
    const r = await fetch("/api/account/recover", {
      method: "POST", cache: "no-store", redirect: "error", signal: options.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    if (r.status === 400 || r.status === 404)
      return { ok: false, message: "That key didn’t match an account. Check it in Settings on the device with your lists." };
    if (r.status === 429)
      return { ok: false, message: "Please wait a minute before trying another key." };
    if (!r.ok) return retry;
    const data = await r.json();
    const p = data?.profile;
    if (typeof data?.testerId !== "string" || !data.testerId.trim() ||
        typeof data.sessionToken !== "string" || !data.sessionToken.trim() ||
        typeof p?.displayName !== "string" || !p.displayName.trim() || p.recoveryCode !== code) return retry;
    token = data.sessionToken;
    profile = {
      testerId: data.testerId, displayName: p.displayName, recoveryCode: code,
      ...(Number.isFinite(p.lat) && Number.isFinite(p.lon) ? { lat: p.lat, lon: p.lon, locationLabel: p.locationLabel } : {}),
      ...(p.chronotype ? { chronotype: p.chronotype } : {}),
      ...(p.cautionPlanets ? { cautionPlanets: p.cautionPlanets } : {}),
    };
  } catch { return retry; }
  if (options.signal?.aborted) return retry;
  if (storedTesterId() !== previous || loadSessionToken() !== previousToken) return changed;
  try {
    installAccount(profile, token, options);
    return { ok: true, profile };
  } catch { return storageFailure; }
}
