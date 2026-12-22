import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../artifacts/tides/astrowaves");
const host = readFileSync(join(root, "native/host.js"), "utf8");
const app = readFileSync(join(root, "web/app.html"), "utf8");
const start = Date.parse("2026-12-28T14:30Z");
const work = { id: "W", title: "Work", source: { title: "Office" } };
const home = { id: "H", title: "Family", source: { title: "Personal" } };
const holidays = { id: "D", title: "Holidays", source: { title: "Other" } };
function event(calendarId: string, title: string, availability = 0) {
  return { calendarId, title, startDate: start, endDate: start + 60 * 60000, availability, isAllDay: false };
}
const tick = () => new Promise(resolve => setImmediate(resolve));
function setup(ids?: string[]) {
  const store = new Map<string, string>();
  store.set("aw-native-busy", JSON.stringify([{ title: "Old data" }]));
  store.set("aw-native-cal", JSON.stringify({ sources: ["Old account"] }));
  const read = (key: string) => JSON.parse(store.get(key) || "null");
  const state = {
    calendars: [work, home, holidays], access: true, eventReads: 0, attempts: 0,
    events: [event("W", "Talk"), event("H", "Dinner"), event("D", "Holiday")],
    failed: false, hold: null as Promise<void> | null,
    permissions: 0, busy: [] as { title: string; free?: boolean }[],
  };
  const S = { onboarded: true, loc: { tz: "America/Chicago" }, goals: [], calAsked: true,
    calSkip: false, calPicked: !!ids, calIds: ids };
  let open = () => {};
  const plugins: Record<string, object> = {
    App: { addListener(_event: string, fn: (event: object) => void) { open = () => fn({ isActive: true }); } },
    LocalNotifications: { async checkPermissions() { return { display: "denied" }; } },
    CapacitorCalendar: {
      async requestFullCalendarAccess() { state.permissions++; return { result: state.access ? "granted" : "denied" }; },
      async listCalendars() { state.attempts++; return { result: state.calendars }; },
      async listEventsInRange() {
        state.eventReads++;
        const result = state.events;
        await state.hold;
        if (state.failed) throw Error("read interrupted");
        return { result };
      },
    },
  };
  const AW = {
    setCalendar(c: object, b: typeof state.busy) { web.CAL = c; state.busy = b; },
  };
  let dialog = "";
  const web = vm.createContext({
    window: { Capacitor: { registerPlugin: (key: string) => plugins[key] }, AW, addEventListener() {} },
    localStorage: { removeItem: (key: string) => store.delete(key), getItem: (key: string) => store.get(key), setItem: (key: string, value: string) => store.set(key, value) },
    S, CAL: null, BUSY: [], esc: (v: string) => v.replaceAll("<", "&lt;"), sheet: (h: string) => { dialog = h; },
    setTimeout: (fn: () => void) => queueMicrotask(fn)
  });
  vm.runInContext(host + "\nvar HOST = window.AW_HOST;\n" +
    app.slice(app.indexOf("function calLine()"), app.indexOf("var NEWS =")), web);
  async function refresh() {
    store.set("astrowaves-web", JSON.stringify(S));
    open();
    await tick();
    web.BUSY = state.busy;
  }
  return { state, web, S, refresh, read, dialog() { web.calPickSheet(); return dialog; } };
}

describe("Calendar choices on the phone", () => {
  it("honors an empty selection across a reopen and never requests an event range", async () => {
    const { refresh, state, web, dialog } = setup([]);
    await refresh();
    await refresh();
    expect(state.eventReads).toBe(0);
    expect(state.busy).toEqual([]);
    expect(web.calLine()).toContain("No calendars");
    expect(web.calendarPanel()).toContain("Choose calendars");
    expect(web.calendarPaused()).toBe(false);
    expect(dialog()).not.toContain(" checked");
  });
  it("uses exactly the calendars checked by default, with no events from holidays", async () => {
    const { refresh, state, dialog } = setup();
    await refresh();
    expect(state.busy.map(b => b.title)).toEqual(["Talk", "Dinner"]);
    expect(dialog().match(/ checked/g)).toHaveLength(2);
  });
  it("names only the sources in use, leaves free events open and respects busy days", async () => {
    const { refresh, state, web, read } = setup(["H"]);
    state.events.push({ ...event("H", "Out of office"), isAllDay: true }, event("H", "Lunch", 1));
    await refresh();
    expect(web.calLine()).toContain("Personal");
    expect(web.calLine()).not.toMatch(/Office|Other/);
    expect(state.busy.map(b => b.title)).toEqual(["Dinner", "Out of office", "Lunch"]);
    expect(state.busy[2]?.free).toBe(true);
    expect(state.busy[1]?.free).not.toBe(true);
    expect(read("aw-native-busy")).toBeNull();
    expect(read("aw-native-cal")).toBeNull();
  });
  it("does not restore an old source when an earlier read finishes late", async () => {
    const { S, state, refresh, read } = setup(["H"]);
    let resolve!: () => void;
    state.hold = new Promise<void>(done => { resolve = done; });
    await refresh();
    state.hold = null;
    S.calIds = ["W"];
    await refresh();
    resolve();
    await tick();
    expect(state.busy.map(e => e.title)).toEqual(["Talk"]);
    expect(read("aw-native-busy")).toBeNull();
  });
  it("distinguishes a failed read from no appointments and recovers with the original choice", async () => {
    const { state, refresh, web, read } = setup(["W"]);
    await refresh();
    state.failed = true;
    await refresh();
    expect(web.CAL.state).toBe("error");
    expect(web.calendarPaused()).toBe(true);
    expect(web.calendarPanel()).toMatch(/Try again.*Continue without a calendar/);
    expect(state.busy).toEqual([]);
    expect(read("aw-native-busy")).toBeNull();
    state.failed = false;
    await refresh();
    expect(web.CAL.state).toBe("on");
    expect(state.busy.map(e => e.title)).toEqual(["Talk"]);
  });
  it("never replaces a calendar that disappeared with another source", async () => {
    const { state, refresh, web } = setup(["W"]);
    state.calendars = [home];
    await refresh();
    expect(state.eventReads).toBe(0);
    expect(web.CAL.state).toBe("missing");
    expect(web.calendarPanel()).toMatch(/Choose calendars.*Try again/);
    expect(web.calLine()).toMatch(/no longer|unavailable|find/);
  });
  it("does not interpret a calendar or source name as markup", async () => {
    const { state, refresh, web, dialog } = setup(["W"]);
    state.calendars = [{ ...work, title: "<work>", source: { title: "<account>" } }];
    await refresh();
    expect(dialog()).not.toMatch(/<account>|<work>/);
    expect(web.calendarPanel()).toContain("&lt;account>");
  });
  it("leaves the calendar alone after a refusal and clears old appointments when access changes", async () => {
    const { S, state, refresh, web, read } = setup(["H"]);
    S.calSkip = true;
    await refresh();
    expect(state.permissions).toBe(0);
    expect(state.eventReads).toBe(0);
    S.calSkip = false;
    await refresh();
    state.access = false;
    await refresh();
    expect(web.CAL.state).toBe("off");
    expect(web.calendarPanel()).toContain("Open Settings");
    expect(state.busy).toEqual([]);
    expect(read("aw-native-busy")).toBeNull();
  });
});
