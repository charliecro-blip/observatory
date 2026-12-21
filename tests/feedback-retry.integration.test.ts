import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";

const scratch = process.env.TEST_DATABASE_URL;
const tester = "obs_note_" + randomUUID();
const key = () => randomUUID().replaceAll("-", "");
const admin = randomUUID();
const draft = { kind: "broken", note: "The app did not confirm my time.",
  context: { view: "today", surface: "astrowaves-phone", install: "n_synthetic", hidden: "not allowed" } };
let base: string, pool: typeof import("@workspace/db").pool;
let server: import("node:http").Server;

describe.skipIf(!scratch)("Feedback retries on an isolated database", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", scratch!);
    vi.stubEnv("ADMIN_TOKEN", admin);
    pool = (await import("@workspace/db")).pool;
    const express = (await import("../artifacts/api-server/node_modules/express/index.js" as any)).default;
    const app = express();
    app.use(express.json());
    app.use("/api", (await import("../artifacts/api-server/src/routes/feedback.js")).default);
    server = app.listen(0, "127.0.0.1");
    if (!server.listening) await new Promise<void>((resolve, reject) => {
      server.once("error", reject); server.once("listening", resolve);
    });
    base = "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/api/feedback";
  });
  afterAll(async () => {
    server?.close();
    vi.unstubAllEnvs();
    if (pool) await pool.query("DELETE FROM usage_events WHERE tester_id=$1 AND event='feedback'", [tester]);
  });
  const send = (message: object) => fetch(base, {
    method: "POST", headers: { "x-tester-id": tester, "content-type": "application/json" },
    body: JSON.stringify(message),
  });
  async function entries() {
    const response = await fetch(base + "?limit=200", { headers: { "x-admin-token": admin } });
    expect(response.status).toBe(200);
    return (await response.json()).entries.filter((row: any) => row.testerId === tester);
  }

  it("stores simultaneous retries once and keeps a new intentional note", async () => {
    const submissionId = key(), note = { ...draft, submissionId };
    const responses = await Promise.all(Array.from({ length: 6 }, () => send(note)));
    for (const r of responses) { expect(r.status).toBe(201); expect(await r.json()).toEqual({ ok: true }); }
    const rows = await entries();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "broken", note: draft.note, install: "n_synthetic" });
    expect(JSON.stringify(rows)).not.toMatch(/not allowed|submissionId/);
    expect(JSON.stringify(rows)).not.toContain(submissionId);
    expect((await send({ ...draft, submissionId: key() })).status).toBe(201);
    expect(await entries()).toHaveLength(2);
  });

  it("never reports a changed message saved under an old receipt", async () => {
    const submissionId = key();
    expect((await send({ ...draft, submissionId })).status).toBe(201);
    expect((await send({ ...draft, submissionId, note: "Another note" })).status).toBe(409);
    expect((await send({ ...draft, submissionId, context: { install: "another" } })).status).toBe(409);
    expect((await send({ ...draft, submissionId: "invalid" })).status).toBe(400);
  });

  it("preserves category-only feedback and old clients with no receipt", async () => {
    const before = await entries();
    expect((await send({ kind: "idea" })).status).toBe(201);
    expect((await send({ kind: "idea" })).status).toBe(201);
    expect((await entries()).length - before.length).toBe(2);
  });
});
