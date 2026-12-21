import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";

// Exercise the actual JSON boundary. A gap in Promise.all once made an entire
// answer breakdown disappear while the event still showed up in totals.
const scratch = process.env.TEST_DATABASE_URL;
const auth = randomUUID();
const ids = Array.from({ length: 9 }, () => "aw_" + randomUUID().replace(/-/g, ""));
let pool: typeof import("@workspace/db").pool;
let server: import("node:http").Server;
let base: string;
const day = 86_400_000;
const now = Date.parse("2026-11-09T13:00:00Z"); // spans a US clock change

describe.skipIf(!scratch)("Astrowaves reporting with a scratch database", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", scratch!);
    vi.stubEnv("ADMIN_TOKEN", auth);
    pool = (await import("@workspace/db")).pool;
    const express = (await import("../artifacts/api-server/node_modules/express/index.js" as any)).default;
    const app = express();
    app.use(express.json());
    app.use("/api", (await import("../artifacts/api-server/src/routes/wavesStats.js")).default);
    server = app.listen(0, "127.0.0.1");
    if (!server.listening) await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.once("listening", resolve);
    });
    base = "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/api/waves/stats";
    vi.spyOn(Date, "now").mockReturnValue(now);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    server?.close();
    if (pool) await pool.query("DELETE FROM usage_events WHERE tester_id = ANY($1)", [ids]);
  });

  async function report() {
    const result = await fetch(base + "/summary?days=7", { headers: { "x-admin-token": auth } });
    expect(result.status).toBe(200);
    return result.json();
  }
  async function seed(i: number, age: number, event: string, how?: string, want?: string) {
    await pool.query("INSERT INTO usage_events (tester_id,event,props,created_at) VALUES ($1,$2,$3,$4)",
      [ids[i], "aw:" + event, JSON.stringify({ how, want }), new Date(now - age * day)]);
  }

  it("requires the admin token and returns the answers as well as the event count", async () => {
    expect((await fetch(base + "/summary")).status).toBe(404);
    const before = await report();
    await seed(0, 3, "anyway", "no", "write");
    const after = await report();
    const count = (s: any, k: string, field: string, value: string) =>
      s[k]?.find((r: any) => r[field] === value)?.n ?? 0;
    expect(count(after, "byEvent", "event", "anyway") - count(before, "byEvent", "event", "anyway")).toBe(1);
    expect(count(after, "anyway", "how", "no") - count(before, "anyway", "how", "no")).toBe(1);
    expect(JSON.stringify(after)).not.toContain(ids[0]);
  });

  it("uses complete 336-hour windows ending in the period, counts each install once and ignores skips", async () => {
    const before = (await report()).fortnight;
    // Only installs 1–5 have complete reporting windows ending in these seven days.
    for (const i of [1, 2, 3, 4, 5]) await seed(i, 16, "open");
    await seed(1, 15, "log", "caught", "write");
    await seed(1, 14, "log", "caught", "write"); // repeated in W1
    await seed(1, 9, "log", "other", "write"); // exactly 168 hours
    await seed(1, 8, "log", "caught", "write");
    await seed(2, 11, "log", "other", "move");
    await seed(2, 6, "log", "manual", "walk"); // different category
    await seed(3, 10, "log", "skip", "run");
    await seed(3, 7, "log", "caught", "run");
    await seed(4, 14, "log", "caught", "create");
    await seed(4, 2, "log", "caught", "create"); // exactly 336 hours, outside
    await seed(5, 8, "log"); // unclassified legacy tap
    await seed(6, 17, "setup"); // saved locally until consent
    await seed(6, 12, "open"); // still in progress
    await seed(7, 40, "open");
    await seed(7, 17, "open"); // not the first report
    await seed(8, 3, "setup");
    const after = await report();
    for (const [key, n] of Object.entries({ complete: 5, first: 3, second: 3, both: 2, same: 1, inProgress: 1 })) {
      expect(after.fortnight[key] - before[key], key).toBe(n);
    }
    for (const id of ids) expect(JSON.stringify(after)).not.toContain(id);
  });
});
