import { Router } from "express";
import { rateLimit } from "express-rate-limit";

// The browser opens files itself. Only provider subscription links need
// a relay, as the providers do not necessarily allow cross-origin reads.
// Never accept a general URL, credentials, redirects, or a user-supplied
// header. The link and returned file must not appear in logs or caches.
const router = Router();
const maxBytes = 5 * 1024 * 1024;
export function calendarAddress(source: unknown, address: unknown) {
  if (typeof address !== "string" || address.length > 4096 ||
      !/^(?:webcal|https):\/\/[a-zA-Z0-9.-]+\//i.test(address) ||
      /[\s\\?#]/.test(address)) return null;
  let url: URL;
  try { url = new URL(address.replace(/^webcal:/i, "https:")); }
  catch { return null; }
  if (url.username || url.password || url.port || url.protocol !== "https:") return null;
  if (source === "apple" && /^(?:p\d{1,4}-)?caldav\.icloud\.com$/.test(url.hostname) &&
      /^\/published\/2\/[A-Za-z0-9_=-]{16,}$/.test(url.pathname)) return url;
  if (source === "outlook" && ["outlook.office365.com","outlook.office.com","outlook.live.com"].includes(url.hostname) &&
      /^\/owa\/calendar\/[A-Za-z0-9@+._%-]+\/[A-Za-z0-9_-]{8,}\/calendar\.ics$/i.test(url.pathname) &&
      !/%(?!40|2b)/i.test(url.pathname)) return url;
  return null;
}

export async function readFeed(url: URL, signal: AbortSignal) {
  const result = await fetch(url, {
    signal, redirect: "error", credentials: "omit", cache: "no-store",
    headers: { Accept: "text/calendar, application/octet-stream;q=0.8" },
  });
  if (result.status !== 200 || !result.body || Number(result.headers.get("content-length")) > maxBytes) {
    await result.body?.cancel();
    throw new Error("Calendar unavailable");
  }
  const reader = result.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBytes) throw new Error("Calendar too large");
      chunks.push(chunk.value);
    }
  } finally { await reader.cancel(); }
  const file = Buffer.concat(chunks);
  if (!/^\s*BEGIN:VCALENDAR\s*$/im.test(file.subarray(0, 100).toString("utf8").split(/\r?\n/)[0] ?? "")) {
    throw new Error("Not a calendar");
  }
  return file;
}

router.post("/waves/calendar-feed",
  rateLimit({ windowMs: 15*60000, limit: 30, standardHeaders: true, legacyHeaders: false }),
  async (req,res) => {
    res.set("Cache-Control", "private, no-store");
    const origin = req.get("origin");
    const local = ["localhost","127.0.0.1"].includes(req.hostname) && /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin ?? "");
    if (!req.is("application/json") || !(local || (req.hostname === "compass.day" && origin === "https://compass.day"))) {
      res.status(403).json({error:"wrong_origin"});
      return;
    }
    const url = calendarAddress(req.body?.source, req.body?.address);
    if (!url) { res.status(400).json({error:"invalid_calendar_link"}); return; }
    try {
      const file = await readFeed(url, AbortSignal.timeout(10000));
      res.set("Content-Security-Policy", "default-src 'none'; sandbox");
      res.set("X-Content-Type-Options", "nosniff");
      res.set("Content-Disposition", 'attachment; filename="calendar.ics"');
      res.type("application/octet-stream").send(file);
    } catch {
      res.status(502).json({error:"calendar_unavailable"});
    }
  });

export default router;
