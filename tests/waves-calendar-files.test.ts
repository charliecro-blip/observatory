import { describe, it, expect, vi, afterEach } from "vitest";
import { readCalendar } from "../artifacts/tides/astrowaves/web/intake-ical";
import { calendarAddress, readFeed } from "../artifacts/api-server/src/routes/wavesFeed";
import { localDayStarts } from "../artifacts/api-server/src/lib/localday";

const zone="America/Chicago";
const bounds=localDayStarts("2027-03-13",8,zone);
const from=bounds[0]!,until=bounds[7]!;
const now=from+60000;
const minute=60000;
const dur=(iso:string,n=60)=>({start:Date.parse(iso),end:Date.parse(iso)+n*minute});
const event=(id:string,fields:string)=>"BEGIN:VEVENT\nUID:"+id+"\n"+fields+"\nEND:VEVENT";
const calendar=(...text:string[])=>["BEGIN:VCALENDAR","VERSION:2.0","PRODID:Fixture",...text,"END:VCALENDAR"].join("\r\n");
const run=(...parts:string[])=>readCalendar(calendar(...parts),zone,bounds,now);

describe("Apple Calendar and Outlook availability",()=>{
  it("reads only the next seven local dates, including a short Sunday and an event under all-day holds",()=>{
    const file=run(
      event("all","DTSTART;VALUE=DATE:20270312\nDTEND;VALUE=DATE:20270321"),
      event("before","DTSTART:20270313T050000Z\nDTEND:20270313T060500Z"),
      event("later","DTSTART:20270320T050000Z\nDTEND:20270320T051500Z"),
      event("week","DTSTART;TZID=America/Chicago:20270313T090000\nDTEND;TZID=America/Chicago:20270313T100000\nRRULE:FREQ=DAILY;COUNT=2\nSUMMARY:Pri\n vate"),
      event("west","DTSTART;TZID=America/Los_Angeles:20270314T073000\nDTEND;TZID=America/Los_Angeles:20270314T083000"),
      event("free","DTSTART:20270316T120000Z\nDTEND:20270316T130000Z\nTRANSP:TRANSPARENT"),
      event("microsoft","DTSTART:20270317T120000Z\nDTEND:20270317T130000Z\nX-MICROSOFT-CDO-BUSYSTATUS:FREE"),
      event("cancelled","DTSTART:20270319T120000Z\nDTEND:20270319T130000Z\nSTATUS:CANCELLED"),
    );
    expect(until-from).toBe(167*3600000);
    expect(file).toEqual({outcome:"checked",from,until,checkedAt:now,days:7,including:[{start:from,end:until}],
      timed:[{start:from,end:from+5*minute},dur("2027-03-13T15:00Z"),dur("2027-03-14T14:00Z",90)]});
    expect(JSON.stringify(file)).not.toMatch(/Private|week|free|cancelled|SUMMARY/);
  });
  it("distinguishes all-day Outlook holds from a 24-hour shift starting at midnight",()=>{
    const r=run(
      event("holiday","DTSTART:20270315T000000\nDTEND:20270316T000000\nX-MICROSOFT-CDO-ALLDAYEVENT:TRUE\nRRULE:FREQ=DAILY;COUNT=2"),
      event("meeting","DTSTART:20270315T113000\nDURATION:PT30M"),
      event("shift","DTSTART:20270317T000000\nDTEND:20270318T000000\nX-MICROSOFT-CDO-ALLDAYEVENT:FALSE"));
    expect(r.days).toBe(2);
    expect(r.timed).toEqual([dur("2027-03-15T16:30Z",30),dur("2027-03-17T05:00Z",1440)]);
    expect(r.including).toEqual([dur("2027-03-15T05:00Z",3*1440)]);
  });
  it("removes excluded, moved and canceled occurrences while preserving unrelated UIDs",()=>{
    const result=run(
      event("changes","DTSTART:20270312T070000Z\nDURATION:PT1H\nRRULE:FREQ=DAILY;COUNT=6\nEXDATE:20270314T070000Z"),
      event("changes","RECURRENCE-ID:20270313T070000Z\nDTSTART:20270313T110000Z\nDTEND:20270313T120000Z"),
      event("changes","RECURRENCE-ID:20270315T070000Z\nSTATUS:CANCELLED"),
      event("different","DTSTART:20270313T070000Z\nDURATION:PT1H"),
      event("other","RECURRENCE-ID:20270322T130000Z\nDTSTART:20270318T170000Z\nDTEND:20270318T180000Z")
    );
    expect(result.timed).toEqual(["13T07","13T11","16T07","17T07","18T17"].map(h=>dur("2027-03-"+h+":00Z")));
    expect(result.including).toEqual(result.timed);
  });
  it("honors an embedded Outlook time zone, floating events and free/busy records",()=>{
    const windows=["BEGIN:VTIMEZONE","TZID:India Standard Time","BEGIN:STANDARD","DTSTART:19700101T000000",
      "TZOFFSETFROM:+0530","TZOFFSETTO:+0530","END:STANDARD","END:VTIMEZONE"].join("\n");
    const fb=["BEGIN:VFREEBUSY","FREEBUSY:20270316T120000Z/PT30M","FREEBUSY;FBTYPE=FREE:20270317T120000Z/PT2H","END:VFREEBUSY"].join("\n");
    const r=run(windows,fb,
      event("ind","DTSTART;TZID=India Standard Time:20270315T123000\nDTEND;TZID=India Standard Time:20270315T133000"),
      event("floating","DTSTART:20270315T090000\nDTEND:20270315T100000"));
    expect(r.timed).toEqual([dur("2027-03-15T07:00Z"),dur("2027-03-15T14:00Z"),dur("2027-03-16T12:00Z",30)]);
  });
  it("never treats truncated, inconsistent or unreadable files as free time",()=>{
    expect(()=>readCalendar("BEGIN:VCALENDAR\nVERSION:2.0",zone,bounds,now)).toThrow();
    expect(()=>run(event("tz","DTSTART;TZID=Unknown/Zone:20270314T100000\nDURATION:PT1H"))).toThrow();
    expect(()=>run(event("incomplete","SUMMARY:Unknown"))).toThrow();
    expect(()=>run(event("invalid","DTSTART:20270316T110000Z\nDTEND:20270316T100000Z"))).toThrow();
  });
});

