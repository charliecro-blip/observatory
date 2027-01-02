import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { intakeRange, mergeBusyTimes } from "../artifacts/api-server/src/lib/wavesAvailability";
import router, { fetchGcalBusy } from "../artifacts/api-server/src/routes/googleCal";

// Run the actual Express handler, range logic and Google availability reader
// without a database, network, or real account. No OAuth grants are created.
const doubles = vi.hoisted(() => ({ session: vi.fn(), select: vi.fn(), fetch: vi.fn() }));
vi.mock("@workspace/db", () => ({ db: { select: doubles.select } }));
vi.mock("../artifacts/api-server/src/lib/accountAuth", () => ({
  verifySession: doubles.session, hashSessionToken: vi.fn(),
}));

const now = new Date("2027-03-14T04:00:00Z");
const tz = "America/Chicago";
const span = intakeRange(now, tz);
const minute = 60_000;
const at = (n: number) => span.from + n * minute;
const googleRow = (start: number, end: number, extra = {}) => ({
  id: "example-"+start, summary: "Private title", location: "Home", ...extra,
  start: {dateTime: new Date(at(start)).toISOString()},
  end: {dateTime: new Date(at(end)).toISOString()},
});
const tokenRow = { accessToken: "fixture", refreshToken: "fixture",
  expiresAt: new Date(+now + 3600000), calendarMode: "primary" };

function projections(linked = true) {
  doubles.select.mockImplementation((fields?: Record<string,unknown>) => {
    if (fields) expect(Object.keys(fields)).toEqual(["start","end"]);
    return {from: () => ({where: () => fields ?
      [{start: new Date(at(30)), end: new Date(at(45))}] :
      {limit: () => linked ? [tokenRow] : []}})};
  });
}

async function check(zone: unknown = tz, token = "signed-in", allDay?: unknown) {
  const route = router.stack.find((s:any) => s.route?.path === "/integrations/google-cal/waves-availability");
  const request = { get: (name: string) => name === "x-tester-id" ? "owner" : token,
    query: { tz:zone, from:0, until:1, testerId:"other", allDay } };
  const result = { status: 200, body: null as any };
  const response = { setHeader:vi.fn(), status(n: number) { result.status=n; return this; },
    json(data: unknown) { result.body=data; } };
  await route.route.stack[0].handle(request, response);
  expect(response.setHeader).toHaveBeenCalledWith("Cache-Control","private, no-store");
  return result;
}

describe("A private week of busy times for the Astrowaves web intake", () => {
  beforeEach(() => {
    vi.useFakeTimers({toFake:["Date"]});
    vi.setSystemTime(now);
    doubles.session.mockResolvedValue({state:"valid"});
    vi.stubGlobal("fetch", doubles.fetch);
    projections();
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.resetAllMocks(); });

  it("requires a verified session, even for unclaimed users, and validates the time zone before reading", async () => {
    expect((await check(tz,"")).status).toBe(401);
    doubles.session.mockResolvedValueOnce({state:"unclaimed"});
    expect((await check()).status).toBe(401);
    expect((await check("Bad/Zone")).status).toBe(400);
    expect((await check(["UTC"])).status).toBe(400);
    expect((await check(tz,"signed-in",["skip"])).status).toBe(400);
    expect(doubles.select).not.toHaveBeenCalled();
    expect(doubles.fetch).not.toHaveBeenCalled();
  });

  it("keeps timed appointments and Compass plans under a week of date-only events, even across DST", async () => {
    const payload={timeZone:tz,items:[
      {id:"away",summary:"Private",start:{date:"2027-03-10"},end:{date:"2027-03-15"}},
      {id:"second",start:{date:"2027-03-14"},end:{date:"2027-03-21"}},
      googleRow(100,135),googleRow(160,170,{transparency:"transparent"}),
    ]};
    doubles.fetch.mockImplementation(async()=>Response.json(payload));
    expect(await check()).toEqual({status:200,body:{...span,connected:true,
      allDay:{days:7,ignored:false},busy:[{start:span.from,end:span.until}]}});
    expect(await check(tz,"signed-in","skip")).toEqual({status:200,body:{...span,connected:true,
      allDay:{days:7,ignored:true},busy:[{start:at(30),end:at(45)},{start:at(100),end:at(135)}]}});
    // The preview can never change the account or the normal timing engine.
    const compass=await fetchGcalBusy("owner",new Date(span.from).toISOString(),new Date(span.until).toISOString());
    expect(compass.busy).toHaveLength(3);
    expect((await check()).body.busy).toEqual([{start:span.from,end:span.until}]);
  });

  it("counts whole local dates only and keeps timed multi-day meetings intact", async () => {
    doubles.fetch.mockImplementation(async()=>Response.json({timeZone:"Asia/Kolkata",items:[
      {id:"elsewhere",start:{date:"2027-03-14"},end:{date:"2027-03-16"}},
      {id:"free",start:{date:"2027-03-13"},end:{date:"2027-03-20"},transparency:"transparent"},
      googleRow(100,2800),
    ]}));
    expect((await check(tz,"signed-in","skip")).body).toEqual({...span,connected:true,
      allDay:{days:1,ignored:true},busy:[{start:at(30),end:at(45)},{start:at(100),end:at(2800)}]});
  });

  it("merges overlapping appointments and Compass plans, clips at local midnight and drops every event detail", async () => {
    doubles.fetch.mockResolvedValueOnce(Response.json({timeZone:tz, items:[
      googleRow(-20,15), googleRow(12,32), googleRow(45,55),
      googleRow(60,100,{transparency:"transparent"}),
      googleRow(120,180,{attendees:[{self:true,responseStatus:"declined"}]}),
      googleRow(190,220,{status:"cancelled"}), googleRow(230,280),
    ]}));
    const result = await check();
    expect(doubles.session).toHaveBeenCalledWith("owner","signed-in");
    expect(doubles.fetch).toHaveBeenCalledTimes(1);
    const url = new URL(doubles.fetch.mock.calls[0]![0]);
    expect(url.searchParams.get("timeMin")).toBe("2027-03-13T06:00:00.000Z");
    expect(url.searchParams.get("timeMax")).toBe("2027-03-20T05:00:00.000Z");
    expect(url.searchParams.get("fields")).not.toMatch(/summary|location|organizer|htmlLink/);
    expect(result).toEqual({status:200, body:{...span,connected:true,busy:[
      {start:at(0),end:at(55)}, {start:at(230),end:at(280)},
    ]}});
  });

  it("distinguishes Compass-only results from an incomplete calendar", async () => {
    projections(false);
    expect(await check()).toEqual({status:200,body:{...span,connected:false,busy:[{start:at(30),end:at(45)}]}});
    expect(doubles.fetch).not.toHaveBeenCalled();
    projections();
    doubles.fetch.mockResolvedValueOnce(Response.json({error:"outage"},{status:503}));
    expect(await check()).toEqual({status:503,body:{error:"calendar_unavailable"}});
  });

  it("rejects malformed intervals and truncates both boundaries, including a fully booked week", () => {
    const all = {start:span.from-1,end:span.until+1};
    expect(mergeBusyTimes(span,[all])).toEqual([{start:span.from,end:span.until}]);
    expect(mergeBusyTimes(span,[{start:span.until,end:span.until+100}])).toEqual([]);
    expect(()=>mergeBusyTimes(span,[{start:NaN,end:span.until}])).toThrow();
  });
});
