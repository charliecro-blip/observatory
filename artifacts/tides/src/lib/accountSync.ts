import { freshProfile, saveProfile, storedTesterId, type TesterProfile } from "./tester-profile";
import { loadSessionToken, saveSessionToken } from "./session";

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
