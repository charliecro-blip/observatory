import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";

// Real Compass sessions, preferences and token refresh against the scratch
// store. Provider requests are entirely local doubles, including denial.
const dbUrl = process.env.TEST_DATABASE_URL;
const owner = "obs_cal_test_" + randomUUID();
const prefix = "/api/integrations/google-cal";
const callback = prefix + "/callback";
const origin = "http://127.0.0.1:3000";
const realFetch = globalThis.fetch;
let pool: typeof import("@workspace/db").pool;
let server: import("node:http").Server;
let fetchBusy: typeof import("../artifacts/api-server/src/routes/googleCal").fetchGcalBusy;
let base: string;
let session = "";
let exchanges = 0;
let response: "ok" | "no-refresh" | "outage" | "other-calendar-down" | "revoked" | "floating-date" | "all-day" = "ok";

function call(path: string, method = "GET", body?: object, token = session) {
  return realFetch(base + prefix + path, {
    method, headers: { "x-tester-id": owner, "x-session-token": token, "Content-Type": "application/json" },
    body: body && JSON.stringify(body), redirect: "manual",
  });
}
async function start() {
  const r = await call("/auth", "POST");
  expect(r.status).toBe(200);
  const cookie = r.headers.get("set-cookie")!;
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("SameSite=Lax");
  const url = new URL((await r.json()).url);
  expect(url.origin).toBe("https://accounts.google.com");
  expect(url.searchParams.get("redirect_uri")).toBe(origin + callback);
  expect(url.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/calendar.readonly");
  expect(url.toString()).not.toContain(owner);
  return { state: url.searchParams.get("state")!, cookie: cookie.split(";")[0] };
}
async function finish(link: Awaited<ReturnType<typeof start>>, result = "code=example") {
  const r = await realFetch(base + callback + "?" + result + "&state=" + link.state,
    { redirect: "manual", headers: { cookie: link.cookie } });
  expect(r.status).toBe(303);
  expect(r.headers.get("cache-control")).toContain("no-store");
  return r.headers.get("location");
}

describe.skipIf(!dbUrl)("Google Calendar on a signed-in day", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", dbUrl!);
    vi.stubEnv("GOOGLE_CLIENT_ID", "fixture");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", randomUUID());
    vi.stubEnv("GOOGLE_CAL_REDIRECT_URI", origin + callback);
    pool = (await import("@workspace/db")).pool;
    const express = (await import("../artifacts/api-server/node_modules/express/index.js" as any)).default;
    const app = express();
    app.use(express.json());
    app.use("/api", (await import("../artifacts/api-server/src/middlewares/session.js")).requireValidSession);
    app.use("/api", (await import("../artifacts/api-server/src/routes/account.js")).default);
    const routes = await import("../artifacts/api-server/src/routes/googleCal.js");
    fetchBusy = routes.fetchGcalBusy;
    app.use("/api", routes.default);
    server = app.listen(0, "127.0.0.1");
    if (!server.listening) await new Promise<void>(resolve => server.once("listening", resolve));
    base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    const profile = await realFetch(base + "/api/account/sync", {
      method: "POST", headers: { "x-tester-id": owner, "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "Calendar test" }),
    });
    session = (await profile.json()).sessionToken;
    expect(session).toBeTruthy();
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      const u = new URL(url);
      if (u.origin === "https://oauth2.googleapis.com") {
        exchanges++;
        if (response === "outage") return Response.json({ error: "server_error" }, { status: 500 });
        if (response === "revoked") return Response.json({ error: "invalid_grant" }, { status: 400 });
        return Response.json({ access_token: "access", refresh_token: response === "no-refresh" ? undefined : "refresh" });
      }
      expect(init.headers).toHaveProperty("Authorization", "Bearer access");
      expect(u.origin).toBe("https://www.googleapis.com");
      if (u.pathname.endsWith("/calendars/primary")) return Response.json({ id: "test@example.com" });
      if (response === "other-calendar-down" && u.pathname.endsWith("/club/events")) return new Response(null, { status: 503 });
      if (u.pathname.endsWith("/calendarList")) return Response.json({ items: [{ id: "club", selected: true, summary: "Club", timeZone: "UTC" }] });
      const primary = u.pathname.endsWith("/primary/events");
      if (response === "all-day" && primary) {
        const min = Date.parse(u.searchParams.get("timeMin")!);
        const max = Date.parse(u.searchParams.get("timeMax")!);
        return Response.json({timeZone:"America/Chicago",items:[
          {id:"all",summary:"Private trip",start:{date:new Date(min).toISOString().slice(0,10)},
            end:{date:new Date(max).toISOString().slice(0,10)}},
          {id:"meeting",summary:"Private meeting",start:{dateTime:new Date(min+600000).toISOString()},
            end:{dateTime:new Date(min+900000).toISOString()}},
        ]});
      }
      if (response === "floating-date" && !primary) {
        const point = { date: "2026-12-22" };
        const included = Date.parse(u.searchParams.get("timeMin")!) < Date.parse(point.date) &&
          Date.parse(u.searchParams.get("timeMax")!) > Date.parse(point.date);
        return Response.json({ timeZone: "UTC", items: included ? [{ id: "day", summary: "Anniversary", start: point, end: point }] : [] });
      }
      return Response.json({
        timeZone: "America/Chicago", items: [{ id: "123", summary: primary ? "Lunch" : "Class",
          start: { dateTime: primary ? "2026-12-21T18:00:00Z" : "2026-12-21T19:00:00Z" },
          end: { dateTime: primary ? "2026-12-21T18:30:00Z" : "2026-12-21T19:30:00Z" } }],
      });
    });
  });
  beforeEach(async () => {
    response = "ok"; exchanges = 0;
    await pool.query("DELETE FROM google_cal_tokens WHERE tester_id = $1", [owner]);
  });
  afterAll(async () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    server?.close();
    if (pool) {
      await pool.query("DELETE FROM google_cal_tokens WHERE tester_id = $1", [owner]);
      await pool.query("DELETE FROM account_sessions WHERE tester_id = $1", [owner]);
      await pool.query("DELETE FROM tester_profiles WHERE tester_id = $1", [owner]);
    }
  });

  function startOneTime(mode="primary",from=origin) {
    return realFetch(base+prefix+"/waves-connect",{
      method:"POST",headers:{"Content-Type":"application/json",Origin:from},
      body:JSON.stringify({tz:"America/Chicago",mode}),redirect:"manual"
    });
  }
  async function googleWindow(mode="primary"){
    const result=await startOneTime(mode);
    expect(result.status).toBe(200);
    const {url:address,channel}=await result.json();
    const url=new URL(address);
    const state=url.searchParams.get("state")!;
    expect(state).toMatch(/^waves\./);
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("redirect_uri")).toBe(origin+callback);
    expect(url.searchParams.get("prompt")).toBe("select_account");
    expect(url.searchParams.get("access_type")).toBe("online");
    expect(url.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/calendar.readonly");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBeTruthy();
    expect(channel).toMatch(/^[a-zA-Z0-9_-]{43}$/);
    expect(address).not.toContain(channel);
    const set=result.headers.get("set-cookie")!;
    expect(set).toContain("HttpOnly");
    expect(set).toContain("SameSite=Lax");
    expect(set).not.toContain("compass_calendar_link");
    const cookie=set.split(";")[0]!;
    return {state,cookie,channel};
  }
  const returnToWaves=({state,cookie}:{state:string;cookie:string},reply="code=test-code")=>
    realFetch(base+callback+"?state="+encodeURIComponent(state)+"&"+reply,{headers:{cookie},redirect:"manual"});
  it("uses a one-time Google grant without account headers, and returns only both unions of busy times",async()=>{
    response="all-day";
    const guest=await googleWindow();
    const done=await returnToWaves(guest);
    expect(done.status).toBe(200);
    expect(done.headers.get("cache-control")).toContain("no-store");
    expect(done.headers.get("referrer-policy")).toBe("no-referrer");
    expect(done.headers.get("content-security-policy")).toContain("default-src 'none'");
    const page=await done.text();
    expect(page).toContain(guest.channel);
    expect(page).not.toMatch(/test-code|access_token|refresh_token|Private|test@example|obs_cal|Lunch|meeting/);
    const result=JSON.parse(page.match(/channel\.postMessage\((.+)\);/)![1]!);
    expect(result).toEqual({outcome:"checked",from:expect.any(Number),until:expect.any(Number),checkedAt:expect.any(Number),days:7,
      timed:[{start:result.from+600000,end:result.from+900000}],including:[{start:result.from,end:result.until}]});
    expect(exchanges).toBe(1);
    expect((await call("/status").then(r=>r.json())).connected).toBe(false);
  });
  it("keeps cancellation, stale windows and incomplete reads out of the saved account",async()=>{
    expect((await startOneTime("reference")).status).toBe(400);
    expect((await startOneTime("primary","https://other.example")).status).toBe(403);
    const a=await googleWindow(),b=await googleWindow("busy");
    expect((await returnToWaves({...a,cookie:b.cookie})).status).toBe(400);
    expect((await returnToWaves({...a,cookie:""})).status).toBe(400);
    expect(await returnToWaves(a,"error=access_denied").then(r=>r.text())).toContain('"outcome":"cancelled"');
    expect(exchanges).toBe(0);
    await finish(await start());
    const saved=async()=> (await pool.query("SELECT * FROM google_cal_tokens WHERE tester_id=$1",[owner])).rows;
    const original=await saved();
    expect(original).toHaveLength(1);
    response="other-calendar-down";
    expect(await returnToWaves(b).then(r=>r.text())).toContain('"outcome":"failed"');
    response="no-refresh";
    expect(await returnToWaves(await googleWindow()).then(r=>r.text())).toContain('"outcome":"checked"');
    expect(await saved()).toEqual(original);
  });

  it("limits the web setup to a signed-in owner's scheduled intervals", async () => {
    const path = "/waves-availability?tz=America%2FChicago";
    expect((await call(path, "GET", undefined, "")).status).toBe(401);
    expect((await call("/waves-availability?tz=unknown")).status).toBe(400);
    const begins = new Date(Date.now() + 3600000), end = new Date(+begins+1200000);
    const other = "obs_cal_test_" + randomUUID();
    try {
      await pool.query(`INSERT INTO planning_windows (tester_id, title, start_time, end_time, ad_hoc)
        VALUES ($1, 'Private plan', $3, $4, false),
               ($1, 'Past log', $3, $4::timestamptz + interval '1 hour', true),
               ($2, 'Unrelated', $3, $4::timestamptz + interval '2 hours', false)`, [owner,other,begins,end]);
      const r = await call(path);
      expect(r.status).toBe(200);
      expect(r.headers.get("cache-control")).toContain("no-store");
      expect(await r.json()).toEqual({from:expect.any(Number),until:expect.any(Number),
        checkedAt:expect.any(Number),connected:false,busy:[{start:+begins,end:+end}]});
      await finish(await start());
      const checked = await (await call(path)).json();
      expect(checked.connected).toBe(true);
      expect(checked.busy.some((b:any)=>b.start<=+begins && b.end>=+end)).toBe(true);
      expect(JSON.stringify(checked)).not.toMatch(/Private plan|Lunch|Class|test@example|obs_cal/);
      response = "outage";
      await pool.query("UPDATE google_cal_tokens SET expires_at=now() WHERE tester_id=$1", [owner]);
      expect((await call(path)).status).toBe(503);
    } finally {
      await pool.query("DELETE FROM planning_windows WHERE tester_id IN ($1,$2)", [owner,other]);
    }
  });

  it("checks timed commitments under all-day events for just this request", async () => {
    const path = "/waves-availability?tz=America%2FChicago";
    const filtered = path + "&allDay=skip";
    expect((await call(filtered, "GET", undefined, "")).status).toBe(401);
    await finish(await start());
    response="all-day";
    const a=await (await call(path)).json();
    expect(a.allDay).toEqual({days:7,ignored:false});
    expect(a.busy).toEqual([{start:a.from,end:a.until}]);
    const r=await call(filtered);
    expect(r.headers.get("cache-control")).toContain("no-store");
    const b=await r.json();
    expect(b.allDay).toEqual({days:7,ignored:true});
    expect(b.busy).toEqual([{start:b.from+600000,end:b.from+900000}]);
    expect(JSON.stringify(b)).not.toMatch(/Private|meeting|obs_cal/);
    const c=await (await call(path)).json();
    expect(c.busy).toEqual([{start:c.from,end:c.until}]);
  });

  it("requires an active Compass session, the initiating browser and consent", async () => {
    expect((await call("/auth?testerId=" + owner)).status).toBe(410);
    expect((await call("/auth", "POST", undefined, "")).status).toBe(401);
    const first = await start(), second = await start();
    expect(await finish({ ...first, cookie: "" })).toContain("expired");
    expect(await finish({ ...first, cookie: second.cookie })).toContain("expired");
    expect(await finish(second, "error=access_denied")).toContain("cancelled");
    expect(exchanges).toBe(0);
    expect(await (await call("/status")).json()).toEqual({ connected: false });
  });

  it("keeps consent tied to the session even when the device is removed during setup", async () => {
    const link = await start();
    const sessionRow = await pool.query("DELETE FROM account_sessions WHERE tester_id = $1 RETURNING token_hash", [owner]);
    try { expect(await finish(link)).toContain("expired"); expect(exchanges).toBe(0); }
    finally {
      await pool.query("INSERT INTO account_sessions (tester_id, token_hash) VALUES ($1, $2)", [owner, sessionRow.rows[0].token_hash]);
    }
  });

  it("keeps working access after an incomplete connection, applies each choice to planner and display, and disconnects", async () => {
    expect(await finish(await start())).toBe("/?calendarResult=updated#day-calendar");
    expect((await call("/preferences", "PATCH", { mode: "unknown" })).status).toBe(400);
    for (const mode of ["primary", "reference", "busy"]) {
      expect(await (await call("/preferences", "PATCH", { mode })).json()).toEqual({ mode });
      const result = await (await call("/events?start=2026-12-21T06:00:00Z&end=2026-12-22T06:00:00Z")).json();
      expect(result.calendarCount).toBe(mode === "primary" ? 1 : 2);
      expect(result.events.map((e: any) => e.busy)).toEqual(mode === "primary" ? [true] : [true, mode === "busy"]);
      const slots = await fetchBusy(owner, "2026-12-21T06:00:00Z", "2026-12-22T06:00:00Z");
      expect(slots.busy).toHaveLength(mode === "busy" ? 2 : 1);
    }
    response = "no-refresh";
    expect(await finish(await start())).toContain("failed");
    expect(await (await call("/status")).json()).toMatchObject({ connected: true, mode: "busy", needsReconnect: false });
    expect((await call("/disconnect", "DELETE")).status).toBe(200);
    expect(await (await call("/events")).json()).toEqual({ connected: false, events: [] });
  });

  it("returns a date-only entry once on its written day across a zone change", async () => {
    await finish(await start());
    await call("/preferences", "PATCH", { mode: "reference" });
    response = "floating-date";
    const events = (d: number) => "/events?start=2026-12-" + d + "T06:00:00Z&end=2026-12-" + (d+1) + "T06:00:00Z&viewerZone=";
    const chicago = encodeURIComponent("America/Chicago");
    expect((await call(events(21) + "invalid")).status).toBe(400);
    const monday = await (await call(events(21) + chicago)).json();
    const tuesday = await (await call(events(22) + chicago)).json();
    expect(monday.events.map((e: any) => e.title)).toEqual(["Lunch"]);
    expect(tuesday.events).toEqual([expect.objectContaining({ title: "Anniversary", allDay: true, reference: true, busy: false })]);
  });

  it("always returns the primary appointment when a secondary calendar fails and gates availability by the chosen mode", async () => {
    await finish(await start());
    response = "other-calendar-down";
    for (const mode of ["busy", "reference"]) {
      await call("/preferences", "PATCH", { mode });
      const result = await (await call("/events?start=2026-12-21T06:00:00Z&end=2026-12-22T06:00:00Z")).json();
      expect(result.otherCalendarsUnavailable).toBe("fetch_failed");
      expect(result.events.map((e: any) => e.title)).toEqual(["Lunch"]);
      expect(result.error).toBe(mode === "busy" ? "fetch_failed" : undefined);
      const slots = await fetchBusy(owner, "2026-12-21T06:00:00Z", "2026-12-22T06:00:00Z");
      expect(slots.ok).toBe(mode === "reference");
    }
  });

  it("distinguishes an outage from a revoked grant and a successful refresh", async () => {
    await finish(await start());
    await pool.query("UPDATE google_cal_tokens SET expires_at = now() WHERE tester_id = $1", [owner]);
    response = "outage";
    expect((await call("/status")).status).toBe(503);
    expect((await (await call("/events")).json()).error).toBe("fetch_failed");
    response = "revoked";
    expect((await (await call("/status")).json()).needsReconnect).toBe(true);
    expect((await (await call("/events")).json()).error).toBe("token_refresh_failed");
    response = "ok";
    expect((await (await call("/status")).json()).needsReconnect).toBe(false);
    const cached = exchanges;
    expect((await (await call("/status")).json()).needsReconnect).toBe(false);
    expect(exchanges).toBe(cached);
  });
});
