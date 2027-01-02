import { Router } from "express";
import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";
import { db } from "@workspace/db";
import { accountSessions, googleCalTokens, planningWindows } from "@workspace/db/schema";
import { and, eq, gt, lt } from "drizzle-orm";
import { hashSessionToken, verifySession } from "../lib/accountAuth.js";
import { isValidTimeZone } from "../lib/localday.js";
import { waveBlocks, intakeRange, mergeBusyTimes } from "../lib/wavesAvailability.js";
import { beginWaveCheck, finishWaveCheck } from "./wavesCalendarPopup.js";
import {
  busyTimes, CalendarReadError, isCalendarMode, primaryEmail, readGoogleCalendars,
} from "../lib/googleCalendar.js";

const router = Router();
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const STATE_SECRET = process.env.OAUTH_STATE_SECRET || CLIENT_SECRET || randomBytes(32).toString("hex");
const STATE_TTL_MS = 10 * 60 * 1000;
const COOKIE = "compass_calendar_link";
const CALLBACK = "/api/integrations/google-cal/callback";
const SCOPE = "https://www.googleapis.com/auth/calendar.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

function redirectUri(host: string) {
  // The cookie must come back to the host that opened the connection.
  if (host === "compass.day") return "https://compass.day" + CALLBACK;
  return process.env.GOOGLE_CAL_REDIRECT_URI || "http://localhost:3000" + CALLBACK;
}
function isConfigured(): boolean {
  return !!CLIENT_ID && !!CLIENT_SECRET;
}

// Only a random nonce goes to Google. A short-lived, signed HttpOnly cookie
// binds it to this browser and to the session that started the connection.
function signState(testerId: string, session: string, nonce: string): string {
  const state = { testerId, hash: hashSessionToken(session), nonce, ts: Date.now() };
  const body = Buffer.from(JSON.stringify(state)).toString("base64url");
  return body + "." + createHmac("sha256", STATE_SECRET).update(body).digest("base64url");
}

async function verifyState(cookie: string, nonce: unknown) {
  if (typeof nonce !== "string" || !nonce) return null;
  const value = cookie.split(/;\s*/).find(c => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  const [body, sig, extra] = value?.split(".") ?? [];
  if (!body || !sig || extra !== undefined) return null;
  const expected = Buffer.from(createHmac("sha256", STATE_SECRET).update(body).digest("base64url"));
  const received = Buffer.from(sig);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  const state = JSON.parse(Buffer.from(body, "base64url").toString());
  if (state.nonce !== nonce || !Number.isFinite(state.ts) || Date.now() - state.ts > STATE_TTL_MS) return null;
  // Signing out, removing a device or deleting the profile during consent
  // must never create a connection after the fact.
  const [active] = await db.select({ owner: accountSessions.testerId }).from(accountSessions)
    .where(and(eq(accountSessions.tokenHash, state.hash), eq(accountSessions.testerId, state.testerId))).limit(1);
  return active?.owner ?? null;
}

type Connection = typeof googleCalTokens.$inferSelect;
async function connection(testerId: string) {
  const [row] = await db.select().from(googleCalTokens).where(eq(googleCalTokens.testerId, testerId)).limit(1);
  return row;
}

async function tokens(params: Record<string, string>, signal: AbortSignal) {
  const res = await fetch(TOKEN_URL, {
    method: "POST", signal,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...params }),
  });
  const data = await res.json() as {
    error?: string; access_token?: string; refresh_token?: string; expires_in?: number; scope?: string;
  };
  if (data.error === "invalid_grant") return null;
  if (!res.ok || !data.access_token) throw new CalendarReadError("fetch_failed");
  return {
    accessToken: data.access_token, refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + (data.expires_in ?? 3600) * 1000), scope: data.scope,
  };
}

async function refreshAccessToken(row: Connection, signal = AbortSignal.timeout(6000)): Promise<string | null> {
  if (!row.refreshToken) return null;
  if (row.expiresAt && row.expiresAt > new Date(Date.now() + 60000)) {
    return row.accessToken;
  }
  const fresh = await tokens({ grant_type: "refresh_token", refresh_token: row.refreshToken }, signal);
  if (!fresh) return null;
  // Do not overwrite a different account chosen during a slow refresh.
  const updated = await db.update(googleCalTokens)
    .set({ accessToken: fresh.accessToken, expiresAt: fresh.expiresAt, updatedAt: new Date() })
    .where(and(eq(googleCalTokens.id, row.id), eq(googleCalTokens.refreshToken, row.refreshToken)))
    .returning({ id: googleCalTokens.id });
  if (!updated.length) throw new CalendarReadError("fetch_failed");
  return fresh.accessToken;
}

router.use("/integrations/google-cal", (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});

