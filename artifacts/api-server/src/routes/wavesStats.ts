/**
 * Astrowaves opt-in usage stats.
 *   POST /waves/stats { id, events: [{ e, p, t }] }  — ingest, only from installs that opted in
 *   GET  /waves/stats/summary?days=7                — what Charlie reads           [admin]
 *
 * Stored as usage_events rows with event "aw:<name>" and the install id in
 * tester_id, so no migration lands under a running beta.
 */
import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usageEvents } from "@workspace/db/schema";
import { sql } from "drizzle-orm";
import { requireAdmin } from "./events";
import { cleanBatch, isInstallId } from "../lib/wavesStats.js";

const router: IRouter = Router();

router.post("/waves/stats", async (req, res) => {
  const { id, events } = req.body ?? {};
  if (!isInstallId(id)) { res.status(400).json({ error: "bad id" }); return; }
  const rows = cleanBatch(events).map(r => ({ testerId: id, event: "aw:" + r.event, props: r.props, createdAt: r.at }));
  if (rows.length) db.insert(usageEvents).values(rows).catch(() => {});
  res.status(202).json({ ok: true, kept: rows.length });
});

router.get("/waves/stats/summary", requireAdmin, async (req, res) => {
  const days = Math.min(90, Math.max(1, parseInt((req.query.days as string) ?? "7", 10) || 7));
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const day = new Date(Date.now() - 864e5).toISOString();
  const q = (s: ReturnType<typeof sql>) => db.execute(s).then(r => (r as unknown as { rows: Record<string, unknown>[] }).rows ?? (r as unknown as Record<string, unknown>[]));
  const [active, byEvent, views, logs, setup, wants, daily, anyway] = await Promise.all([
    q(sql`select count(distinct tester_id) filter (where created_at >= ${day})::int as today, count(distinct tester_id)::int as period from usage_events where event like 'aw:%' and created_at >= ${since}`),
    q(sql`select substring(event from 4) as event, count(*)::int as n, count(distinct tester_id)::int as installs from usage_events where event like 'aw:%' and created_at >= ${since} group by event order by n desc`),
    q(sql`select props->>'view' as view, count(*)::int as n from usage_events where event = 'aw:tab' and created_at >= ${since} group by 1 order by n desc`),
    q(sql`select props->>'how' as how, count(*)::int as n from usage_events where event = 'aw:log' and created_at >= ${since} group by 1 order by n desc`),
    q(sql`select props->>'step' as step, count(distinct tester_id)::int as installs from usage_events where event = 'aw:setup' and created_at >= ${since} group by 1 order by 1`),
    q(sql`select props->>'want' as want, count(distinct tester_id)::int as installs from usage_events where event = 'aw:goal' and props->>'op' = 'add' and created_at >= ${since} group by 1 order by installs desc`),
    q(sql`select to_char(date_trunc('day', created_at at time zone 'America/Chicago'), 'YYYY-MM-DD') as day, count(distinct tester_id)::int as installs, count(*) filter (where event = 'aw:open')::int as opens from usage_events where event like 'aw:%' and created_at >= ${since} group by 1 order by 1`),,
    q(sql`select props->>'how' as how, count(*)::int as n from usage_events where event = 'aw:anyway' and created_at >= ${since} group by 1 order by n desc`)
  ]);
  res.json({ days, active: active[0] ?? { today: 0, period: 0 }, byEvent, views, logs, setup, wants, daily, anyway });
});

export default router;
