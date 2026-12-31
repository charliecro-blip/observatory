import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { readGoogleCalendars } from "../lib/googleCalendar.js";
import { isValidTimeZone } from "../lib/localday.js";
import { intakeRange, waveBlocks, mergeBusyTimes } from "../lib/wavesAvailability.js";

// A one-time check for a visitor who may not have a Compass account.
// This flow has its own cookie and state prefix. It cannot look up a
// Compass profile, create a connection, or replace a saved grant.
type Config = {
  clientId: string; scope: string; secret: string; uri: URL; ttl: number;
  exchange: (params: Record<string, string>, signal: AbortSignal) =>
    Promise<{accessToken: string; scope?: string | undefined} | null>;
};
type Check = {
  nonce: string; channel: string; verifier: string; issued: number;
  zone: string; mode: "primary" | "busy";
};
const cookie = "astrowaves_calendar_check";
const random = () => randomBytes(32).toString("base64url");
const signature = (body: string, secret: string) =>
  createHmac("sha256", secret).update("waves-check." + body).digest();

export function beginWaveCheck(req: Request, res: Response, cfg: Config) {
  if (req.get("origin") !== cfg.uri.origin || cfg.uri.hostname !== req.hostname ||
      !req.is("application/json")) {
    res.status(403).json({ error: "wrong_origin" });
    return;
  }
  const { tz: zone, mode } = req.body ?? {};
  if (typeof zone !== "string" || !isValidTimeZone(zone) || (mode !== "primary" && mode !== "busy")) {
    res.status(400).json({ error: "invalid_calendar_options" });
    return;
  }
  const state: Check = {
    nonce: "waves." + random(), channel: random(), verifier: random(), issued: Date.now(), zone, mode,
  };
  const body = Buffer.from(JSON.stringify(state)).toString("base64url");
  res.cookie(cookie, body + "." + signature(body, cfg.secret).toString("base64url"), {
    httpOnly: true, sameSite: "lax", secure: cfg.uri.protocol === "https:",
    path: cfg.uri.pathname, maxAge: cfg.ttl,
  });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: cfg.clientId, redirect_uri: cfg.uri.toString(), response_type: "code",
    scope: cfg.scope, access_type: "online", prompt: "select_account", state: state.nonce,
    code_challenge: createHash("sha256").update(state.verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  res.json({ url: url.toString(), channel: state.channel });
}

function verify(req: Request, cfg: Config) {
  const value = req.get("cookie")?.split(/;\s*/).find(c => c.startsWith(cookie + "="))?.slice(cookie.length + 1);
  const [body, mac, extra] = value?.split(".") ?? [];
  if (!body || !mac || extra !== undefined || cfg.uri.hostname !== req.hostname) return null;
  const expected = signature(body, cfg.secret);
  const received = Buffer.from(mac, "base64url");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  const state = JSON.parse(Buffer.from(body, "base64url").toString()) as Check;
  const age = Date.now() - state.issued;
  return state.nonce === req.query.state && age >= 0 && age < cfg.ttl ? state : null;
}

// Only the requesting tab knows the channel. No authorization code, grant,
// account identifier, or event details are sent to it or placed in a URL.
function reply(res: Response, channel: string, payload: object) {
  const nonce = random();
  const json = JSON.stringify(payload).replace(/</g, "\\u003c");
  res.set("Content-Security-Policy", "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; script-src 'nonce-" + nonce + "'");
  res.type("html").send(`<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Astrowaves</title><p>You can close this window and return to Astrowaves.</p>
    <script nonce="${nonce}">
      history.replaceState(null, "", "/waves/");
      const channel = new BroadcastChannel("astrowaves-" + ${JSON.stringify(channel)});
      channel.postMessage(${json});
      channel.close();
      window.close();
    </script></html>`);
}

export async function finishWaveCheck(req: Request, res: Response, cfg: Config) {
  res.set("Referrer-Policy", "no-referrer");
  const state = verify(req, cfg);
  if (!state) {
    res.status(400).type("text").send("This check expired. Return to Astrowaves to try again.");
    return;
  }
  res.clearCookie(cookie, { path: cfg.uri.pathname, secure: cfg.uri.protocol === "https:", httpOnly: true, sameSite: "lax" });
  const respond = (result: object) => reply(res, state.channel, result);
  if (req.query.error === "access_denied") return respond({ outcome: "cancelled" });
  const code = req.query.code;
  if (!cfg.clientId || req.query.error || typeof code !== "string" || !code) return respond({ outcome: "failed" });
  try {
    const signal = AbortSignal.timeout(15000);
    const grant = await cfg.exchange({
      code, redirect_uri: cfg.uri.toString(), grant_type: "authorization_code", code_verifier: state.verifier,
    }, signal);
    if (!grant || (grant.scope && !grant.scope.split(" ").includes(cfg.scope))) return respond({ outcome: "failed" });
    const span = intakeRange(new Date(), state.zone);
    const result = await readGoogleCalendars({
      token: grant.accessToken, start: new Date(span.from).toISOString(), end: new Date(span.until).toISOString(),
      mode: state.mode, availabilityOnly: true, signal,
    });
    // The two views of the same read allow toggling all-day holds in the
    // browser without a second grant or keeping the first access token.
    const { timed, holds, days } = waveBlocks(span, state.zone, result);
    respond({ outcome: "checked", ...span, days, timed, including: mergeBusyTimes(span, timed.concat(holds)) });
  } catch {
    respond({ outcome: "failed" });
  }
}