router.get("/integrations/google-cal/status", async (req, res) => {
  if (!isConfigured()) { res.json({ connected: false, configured: false }); return; }
  const testerId = req.get("x-tester-id");
  const row = testerId && await connection(testerId);
  if (!row) { res.json({ connected: false }); return; }
  try {
    // A temporary Google outage should not ask people to grant access again.
    const token = await refreshAccessToken(row);
    res.json({
      connected: true, email: row.calendarEmail, mode: row.calendarMode ?? "primary",
      needsReconnect: token === null,
    });
  } catch { res.status(503).json({ error: "calendar_unavailable" }); }
});

// Old tabs used a shareable URL containing an account ID. The new connection
// starts with the same session-checked request as the rest of the account.
router.get("/integrations/google-cal/auth", (_req, res) => {
  res.status(410).send('<p><a href="/">Open Today</a> to connect Google Calendar from your signed-in account.</p>');
});

router.post("/integrations/google-cal/auth", async (req, res) => {
  if (!isConfigured()) { res.status(503).json({ error: "not_configured" }); return; }
  const testerId = req.get("x-tester-id");
  const session = req.get("x-session-token");
  if (!testerId || !session || (await verifySession(testerId, session)).state !== "valid") {
    res.status(401).json({ error: "session_required" }); return;
  }
  const uri = new URL(redirectUri(req.hostname));
  if (uri.hostname !== req.hostname || uri.pathname !== CALLBACK) {
    res.status(409).json({ error: "wrong_host" }); return;
  }
  const nonce = randomBytes(32).toString("base64url");
  res.cookie(COOKIE, signState(testerId, session, nonce), {
    httpOnly: true, sameSite: "lax", secure: uri.protocol === "https:", path: CALLBACK, maxAge: STATE_TTL_MS,
  });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: CLIENT_ID, redirect_uri: uri.toString(), response_type: "code",
    scope: SCOPE, access_type: "offline", prompt: "consent", state: nonce,
  }).toString();
  res.json({ url: url.toString() });
});

function wavesConfig(host: string) {
  return {
    clientId: isConfigured() ? CLIENT_ID : "", scope: SCOPE, secret: STATE_SECRET,
    ttl: STATE_TTL_MS, uri: new URL(redirectUri(host)), exchange: tokens,
  };
}

router.post("/integrations/google-cal/waves-connect", (req, res) => {
  if (!isConfigured()) { res.status(503).json({ error: "not_configured" }); return; }
  const config = wavesConfig(req.hostname);
  if (config.uri.pathname !== CALLBACK) { res.status(409).json({ error: "wrong_host" }); return; }
  beginWaveCheck(req, res, config);
});

router.get("/integrations/google-cal/callback", async (req, res) => {
  if (typeof req.query.state === "string" && req.query.state.startsWith("waves.")) {
    return finishWaveCheck(req, res, wavesConfig(req.hostname));
  }
  // Return directly to Today on desktop and mobile, including cancellation.
  // No popup, identity in the URL, or postMessage containing an email address.
  const back = (outcome: "updated" | "cancelled" | "expired" | "failed") => {
    res.set("Referrer-Policy", "no-referrer");
    res.redirect(303, "/?calendarResult=" + outcome + "#day-calendar");
  };
  try {
    const testerId = await verifyState(req.get("cookie") ?? "", req.query.state);
    if (!testerId) return back("expired");
    res.clearCookie(COOKIE, { path: CALLBACK });
    if (req.query.error === "access_denied") return back("cancelled");
    const code = req.query.code;
    if (!isConfigured() || typeof code !== "string" || !code) return back("failed");
    const grant = await tokens({
      code, redirect_uri: redirectUri(req.hostname), grant_type: "authorization_code",
    }, AbortSignal.timeout(10000));
    // Do not replace a working grant with a short-lived or incomplete one.
    if (!grant?.refreshToken || (grant.scope && !grant.scope.split(" ").includes(SCOPE))) return back("failed");
    const calendarEmail = await primaryEmail(grant.accessToken);
    if (!calendarEmail) return back("failed");
    const old = await connection(testerId);
    const values = {
      accessToken: grant.accessToken, refreshToken: grant.refreshToken,
      expiresAt: grant.expiresAt, calendarEmail, updatedAt: new Date(),
      calendarMode: old?.calendarEmail === calendarEmail ? old.calendarMode : null,
    };
    await db.insert(googleCalTokens).values({ testerId, ...values })
      .onConflictDoUpdate({ target: googleCalTokens.testerId, set: values });
    return back("updated");
  } catch { return back("failed"); }
});

router.patch("/integrations/google-cal/preferences", async (req, res) => {
  const testerId = req.get("x-tester-id");
  const mode = req.body?.mode;
  if (!testerId || !isCalendarMode(mode)) { res.status(400).json({ error: "invalid_mode" }); return; }
  const [row] = await db.update(googleCalTokens).set({ calendarMode: mode, updatedAt: new Date() })
    .where(eq(googleCalTokens.testerId, testerId)).returning({ mode: googleCalTokens.calendarMode });
  if (!row) { res.status(409).json({ error: "disconnected" }); return; }
  res.json(row);
});

