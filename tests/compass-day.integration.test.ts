import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";

// Same opt-in as the other route tests. Only this run's fresh accounts are
// touched. Mount only the routers under test without starting the API.
const scratch = process.env.TEST_DATABASE_URL;
const owner = "obs_day_test_" + randomUUID();
const other = "obs_day_other_" + randomUUID();
const block = {
  title: "Write a letter", windowType: "creative",
  startTime: "2026-12-28T13:21:00.000Z", endTime: "2026-12-28T14:51:00.000Z",
};
let pool: typeof import("@workspace/db").pool;
let server: import("node:http").Server;
let base = "";
async function call(path: string, method = "GET", body?: object, id = owner, version?: string) {
  const r = await fetch(base + path, {
    method, headers: {
      "x-tester-id": id, "Content-Type": "application/json",
      ...(version && { "If-Match": '"' + version + '"' }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, data: r.status === 204 ? null : await r.json() };
}

describe.skipIf(!scratch)("Today calendar writes (integration)", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = scratch!;
    pool = (await import("@workspace/db")).pool;
    const express = (await import("../artifacts/api-server/node_modules/express/index.js" as any)).default;
    const app = express();
    app.use(express.json());
    app.use("/api", (await import("../artifacts/api-server/src/routes/tasks.js")).default);
    app.use("/api", (await import("../artifacts/api-server/src/routes/planning.js")).default);
    app.use("/api", (await import("../artifacts/api-server/src/routes/habits.js")).default);
    server = app.listen(0, "127.0.0.1");
    if (!server.listening) await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.once("listening", resolve);
    });
    base = "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/api";
  });
  afterAll(async () => {
    server?.close();
    if (!pool) return;
    await pool.query("DELETE FROM habit_logs WHERE tester_id = ANY($1)", [[owner, other]]);
    await pool.query("DELETE FROM habits WHERE tester_id = ANY($1)", [[owner, other]]);
    await pool.query("DELETE FROM tasks WHERE tester_id = ANY($1)", [[owner, other]]);
    await pool.query("DELETE FROM planning_windows WHERE tester_id = ANY($1)", [[owner, other]]);
  });

  it("writes one calendar entry for two simultaneous saves, then moves it and returns the task on removal", async () => {
    const { data: task } = await call("/tasks", "POST", { title: block.title, dueDate: "2026-12-28" });
    expect(task.id).toBeGreaterThan(0);
    const create = () => call("/planning/windows", "POST", { ...block, taskId: task.id });
    const saves = await Promise.all([create(), create()]);
    expect(saves.map(s => s.status).sort()).toEqual([200, 201]);
    const id = saves[0].data.id;
    expect(saves[1].data.id).toBe(id);
    expect((await call("/planning/windows")).data).toHaveLength(1);
    expect((await call("/tasks")).data[0].planningWindowId).toBe(id);
    const path = "/planning/windows/" + id;
    const moved = await call(path, "PATCH", { startTime: "2026-12-28T13:40:00.000Z" });
    expect(moved.data).toMatchObject({ id, startTime: "2026-12-28T13:40:00.000Z" });
    expect((await call(path, "DELETE", undefined, other)).status).toBe(404);
    expect((await call("/tasks")).data[0].planningWindowId).toBe(id);
    expect((await call(path, "DELETE")).status).toBe(204);
    expect((await call("/tasks")).data[0]).toMatchObject({ id: task.id, dueDate: "2026-12-28", planningWindowId: null });
    expect((await call("/planning/windows")).data).toHaveLength(0);
    expect((await create()).status).toBe(201);
  });

  it("keeps the winner of two edits and its task link when a stale tab tries to remove it", async () => {
    const task = (await call("/tasks", "POST", { title: "Pick up prints" })).data;
    const plan = (await call("/planning/windows", "POST", { ...block, taskId: task.id })).data;
    const path = "/planning/windows/" + plan.id;
    const edit = (title: string) => call(path, "PATCH", { title }, owner, plan.updatedAt);
    const edits = await Promise.all([edit("Before lunch"), edit("After lunch")]);
    expect(edits.map(e => e.status).sort()).toEqual([200, 412]);
    const winner = edits.find(e => e.status === 200)!.data;
    expect(winner.updatedAt).not.toBe(plan.updatedAt);
    expect((await call(path, "DELETE", undefined, owner, plan.updatedAt)).status).toBe(412);
    expect((await call("/planning/windows")).data).toContainEqual(winner);
    expect((await call("/tasks")).data).toContainEqual(expect.objectContaining({
      id: task.id, planningWindowId: plan.id,
    }));
    expect((await call(path, "DELETE", undefined, owner, winner.updatedAt)).status).toBe(204);
  });

  it("edits and completes a task without changing its appointment", async () => {
    const { data: task } = await call("/tasks", "POST", { title: "Revise", dueDate: "2026-12-28" });
    const plan = await call("/planning/windows", "POST", { ...block, title: task.title, taskId: task.id });
    const path = "/tasks/" + task.id;
    const fields = { dueDate: "2026-12-29", title: "Read the draft aloud", estMinutes: 40 };
    const edited = await call(path, "PATCH", fields);
    expect(edited.data).toMatchObject({ ...fields, planningWindowId: plan.data.id });
    expect((await call(path, "PATCH", { done: true })).data.done).toBe("true");
    const undone = await call(path, "PATCH", { done: false, dueDate: null });
    expect(undone.data).toMatchObject({ done: "false", completedAt: null, dueDate: null, planningWindowId: plan.data.id });
    const calendar = await call("/planning/windows");
    expect(calendar.data).toContainEqual(expect.objectContaining({ id: plan.data.id, startTime: block.startTime, endTime: block.endTime }));
  });

  it("links a recurring habit once per start, and preserves its log after moving or removing a time", async () => {
    const { data: habit } = await call("/habits", "POST", { name: "Take a walk", cadence: "several", targetPerDay: 2 });
    const date = "2026-12-28";
    const read = async () => (await call("/habits?today=" + date)).data.find((h: { id: number }) => h.id === habit.id);
    const body = { ...block, habitId: habit.id };
    const create = () => call("/planning/windows", "POST", body);
    expect((await call("/planning/windows", "POST", body, other)).status).toBe(404);
    expect((await call("/planning/windows", "POST", { ...body, taskId: 1 })).status).toBe(400);
    expect((await call("/planning/windows", "POST", { ...body, adHoc: true })).status).toBe(400);
    expect((await call("/planning/windows", "POST", { ...body, habitId: -1 })).status).toBe(400);
    const saves = await Promise.all([create(), create()]);
    const plan = saves[0].data;
    const ref = { version: 1, origin: "habit", habitId: habit.id };
    expect(saves.map(s => s.status).sort()).toEqual([200, 201]);
    expect(saves[1].data).toMatchObject({ id: plan.id, title: habit.name, timingProvenance: ref });
    expect(await read()).toMatchObject({ doneToday: false, countToday: 0 });
    const later = await call("/planning/windows", "POST", { ...body,
      startTime: "2026-12-28T18:21:00.000Z", endTime: "2026-12-28T19:51:00.000Z" });
    expect(later.status).toBe(201);
    expect(later.data.id).not.toBe(plan.id);
    const path = "/planning/windows/" + plan.id;
    const moved = await call(path, "PATCH", { startTime: "2026-12-28T13:55:00.000Z" });
    expect(moved.data).toMatchObject({ id: plan.id, timingProvenance: ref });
    expect((await call("/habits/" + habit.id + "/log", "POST", { date })).status).toBe(201);
    expect((await call(path, "DELETE")).status).toBe(204);
    expect(await read()).toMatchObject({ doneToday: false, countToday: 1 });
    expect((await call("/habits/" + habit.id, "DELETE")).status).toBe(200);
    expect((await create()).status).toBe(404);
  });

  it("ignores arbitrary calendar metadata and rejects invalid times", async () => {
    const fake = { version: 1, origin: "habit", habitId: 42 };
    const saved = await call("/planning/windows", "POST", { ...block, timingProvenance: fake });
    expect(saved.data.timingProvenance).toBeNull();
    const path = "/planning/windows/" + saved.data.id;
    for (const update of [{ startTime: block.endTime }, { endTime: null }, { startTime: null },
      { endTime: "2026-12-28T12:00:00Z" }, { startTime: "bad date" }, { title: "  " }]) {
      expect((await call(path, "PATCH", update)).status).toBe(400);
    }
    expect((await call("/planning/windows")).data).toContainEqual(saved.data);
    const log = await call("/planning/windows", "POST", { ...block, adHoc: true, endTime: block.startTime });
    expect(log.status).toBe(201);
    expect(log.data).toMatchObject({ adHoc: true, startTime: block.startTime, endTime: block.startTime });
    for (const endTime of ["bad date", block.startTime, "2026-12-28T12:00:00Z"]) {
      expect((await call("/planning/windows", "POST", { ...block, endTime })).status).toBe(400);
    }
  });

  it("logs and undoes one entry at a time for a daily count", async () => {
    const { data: habit } = await call("/habits", "POST", { name: "Stretch", cadence: "several", targetPerDay: 2 });
    const date = "2026-12-28";
    const path = "/habits/" + habit.id + "/log";
    const read = async () => (await call("/habits?today=" + date)).data.find((h: { id: number }) => h.id === habit.id);
    expect(await read()).toMatchObject({ countToday: 0, doneToday: false });
    expect((await call(path, "POST", { date })).status).toBe(201);
    expect(await read()).toMatchObject({ countToday: 1, doneToday: false });
    await call(path, "POST", { date });
    expect(await read()).toMatchObject({ countToday: 2, doneToday: true });
    await call(path + "?date=" + date, "DELETE");
    expect(await read()).toMatchObject({ countToday: 1, doneToday: false });
    expect((await call("/habits?today=" + date, "GET", undefined, other)).data).toHaveLength(0);
  });

  it("refuses an unavailable task instead of creating a calendar entry without a link", async () => {
    const task = (await call("/tasks", "POST", { title: block.title })).data;
    const result = await call("/planning/windows", "POST", { ...block, taskId: task.id }, other);
    expect(result.status).toBe(404);
    expect((await call("/planning/windows", "GET", undefined, other)).data).toHaveLength(0);
  });

  it("protects a reviewed time from two simultaneous saves, with adjacent sessions and logs allowed", async () => {
    const url = "/planning/windows";
    const first = { ...block, onlyIfFree: true, startTime: "2026-12-29T13:00:00.000Z", endTime: "2026-12-29T13:35:00.000Z" };
    await call(url, "POST", { ...first, onlyIfFree: false, adHoc: true });
    const results = await Promise.all([call(url, "POST", first), call(url, "POST", { ...first, title: "Another tab" })]);
    expect(results.map(r => r.status).sort()).toEqual([201, 409]);
    const saved = results.find(r => r.status === 201)!.data;
    const after = await call(url, "POST", { ...first, startTime: first.endTime, endTime: "2026-12-29T14:30:00.000Z" });
    expect(after.status).toBe(201);
    const change = (startTime: string) => call(url + "/" + after.data.id, "PATCH",
      { startTime, onlyIfFree: true }, owner, after.data.updatedAt);
    expect((await change("2026-12-29T13:34:00.000Z")).status).toBe(409);
    expect((await change("2026-12-29T13:40:00.000Z")).status).toBe(200);
    expect((await call(url)).data).toContainEqual(saved);
    expect((await call(url, "POST", first, other)).status).toBe(201);
  });

  it("cannot move a task that was scheduled or finished after the review opened", async () => {
    const url = "/planning/windows";
    const task = (await call("/tasks", "POST", { title: block.title, dueDate: "2026-12-30" })).data;
    const first = { ...block, taskId: task.id, startTime: "2026-12-30T13:00:00.000Z", endTime: "2026-12-30T13:35:00.000Z" };
    const booked = await call(url, "POST", first);
    const proposed = { ...first, onlyIfFree: true, startTime: first.endTime, endTime: "2026-12-30T14:00:00.000Z" };
    expect((await call(url, "POST", proposed)).status).toBe(409);
    expect((await call(url)).data).toContainEqual(booked.data);
    await call(url + "/" + booked.data.id, "DELETE");
    await call("/tasks/" + task.id, "PATCH", { done: true });
    expect((await call(url, "POST", proposed)).status).toBe(409);
    expect((await call("/tasks")).data).toContainEqual(expect.objectContaining({
      id: task.id, dueDate: "2026-12-30", done: "true", planningWindowId: null,
    }));
  });
});