describe("Provider links stay scoped to the chosen calendar",()=>{
  const apple="webcal://p17-caldav.icloud.com/published/2/abcdefghijklmn12_3-4";
  const ms="https://outlook.office365.com/owa/calendar/examples%40example.com/EXAMPLE123/calendar.ics";
  afterEach(()=>vi.unstubAllGlobals());
  it("accepts provider calendar subscriptions and always reads over HTTPS",()=>{
    expect(calendarAddress("apple",apple)?.protocol).toBe("https:");
    expect(calendarAddress("outlook",ms)?.href).toBe(ms);
    expect(calendarAddress("outlook",ms.replace("office365","live"))?.protocol).toBe("https:");
    expect(calendarAddress("apple",ms)).toBeNull();
    expect(calendarAddress("outlook",apple)).toBeNull();
    expect(calendarAddress("outlook","https://outlook.office.com/calendar/")).toBeNull();
    expect(calendarAddress("apple","https://calendar.example/example.ics")).toBeNull();
    expect(calendarAddress("outlook",ms+"?view=full")).toBeNull();
    expect(calendarAddress("outlook",ms.replace("https:","http:"))).toBeNull();
  });
  it("reads only a bounded calendar without following redirects or forwarding account information",async()=>{
    const mock=vi.fn();
    vi.stubGlobal("fetch",mock);
    const content=calendar(event("x","DTSTART:20270316T100000Z\nDTEND:20270316T130000Z"));
    const address=calendarAddress("apple",apple)!;
    mock.mockResolvedValueOnce(new Response(content));
    const signal=new AbortController().signal;
    expect((await readFeed(address,signal)).toString()).toBe(content);
    expect(mock).toHaveBeenCalledWith(address,{credentials:"omit",cache:"no-store",signal,redirect:"error",
      headers:{Accept:"text/calendar, application/octet-stream;q=0.8"}});
    for(const reply of [new Response("<html>Sign in</html>"),new Response("calendar",{status:503}),
      new Response(content,{headers:{"Content-Length":"99999999"}}),new Response(content+"x".repeat(5*1024*1024))]){
      mock.mockResolvedValueOnce(reply);
      await expect(readFeed(address,signal)).rejects.toThrow();
    }
  });
});