router.get("/integrations/google-cal/events", async (req, res) => {
  const testerId = req.get("x-tester-id");
  const row = testerId && await connection(testerId);
  if (!row) { res.json({ connected: false, events: [] }); return; }
  const start = req.query.start ?? new Date().toISOString();
  const end = req.query.end ?? new Date(Date.now() + 90 * 86400000).toISOString();
  if (typeof start !== "string" || typeof end !== "string" || !(Date.parse(start) < Date.parse(end))) {
    res.status(400).json({ error: "invalid_dates" }); return;
  }
  const viewerZone = req.query.viewerZone;
  if (viewerZone !== undefined && (typeof viewerZone !== "string" || viewerZone.length > 100 || !isValidTimeZone(viewerZone))) {
    res.status(400).json({ error: "invalid_time_zone" }); return;
  }
  const signal = AbortSignal.timeout(12000);
  try {
    const token = await refreshAccessToken(row, signal);
    if (!token) { res.json({ events: [], error: "token_refresh_failed" }); return; }
    const mode = row.calendarMode ?? "primary";
    const { entries, calendarCount, problem } = await readGoogleCalendars({ start, end, token, signal, mode, viewerZone });
    res.json({
      connected: true, calendarCount, mode, events: entries.map(e => e.event),
      otherCalendarsUnavailable: problem, error: mode === "busy" ? problem : undefined,
    });
  } catch (error) {
    res.json({ events: [], error: error instanceof CalendarReadError ? error.reason : "fetch_failed" });
  }
});

// The availability budget covers token refresh and pagination too.
async function googleAvailability(testerId: string, start: string, end: string) {
  const signal = AbortSignal.timeout(3500);
  const row = await connection(testerId);
  if (!row) return null;
  const token = await refreshAccessToken(row, signal);
  if (!token) throw new Error("Could not refresh calendar");
  return readGoogleCalendars({
    token, start, end, mode: row.calendarMode ?? "primary", signal, availabilityOnly: true,
  });
}

// The timing engine always includes all-day commitments.
export async function fetchGcalBusy(testerId: string, startIso: string, endIso: string): Promise<{
  ok: boolean; connected: boolean; busy: { startMs: number; endMs: number }[];
}> {
  try {
    const calendar = await googleAvailability(testerId, startIso, endIso);
    if (!calendar) return { ok: true, connected: false, busy: [] };
    return { ok: true, connected: true, busy: busyTimes(calendar) };
  } catch {
    return { ok: false, connected: true, busy: [] };
  }
}

// Astrowaves checks the same selection of calendars as
// Compass. The caller cannot choose an arbitrary account or date range.
router.get("/integrations/google-cal/waves-availability", async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const owner = req.get("x-tester-id");
  const token = req.get("x-session-token");
  if (!owner || !token || (await verifySession(owner, token)).state !== "valid") {
    res.status(401).json({ error: "session_required" });
    return;
  }
  const zone = req.query.tz;
  if (typeof zone !== "string" || !isValidTimeZone(zone)) {
    res.status(400).json({ error: "invalid_timezone" });
    return;
  }
  const skip = req.query.allDay === "skip";
  if (req.query.allDay !== undefined && !skip) {
    res.status(400).json({ error: "invalid_all_day_filter" });
    return;
  }
  const span = intakeRange(new Date(), zone);
  const start = new Date(span.from), end = new Date(span.until);
  try {
    const [google, planned] = await Promise.all([
      googleAvailability(owner, start.toISOString(), end.toISOString()),
      db.select({ start: planningWindows.startTime, end: planningWindows.endTime })
        .from(planningWindows).where(and(
          eq(planningWindows.testerId, owner), eq(planningWindows.adHoc, false),
          lt(planningWindows.startTime, end), gt(planningWindows.endTime, start),
        )),
    ]);
    const { timed, holds, days } = waveBlocks(span, zone, google);
    const busy = mergeBusyTimes(span, [
      ...(skip ? [] : holds), ...timed,
      ...planned.map(b => ({ start: +b.start, end: +b.end })),
    ]);
    const allDay = google && (holds.length || skip)
      ? { days, ignored: skip } : undefined;
    res.json({ ...span, connected: !!google, busy, allDay });
  } catch {
    res.status(503).json({ error: "calendar_unavailable" });
  }
});

router.delete("/integrations/google-cal/disconnect", async (req, res) => {
  const testerId = req.get("x-tester-id");
  if (!testerId) { res.status(400).json({ error: "testerId required" }); return; }
  await db.delete(googleCalTokens).where(eq(googleCalTokens.testerId, testerId));
  res.json({ ok: true });
});

export default router;
