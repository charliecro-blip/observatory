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
import { cleanBatch, isInstallId, STAT_ACTIVITIES } from "../lib/wavesStats.js";

const router: IRouter = Router();

router.post("/waves/stats", async (req, res) => {
  const { id, events } = req.body ?? {};
  if (!isInstallId(id)) { res.status(400).json({ error: "bad id" }); return; }
  const rows = cleanBatch(events).map(r => ({ testerId: id, event: "aw:" + r.event, props: r.props, createdAt: r.at }));
  // The client still submits in the background. Only acknowledge rows that
  // made it into the database, including on the last request before close.
  if (rows.length) {
    try { await db.insert(usageEvents).values(rows); }
    catch { res.status(503).json({ ok: false, kept: 0 }); return; }
  }
  res.status(202).json({ ok: true, kept: rows.length });
});

// No new event, persistent identity, or client-side timer. Setup steps may have
// been held before consent. Start the clock at the first other event. Two
// elapsed weeks are independent of the server timezone and clock changes.
function firstTwoWeeks(since: string, end: string) {
  const categories = sql.join(STAT_ACTIVITIES.map(key => sql`${key}`), sql`, `);
  return sql`
    with starts as (
      select tester_id, min(created_at) as started
      from usage_events
      where event like 'aw:%' and event <> 'aw:setup'
        and tester_id ~ '^aw_[a-z0-9]{8,32}$' and created_at <= ${end}
      group by tester_id
      having min(created_at) + interval '336 hours' > ${since}
    ), categories as (
      select s.tester_id, s.started + interval '336 hours' <= ${end} as complete,
        u.props->>'want' as want,
        bool_or(u.created_at < s.started + interval '168 hours') as w1,
        bool_or(u.created_at >= s.started + interval '168 hours') as w2
      from starts s left join usage_events u on u.tester_id = s.tester_id
        and u.event = 'aw:log' and u.props->>'how' in ('caught','other','manual')
        and u.created_at >= s.started and u.created_at < s.started + interval '336 hours'
      group by s.tester_id, s.started, u.props->>'want'
    ), installs as (
      select tester_id, complete, bool_or(w1) as w1, bool_or(w2) as w2,
        bool_or(w1 and w2 and want in (${categories})) as same
      from categories group by tester_id, complete
    )
    select count(*) filter (where complete)::int as complete,
           count(*) filter (where not complete)::int as "inProgress",
           count(*) filter (where complete and w1)::int as first,
           count(*) filter (where complete and w2)::int as second,
           count(*) filter (where complete and w1 and w2)::int as both,
           count(*) filter (where complete and same)::int as same
    from installs`;
}

router.get("/waves/stats/summary", requireAdmin, async (req, res) => {
  const days = Math.min(90, Math.max(1, parseInt((req.query.days as string) ?? "7", 10) || 7));
  const now = Date.now();
  const since = new Date(now - days * 864e5).toISOString();
  const day = new Date(now - 864e5).toISOString();
  const q = (s: ReturnType<typeof sql>) => db.execute(s).then(r => (r as unknown as { rows: Record<string, unknown>[] }).rows ?? (r as unknown as Record<string, unknown>[]));
  const [active, byEvent, views, logs, setup, wants, daily, anyway, fortnight] = await Promise.all([
    q(sql`select count(distinct tester_id) filter (where created_at >= ${day})::int as today, count(distinct tester_id)::int as period from usage_events where event like 'aw:%' and created_at >= ${since}`),
    q(sql`select substring(event from 4) as event, count(*)::int as n, count(distinct tester_id)::int as installs from usage_events where event like 'aw:%' and created_at >= ${since} group by event order by n desc`),
    q(sql`select props->>'view' as view, count(*)::int as n from usage_events where event = 'aw:tab' and created_at >= ${since} group by 1 order by n desc`),
    q(sql`select props->>'how' as how, count(*)::int as n from usage_events where event = 'aw:log' and created_at >= ${since} group by 1 order by n desc`),
    q(sql`select props->>'step' as step, count(distinct tester_id)::int as installs from usage_events where event = 'aw:setup' and created_at >= ${since} group by 1 order by 1`),
    q(sql`select props->>'want' as want, count(distinct tester_id)::int as installs from usage_events where event = 'aw:goal' and props->>'op' = 'add' and created_at >= ${since} group by 1 order by installs desc`),
    q(sql`select to_char(date_trunc('day', created_at at time zone 'America/Chicago'), 'YYYY-MM-DD') as day, count(distinct tester_id)::int as installs, count(*) filter (where event = 'aw:open')::int as opens from usage_events where event like 'aw:%' and created_at >= ${since} group by 1 order by 1`),
    q(sql`select props->>'how' as how, count(*)::int as n from usage_events where event = 'aw:anyway' and created_at >= ${since} group by 1 order by n desc`),
    q(firstTwoWeeks(since, new Date(now).toISOString())),
  ]);
  res.json({ days, active: active[0] ?? { today: 0, period: 0 }, byEvent, views, logs, setup, wants, daily, anyway, fortnight: fortnight[0] });
});

export default router;
