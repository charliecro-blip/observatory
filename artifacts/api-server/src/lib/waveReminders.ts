import { db, waveReminders as reminders } from "@workspace/db";
import { asc, eq, lte } from "drizzle-orm";
import webpush from "web-push";
import { logger } from "./logger";

const minute = 60_000;
const hour = 60 * minute;
const leads = new Set([0, 5, 10, 15, 30, 60]);
const bytes = (v: unknown, n: number): v is string =>
  typeof v === "string" && v.length === Math.ceil(n * 4 / 3) && /^[A-Za-z0-9_-]+$/.test(v) &&
    Buffer.from(v, "base64url").toString("base64url") === v;

// Only accept Web Push providers. A client-supplied URL must never turn
// the delivery worker into a general URL fetcher.
function supported(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048 || !/^https:\/\/[a-z0-9.-]+\/[!-~]+$/.test(value)) return false;
  let url: URL;
  try { url = new URL(value); } catch { return false; }
  if (url.hash || url.href !== value) return false;
  switch (url.hostname) {
    case "fcm.googleapis.com": return /^\/(?:fcm\/send|wp)\/[^/]+$/.test(url.pathname);
    case "updates.push.services.mozilla.com": return url.pathname.startsWith("/wpush/");
    case "web.push.apple.com": return url.pathname.length > 1;
    default: return /^[a-z0-9.-]+\.notify\.windows\.com$/.test(url.hostname) && url.pathname.length > 1;
  }
}

export function reminderInput(raw: unknown, now = Date.now()) {
  if (!raw || typeof raw !== "object") return;
  const { start, lead, subscription } = raw as Record<string, unknown>;
  if (typeof start !== "number" || !Number.isSafeInteger(start) || start > now + 169 * hour ||
      typeof lead !== "number" || !leads.has(lead) || start - lead * minute <= now ||
      !subscription || typeof subscription !== "object") return;
  const { endpoint, keys } = subscription as Record<string, unknown>;
  if (!keys || typeof keys !== "object" || !supported(endpoint)) return;
  const { p256dh, auth } = keys as Record<string, unknown>;
  if (!bytes(auth, 16) || !bytes(p256dh, 65) || Buffer.from(p256dh, "base64url")[0] !== 4) return;
  return { startAt: new Date(start), nextAttemptAt: new Date(start - lead * minute),
    leadMinutes: lead, endpoint, p256dh, auth };
}

type Sender = (subscription: webpush.PushSubscription, message: string, options: webpush.RequestOptions) => Promise<unknown>;

// Lock one due row for a bounded send. Another instance can deliver other
// alerts during a deploy, and a cancellation waits for an in-flight send.
// The push service and browser both coalesce retries for the same id.
export async function deliverNext(send: Sender, now = Date.now()): Promise<boolean> {
  return db.transaction(async tx => {
    const [row] = await tx.select().from(reminders).where(lte(reminders.nextAttemptAt, new Date(now)))
      .orderBy(asc(reminders.nextAttemptAt)).limit(1).for("update", { skipLocked: true });
    if (!row) return false;
    const { id, endpoint, auth, p256dh, attempts } = row;
    const expires = +row.startAt + minute;
    if (now < expires && supported(endpoint)) {
      try {
        await send({ endpoint, keys: { p256dh, auth } }, JSON.stringify({ id, start: +row.startAt }), {
          TTL: Math.min(3600, Math.floor((expires - now) / 1000)), urgency: "high",
          timeout: 6000, topic: id.replaceAll("-", ""),
        });
      } catch (error) {
        // Never log a push exception. It can contain the endpoint and keys.
        const status = (error as {statusCode?:number} | null)?.statusCode;
        const retry = now + 10_000 * (2 ** attempts);
        if ((!status || status === 408 || status === 429 || status >= 500) && attempts < 3 && retry < expires) {
          await tx.update(reminders).set({ attempts: attempts + 1, nextAttemptAt: new Date(retry) })
            .where(eq(reminders.id, id));
          return true;
        }
        logger.warn("Could not deliver a one-time Astrowaves reminder");
      }
    }
    await tx.delete(reminders).where(eq(reminders.id, id));
    return true;
  });
}

// Wake on the next scheduled minute, including after restarts. The hourly
// reconciliation lets the database sleep when there are no reminders.
let timer: ReturnType<typeof setTimeout> | undefined;
let nextWake = Infinity;
let running = false;
let delivering = false;

export function wakeWaveReminders(at: number) {
  if (!running || at >= nextWake) return;
  nextWake = at;
  if (!delivering) arm();
}

function arm() {
  clearTimeout(timer);
  timer = setTimeout(tick, Math.max(0, nextWake - Date.now()));
  timer.unref();
}

async function tick() {
  delivering = true;
  nextWake = Infinity;
  try {
    // Bound each batch so other requests also get a turn.
    for (let i = 0; i < 12; i++) {
      if (!await deliverNext((...args) => webpush.sendNotification(...args))) break;
    }
    const [next] = await db.select({ at: reminders.nextAttemptAt }).from(reminders)
      .orderBy(asc(reminders.nextAttemptAt)).limit(1);
    // During a rolling deploy the next row may be locked by the previous
    // instance. Avoid spinning on it while the push service responds.
    const now = Date.now();
    wakeWaveReminders(next ? Math.max(+next.at, now + 500) : now + hour);
  } catch {
    logger.warn("Could not check pending Astrowaves reminders");
    wakeWaveReminders(Date.now() + 15_000);
  } finally {
    delivering = false;
    arm();
  }
}

export function startWaveReminders() {
  if (!process.env["VAPID_PUBLIC_KEY"] || !process.env["VAPID_PRIVATE_KEY"]) return;
  running = true;
  wakeWaveReminders(Date.now());
}
