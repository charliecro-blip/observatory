import { Router, type IRouter } from "express";
import { db, testerProfiles, waveReminders as reminders } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { verifySession } from "../lib/accountAuth";
import { reminderInput, wakeWaveReminders } from "../lib/waveReminders";

const router: IRouter = Router();

router.use(async (req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  const owner = req.get("x-tester-id"), token = req.get("x-session-token");
  if (!owner || !token || (await verifySession(owner, token)).state !== "valid") {
    res.status(401).json({ error: "session_required" });
    return;
  }
  res.locals["owner"] = owner;
  next();
});

router.param("id", (_req, res, next, id: string) => {
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)) {
    res.status(400).json({ error: "invalid_id" });
    return;
  }
  next();
});

// Only return ids, so a browser can reconcile a pending save or cancellation.
// Nothing here exposes a destination, activity or another device's push keys.
router.get("/", async (_req, res) => {
  const rows = await db.select({ id: reminders.id }).from(reminders)
    .where(eq(reminders.testerId, res.locals["owner"]));
  res.json({ ids: rows.map(r => r.id) });
});

router.put("/:id", async (req, res) => {
  const testerId: string = res.locals["owner"];
  const id = req.params.id!;
  if (!process.env["VAPID_PUBLIC_KEY"] || !process.env["VAPID_PRIVATE_KEY"]) {
    res.status(503).json({ error: "unavailable" });
    return;
  }
  const input = reminderInput(req.body);
  if (!input) {
    res.status(400).json({ error: "invalid_reminder" });
    return;
  }
  const result = await db.transaction(async tx => {
    // Serialize concurrent tabs for this owner, including the queue limit.
    const [owner] = await tx.select({ id: testerProfiles.testerId }).from(testerProfiles)
      .where(eq(testerProfiles.testerId, testerId)).for("update");
    if (!owner) return 401;
    const pending = await tx.select({ id: reminders.id, start: reminders.startAt,
      lead: reminders.leadMinutes, endpoint: reminders.endpoint })
      .from(reminders).where(eq(reminders.testerId, testerId));
    const existing = pending.find(r => r.id === id);
    if (existing) return +existing.start === +input.startAt && existing.lead === input.leadMinutes &&
      existing.endpoint === input.endpoint ? 200 : 409;
    if (pending.length >= 21) return 429;
    const rows = await tx.insert(reminders).values({ id, testerId, ...input })
      .onConflictDoNothing().returning({ id: reminders.id });
    return rows.length ? 201 : 409;
  });
  if (result !== 200 && result !== 201) {
    res.status(result).json({ error: result === 429 ? "full" : "unavailable" });
    return;
  }
  wakeWaveReminders(+input.nextAttemptAt);
  res.status(result).json({ id });
});

router.delete("/:id", async (req, res) => {
  const rows = await db.delete(reminders).where(and(eq(reminders.testerId, res.locals["owner"]),
    eq(reminders.id, req.params.id!))).returning({ id: reminders.id });
  res.status(rows.length ? 204 : 404).end();
});

export default router;
