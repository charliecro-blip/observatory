import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const src = join(__dirname, "../artifacts/tides/astrowaves");
const bridge = readFileSync(join(src, "native/host.js"), "utf8");
const app = readFileSync(join(src, "web/app.html"), "utf8");
const minute = 60_000;
const at = Date.parse("2026-12-28T13:21:00Z");
const wave = {
  id: "write:" + (at - 8 * minute), start: at - 8 * minute, end: at + 32 * minute,
  at: at + 32_000, kind: "crossing", tier: "strong", planet: "Mercury", reason: "Mercury rising",
  goal: { want: "write", mine: { want: "write", label: "My letter" }, lead: 10, dur: 20 },
};
function section(from: string, to: string) {
  const i = app.indexOf(from), j = app.indexOf(to, i);
  if (i < 0 || j < 0) throw Error("Missing " + from);
  return app.slice(i, j);
}
type Notification = {
  id: number; title: string; body: string; extra: { at: number; follow?: string };
  schedule: { at: Date };
};
function phone() {
  const clock = { now: at - 60 * minute };
  const local = new Map<string, string>();
  const pending = new Map<number, Notification>();
  const messages: string[] = [], sheets: string[] = [], seen: string[] = [];
  const created: Record<string, unknown>[] = [];
  let activate = () => {};
  const state = { display: "prompt", permission: "granted", calendar: "granted", prompts: 0,
    unavailable: false, accepted: true, delay: 0, stuck: false, deliveredCleared: 0, calendars: [] as Array<string | null> };
  let queued: Notification[] = [];
  function deliver() {
    for (const n of queued) pending.set(n.id, n);
    queued = [];
  }
  let react = (_action: string, _note: Notification) => {};
  const plugins: Record<string, object> = {
    App: { addListener(_k: string, fn: (s: object) => void) { activate = () => fn({ isActive: true }); } },
    LocalNotifications: {
      async addListener(event: string, cb: (e: object) => void) {
        if (event === "localNotificationActionPerformed") react = (actionId, notification) => cb({ actionId, notification });
      },
      async checkPermissions() { return { display: state.display }; },
      async requestPermissions() { state.prompts++; state.display = state.permission; return { display: state.display }; },
      async getPending() {
        if (!state.delay--) deliver();
        return { notifications: [...pending.values()] };
      },
      async schedule({ notifications }: { notifications: Notification[] }) {
        if (state.unavailable) throw Error("OS error");
        if (state.accepted) queued.push(...notifications);
        if (state.delay <= 0) deliver();
      },
      async removeAllDeliveredNotifications() { state.deliveredCleared++; },
      async cancel({ notifications }: { notifications: Notification[] }) {
        if (!state.stuck) for (const n of notifications) pending.delete(n.id);
      },
    },
    CapacitorCalendar: {
      async requestFullCalendarAccess() { return { result: state.calendar }; },
      async createEvent(d: Record<string, unknown>) {
        created.push(d);
        const id = state.calendars.length ? state.calendars.shift() : "new";
        if (id === "error") throw Error("write failed");
        return { id };
      },
    },
  };
  const S = { onboarded: true, loc: { tz: "America/Chicago" }, calSkip: true, ping: "saved",
    saved: [] as string[], goals: [wave.goal.mine], done: [] as { wave: string }[] };
  const KEY = "astrowaves-web";
  const save = () => { local.set(KEY, JSON.stringify(S)); };
  save();
  const P = { GOALS: { write: { step: "open the file" } }, actFor() { return "write"; },
    plan() { return { goals: [{ ...wave.goal, windows: [wave], step: "open the file" }] }; } };
  const web = vm.createContext({
    window: { Capacitor: { registerPlugin: (k: string) => plugins[k] }, StarswellPlan: P, addEventListener() {} },
    Date: class extends Date { static now() { return clock.now; } },
    localStorage: { removeItem: (k: string) => local.delete(k), getItem: (k: string) => local.get(k), setItem: (k: string, v: string) => local.set(k, v) },
    setTimeout: (fn: () => void) => queueMicrotask(fn),
    S, P, save, render() {}, goalName: (gl: typeof wave.goal.mine) => gl.label, remember: (w: typeof wave) => seen.push(w.id),
    word: () => "Think", tz: () => S.loc.tz, dayName: () => "Monday", esc: (s: string) => s.replaceAll("<", "&lt;"),
    tm: (n: number) => new Date(n).toISOString().slice(11, 16), toast: (s: string) => messages.push(s), sheet: (s: string) => sheets.push(s),
  });
  vm.runInContext(bridge + "\nvar HOST = window.AW_HOST;\n" +
    section("function compassStart(", "// Freeze the offered") + section("var phoneBusy =", "function icsText(") +
    section("function addToCalendar(", "// The waves the phone") + section("function leadOf(", "function leadSelect("), web);
  async function refresh() {
    save(); activate();
    await new Promise(resolve => setImmediate(resolve));
  }
  return { web, S, messages, sheets, seen, state, local, created, pending, clock, save, refresh,
    react: (action: string, n: Notification) => react(action, n) };
}
describe("iPhone calendar and notification handoff", () => {
  it("does not ask for permission on a save or foreground, and a denial does not save a phantom reminder", async () => {
    const { web, state, S, refresh, messages, sheets, local, seen } = phone();
    await refresh();
    web.HOST.post("save", S);
    await refresh();
    expect(state.prompts).toBe(0);
    state.permission = "denied";
    await web.phoneReminder(wave);
    expect(state.prompts).toBe(1);
    expect(S.saved).toEqual([]);
    expect(seen).toEqual([]);
    expect(messages).toEqual([]);
    expect(local.has("aw-native-extra")).toBe(false);
    expect(sheets[0]).toMatch(/Notifications are off.*Open Settings/);
    state.display = "granted"; // changed in Settings
    await web.phoneReminder(wave);
    expect(state.prompts).toBe(1);
    expect(messages[0]).toMatch(/scheduled.*13:11/);
    expect(S.saved).toEqual([wave.id]);
  });
  it("can set a first reminder before the optional calendar step, without an automatic prompt on save", async () => {
    const { web, S, save, state, messages } = phone();
    S.onboarded = false; save();
    web.HOST.post("save", S);
    expect(state.prompts).toBe(0);
    await web.phoneReminder(wave);
    expect(messages[0]).toMatch(/Monday at 13:11/);
    expect(S.onboarded).toBe(false);
    expect(state.prompts).toBe(1);
  });
  it("uses the offered minute, waits for the OS queue, and keeps a pending check-in across a reopen", async () => {
    const { web, S, pending, clock, state, refresh, messages } = phone();
    state.delay = 2;
    await Promise.all([web.phoneReminder(wave), web.phoneReminder(wave)]);
    expect(messages).toHaveLength(1);
    expect(pending.size).toBe(2);
    const [before, after] = [...pending.values()].sort((a, b) => a.extra.at - b.extra.at);
    expect(+before!.schedule.at).toBe(at - 10 * minute);
    expect(before!.body).toMatch(/Mercury rising.*7:21.*open the file/);
    expect(+after!.schedule.at).toBe(wave.end + 15 * minute);
    clock.now = at; pending.delete(before!.id);
    await refresh();
    expect([...pending.keys()]).toEqual([after!.id]);
    S.done.push({ wave: wave.id });
    await refresh();
    expect(pending.size).toBe(0);
  });
  it("does not interrupt a longer session with a check-in when the crossing ends", async () => {
    for (const length of [90, 120]) {
      const { web, pending, refresh } = phone();
      const long = { ...wave, goal: { ...wave.goal, dur: 90 } };
      await web.phoneReminder(long, length);
      await refresh();
      const follow = [...pending.values()].find(n => n.extra.follow === wave.id);
      expect(+follow!.schedule.at).toBe(at + (length + 15) * minute);
    }
  });
  it("leaves late follow-ups for Today instead of sending a notification during sleep", async () => {
    const { web, S, pending, save } = phone();
    Object.assign(S, { sleep: 22.5, wake: 7 });
    save();
    const late = at + 14 * 60 * minute; // 9:21 pm local, then a one hour activity
    await web.phoneReminder({ ...wave, id: "write:" + late, at: late, start: late, end: late + 10 * minute,
      goal: { ...wave.goal, dur: 60 } });
    expect([...pending.values()].filter(n => n.extra.follow)).toEqual([]);
    expect(pending.size).toBe(1);
  });
  it("lets someone keep a requested reminder without the later question, even after the first alert", async () => {
    const { web, state, pending, refresh, clock, S } = phone();
    await web.phoneReminder(wave);
    expect(pending.size).toBe(2);
    Object.assign(S, { followUp: false });
    await refresh();
    expect(pending.size).toBe(1);
    expect([...pending.values()][0]?.extra.follow).toBeUndefined();
    Object.assign(S, { followUp: true });
    await refresh();
    expect(pending.size).toBe(2);
    clock.now = at;
    for (const n of pending.values()) if (!n.extra.follow) pending.delete(n.id);
    Object.assign(S, { followUp: false });
    await refresh();
    expect(pending.size).toBe(0);
    expect(state.prompts).toBe(1);
  });
  it("does not follow up on automatic suggestions that the person never picked", async () => {
    const { S, state, pending, refresh } = phone();
    S.ping = "gentle";
    state.display = "granted";
    await refresh();
    expect(pending.size).toBe(1);
    expect([...pending.values()][0]?.extra.follow).toBeUndefined();
    expect(state.prompts).toBe(0);
  });
  it("dispatches only a tap on a check-in, and keeps the chosen activity label intact", async () => {
    const { web, pending, react } = phone();
    const opens: string[] = [];
    web.HOST.onCheckIn((key: string) => opens.push(key));
    await web.phoneReminder(wave);
    const check = [...pending.values()].find(n => n.extra.follow)!;
    const alert = [...pending.values()].find(n => !n.extra.follow)!;
    expect(check.title).toBe("My letter");
    expect(check.body).toMatch(/7:21/);
    react("dismiss", check);
    react("tap", alert);
    expect(opens).toEqual([]);
    react("tap", check);
    expect(opens).toEqual([wave.id]);
  });
  it("keeps a single question after two reminders and a refresh after the first question was due", async () => {
    const { web, pending, clock, refresh } = phone();
    const second = at + 4 * 60 * minute;
    await web.phoneReminder(wave);
    await web.phoneReminder({ ...wave, id: "write:" + second, start: second, at: second, end: second + 10 * minute });
    const follow = () => [...pending.values()].filter(n => n.extra.follow);
    expect(follow()).toHaveLength(1);
    clock.now = at + 60 * minute;
    for (const n of pending.values()) if (n.extra.at < clock.now) pending.delete(n.id);
    await refresh();
    expect(follow()).toHaveLength(0);
    expect(pending.size).toBe(1);
  });
  it("clears the phone queue and extra reminders when the user starts over", async () => {
    const { web, pending, created, local, state, refresh, S } = phone();
    await web.phoneReminder(wave);
    expect(pending.size).toBe(2);
    await web.addToCalendar([wave], 45, 10);
    expect(created).toHaveLength(1);
    const prompts = state.prompts;
    S.onboarded = false;
    local.delete("astrowaves-web");
    expect(await web.HOST.clearReminders()).toBe(true);
    expect(pending.size).toBe(0);
    expect(JSON.stringify([...local.values()])).not.toContain("My letter");
    expect(state.prompts).toBe(prompts);
    expect(state.deliveredCleared).toBe(1);
    S.onboarded = true;
    S.saved = [];
    await refresh();
    expect(pending.size).toBe(0);
    expect(created).toHaveLength(1);
  });
  it("does not claim to have cleared an uncooperative phone queue", async () => {
    const { web, pending, state, local } = phone();
    await web.phoneReminder(wave);
    state.stuck = true;
    local.delete("astrowaves-web");
    expect(await web.HOST.clearReminders()).toBe(false);
    expect(JSON.stringify([...local.values()])).not.toContain("My letter");
    expect(pending.size).toBeGreaterThan(0);
    state.stuck = false;
    expect(await web.HOST.clearReminders()).toBe(true);
    expect(pending.size).toBe(0);
  });
  it("does not claim success after a late request, a rejected schedule or a missing pending ID", async () => {
    const { web, S, clock, state, local, messages, sheets } = phone();
    clock.now = at - minute;
    await web.phoneReminder(wave);
    expect(sheets[0]).toContain("has passed");
    expect(state.prompts).toBe(0);
    clock.now = at - 20 * minute;
    state.unavailable = true;
    await web.phoneReminder(wave);
    state.unavailable = false;
    state.accepted = false;
    await web.phoneReminder(wave);
    expect(messages).toEqual([]);
    expect(S.saved).toEqual([]);
    expect(local.has("aw-native-extra")).toBe(false);
    expect(sheets.slice(1).filter(s => s.includes("couldn’t confirm"))).toHaveLength(2);
  });
  it("can schedule a one-off search at its displayed start without adding a goal or requesting a check-in", async () => {
    const { web, S, save, pending, refresh, seen } = phone();
    S.goals = []; save();
    await web.phoneReminder({ ...wave, id: "find:write:" + at, oneOff: true, start: at, at: at + 5 * minute });
    await refresh();
    expect(seen).toEqual([]);
    expect(S.saved).toEqual([]);
    expect(pending.size).toBe(1);
    expect(+[...pending.values()][0]!.schedule.at).toBe(at - 10 * minute);
  });
  it("allows calendar permission to be repaired and never schedules a second local alert for an event", async () => {
    const { web, S, state, created, messages, seen, sheets, refresh } = phone();
    state.calendar = "denied";
    await web.addToCalendar([wave], 45, 0);
    expect(sheets[0]).toMatch(/access is off.*Open Settings/);
    expect(created).toEqual([]);
    expect(messages).toEqual([]);
    expect(seen).toEqual([]);
    state.calendar = "granted"; await refresh();
    await Promise.all([web.addToCalendar([wave], 45, 0), web.addToCalendar([wave], 45, 0)]);
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ startDate: at, endDate: at + 45 * minute, alerts: [-10], commit: true });
    expect(seen).toEqual([wave.id]);
    expect(state.prompts).toBe(0);
    expect(S.saved).toEqual([]);
    expect(messages).toEqual(["Added to your calendar"]);
  });
  it("lists only unconfirmed events after a partially accepted week", async () => {
    const { web, state, seen, messages, sheets } = phone();
    state.calendars = ["added", null, "error"];
    const another = { ...wave, id: "write:2", goal: { ...wave.goal, mine: { ...wave.goal.mine, label: "<new>" } } };
    await web.addToCalendar([wave, another, { ...another, id: "write:3" }], null, null);
    expect(seen).toEqual([wave.id]);
    expect(messages).toEqual([]);
    expect(sheets[0]).toContain("1 of 3 added");
    expect(sheets[0]).not.toMatch(/My letter|<new>/);
    expect(sheets[0]).toContain("&lt;new>");
  });
});
