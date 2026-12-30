import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { readWaveSource, waveRequest } from "../artifacts/tides/src/lib/dayWaves";

// Run the shipped web code with a deterministic clock and a private fake
// profile. No network, credentials, production storage or real logs.
const dir = join(__dirname, "../artifacts/tides");
const read = (p: string) => readFileSync(join(dir,p),"utf8");
const page = read("static/waves/index.html");
const script = page.slice(page.indexOf("var P = window.StarswellPlan"), page.indexOf("var betaExample ="));
const core = vm.runInThisContext("(function () {\n" + read("static/waves/core.js") +
  "\nreturn {StarswellPlan,Sky,WaveChart,WaveSearch,Astronomy,RULES}; })()");
const P = core.StarswellPlan, Sky = core.Sky;
const units = vm.createContext({ P, Sky });
vm.runInContext(["almanac","record","compass-chart"].map(x => read("astrowaves/web/"+x+".js")).join("\n"),units);
const A = units.createAlmanac(P,Sky), T = units.recordTransfer(P,A);
const tz = "America/Chicago", instant = Date.parse("2027-02-26T12:06:00Z");
const loc = {lat:30.27,lon:-97.74,tz,city:"Austin"};
const birth = {date:"2001-01-01", time:"12:00", tz, city:"Austin", utc:"2001-01-01T18:00:00.000Z"};
const walk = {want:"walk", label:"Morning walk", times:4, per:"week", show:"best"};
const write = {want:"write", label:"Publish my essay", flavor:"publish", times:2, per:"week", show:"best"};
const catchAt = (t:string, goal=walk) => ({want:goal.want,label:goal.label,at:t,how:"caught",wave:goal.want+":"+Date.parse(t),planet:"Venus",word:"Enjoy"});
const d1 = catchAt("2027-02-21T12:35:00Z"), d2 = catchAt("2027-02-23T12:32:00Z");
const manual = {...d2,wave:null,how:"other",via:"manual"};
const yes = (d:object,answer = "yes",delta = 0) => ({...d,reflection:{answer,answeredAt:instant+delta,updatedAt:instant+delta}});
const legacy = () => ({v:1,onboarded:true,onboardedAt:123,goals:[{...walk},{...write}],done:[{...d1,anyway:"no"},d2],
  birth:{...birth},loc:{...loc},wake:6,sleep:23,look:"day",glyphs:true,saved:[],plus:true,words:{},stats:false});
const rows = (done: object[],g = walk) => A.recent(done,g,tz,instant);
const source = (done: object[], goals: object[] = [walk]) => JSON.stringify({exported:new Date(instant).toISOString(),goals,done});
function client(profile:object = legacy()) {
  const store = new Map([["astrowaves-web",JSON.stringify(profile)]]);
  const el = () => ({innerHTML:"",hidden:false,value:"",textContent:"",files:[],isConnected:true,focus(){},scrollIntoView(){},
    querySelectorAll: () => [], querySelector:() => null, setAttribute(){}});
  const fields: Record<string,any> = {app:el(),layer:el(),tabs:el()};
  const get = (s:string) => fields[s] ??= el();
  fields.layer.querySelector = (s:string) => s.includes("jr-clear") ? get("clear") : null;
  const events: Record<string,(e:any)=>void> = {};
  const fetch = vi.fn();
  const web = vm.createContext({...core,window:{...core,addEventListener:(k:string,f:any)=>{events[k]=f;}},
    URLSearchParams,location:{hostname:"compass.day",search:"",hash:""},navigator:{},console,
    document:{hidden:false,activeElement:{tagName:"BODY"},addEventListener(){},documentElement:el(),
      getElementById:(s:string) => s==="jr-time" && !fields.layer.innerHTML.includes('id="jr-time"') ? null : get(s),
      querySelector:()=>null},
    localStorage:{getItem:(s:string)=>store.get(s)??null,setItem:(k:string,v:string)=>store.set(k,v)},
    Date:class extends Date {
      constructor(d: any = instant) { super(d); }
      static now() { return instant; }
    },
    setTimeout(){},clearTimeout(){},setInterval(){},scrollTo(){},fetch
  });
  vm.runInContext(script,web);
  web.toast = vi.fn();
  const action = (a:string,v="",i=0) => web.Journal.handle(a,v,{getAttribute:()=>String(i)});
  const getState = () => JSON.parse(store.get("astrowaves-web")!);
  const reload = () => client(getState());
  return {web,store,events,fetch,fields,get,getState,action,reload};
}
describe("Using an existing Almanac", () => {
  it("keeps the shared components in the versioned build while the raw Scriptable template stays independent", () => {
    for (const name of ["almanac.js","record.js","compass-chart.js","journal.js","almanac.css","transits.js",
      "you-reading.js","you-prompts.js","device-crypto.js","sync-record.js","sync-protocol.js","device-sync.js","you.css"]) {
      expect(page.includes(read("astrowaves/web/"+name))).toBe(true);
    }
    expect(read("astrowaves/web/app.html")).not.toContain("function createAlmanac(");
    expect(page).not.toMatch(/feedback-almanac|journal-now|2027-02-19T12|Try sample entries/);
    expect(page.match(/content="Web ([0-9a-f]{8})"/)?.[1]).toBe(page.match(/core\.js\?v=([0-9a-f]{8})/)?.[1]);
  });
  it("shows a local personal reading, keeps the saved name intact and preserves all scores and entries",()=>{
    const data={...legacy(),goals:[{...write,label:"Write <a> & finish the book"},walk],done:[yes(d1)]};
    const c=client(data);
    const before=c.web.plan().goals.map((p:any)=>p.windows.map((w:any)=>w.score));
    const html=c.web.YouReading.overview();
    expect(html).toContain('id="yr-activity"');
    expect(html).toContain("Write &lt;a&gt; &amp; finish the book");
    expect(html).not.toContain("Write <a>");
    expect(html).toContain("How your chart affects timing");
    expect(html).toContain("Why this reading?");
    expect(html).toContain('data-act="you-now"');
    expect(html).toContain('data-act="wave"');
    expect(c.web.plan().goals.map((p:any)=>p.windows.map((w:any)=>w.score))).toEqual(before);
    expect(c.getState()).toEqual(data);
    expect(c.fetch).not.toHaveBeenCalled();
  });
  it("keeps the intake chart optional, uses an estimate and hides a paused chart in You",()=>{
    const c=client({...legacy(),goals:[walk],birth:{...birth,time:""},onboarded:false});
    c.web.OB.step=5;
    expect(c.web.onboarding()).toMatch(/Morning walk[\s\S]+Skip for now/);
    c.web.OB.step=3;
    const ob=c.web.onboarding();
    expect(ob).toContain("From your birth chart");
    expect(ob).toContain("estimates the signs and dates at noon");
    expect(ob).not.toContain("your Moon in");
    c.web.S.onboarded=true;
    c.web.S.chartPaused=true;
    const paused=c.web.YouReading.overview();
    expect(paused).toContain("Resume chart timing");
    expect(paused).not.toMatch(/Your birth chart|yr-orbit|yr-placements/);
    c.web.S.birth=null;
    expect(c.web.YouReading.overview()).toContain("Add a birth chart");
    expect(c.fetch).not.toHaveBeenCalled();
  });
  it("carries only the chosen saved goal and its local date to the finder, even across midnight",()=>{
    const c=client({...legacy(),goals:[walk],done:[]});
    c.web.S.loc.tz="Asia/Kolkata";
    c.web.YouReading.overview();
    const d=core.WaveSearch.iso(new Date("2027-03-02T20:00:00Z"),c.web.S.loc.tz);
    expect(d).toBe("2027-03-03");
    c.web.YouReading.handle("find",d);
    expect(c.web.FIND).toMatchObject({want:"walk",when:"day",day:d,oneOff:false});
    expect(c.web.findGoal()).toEqual(c.web.S.goals[0]);
    expect(c.web.searchError()).toBe("");
    expect(c.fetch).not.toHaveBeenCalled();
  });
  it("does not turn an old check-in, counterfactual, skip or manual entry into a preference", () => {
    const done = [{...d1,anyway:"yes"}, {...manual,forWaveAt:d2.at},manual,{...manual,via:"compass"},
      {...d2,how:"skip"},{...d2,wave:null}, {want:"walk",at:d2.at}];
    const prior = rows(done);
    expect(prior).toHaveLength(1);
    expect(A.evidence(prior,395)).toMatchObject({yes:0,no:0,prefer:false,avoid:false});
    const {web,getState,fetch} = client({...legacy(),done});
    const start = getState();
    expect(web.almanac()).toContain("Would you choose this time again?");
    expect(web.almanac()).toContain("Add time");
    expect(getState()).toEqual(start);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("keeps a log's local hour, handles midnight and the 90-day boundary across time zones", () => {
    const old = catchAt("2026-11-28T12:35:00Z"), first = catchAt("2026-11-29T12:35:00Z");
    const logs = [yes(old),yes(first),yes({...d2,recordedZone:"Asia/Kolkata"})];
    expect(rows(logs).map((r:any)=>r.minute)).toEqual([395,1082]);
    expect(A.near(1435,55)).toBe(true);
    expect(A.near(1435,56)).toBe(false);
    expect(A.near(395,455)).toBe(true);
    expect(A.near(395,456)).toBe(false);
    expect(A.entry({...manual,actualAt:"2027-02-27T12:32:00Z"},tz,instant).at).toBeNull();
  });
  it("uses the activity day for an after-midnight reply and rejects missing hours and future times", () => {
    const reply = {...manual,at:"2027-02-24T07:00:00Z",forWaveAt:"2027-02-24T00:00:00Z"};
    expect(A.entry(reply,tz,instant).at).toBeNull();
    expect(A.timeOn(reply,tz,"15:10",instant)).toBe("2027-02-23T21:10:00.000Z");
    expect(A.timeOn({...manual,at:new Date(instant).toISOString()},tz,"06:07",instant)).toBeNull();
    expect(A.timeOn({...manual,at:"2026-03-08T15:00:00Z"},tz,"02:15",instant)).toBeNull();
    expect(A.timeOn({...manual,at:"2026-11-01T15:00:00Z"},tz,"01:30",instant)).toBe("2026-11-01T06:30:00.000Z");
    expect(A.timeOn(manual,tz,"24:01",instant)).toBeNull();
  });
  it("isolates goal names, flavors and one-offs", () => {
    const data = [yes({...d1,label:"Other walk"}),yes({...d2,timingAct:"train-hard"}),yes(d2)];
    expect(rows(data)).toHaveLength(1);
    expect(A.recent(data,{...walk,oneOff:true},tz,instant)).toEqual([]);
    expect(A.enabled({...walk,useTiming:A.key(walk)})).toBe(true);
    expect(A.enabled({...walk,useTiming:A.key(walk),label:"Other walk"})).toBe(false);
  });
  it("counts only the last decisive answer on each day, leaving unsure answers neutral", () => {
    const logs = [yes(d1,"no",3),yes(d1,"maybe",5),yes(d1),yes(d2)];
    expect(A.evidence(rows(logs),395)).toMatchObject({yes:1,no:1,prefer:false,avoid:false});
    expect(A.evidence(rows([yes(d1),yes(d1),yes(d2,"maybe")]),395).prefer).toBe(false);
    const d3 = catchAt("2027-02-24T12:28:00Z"), d4 = catchAt("2027-02-25T12:28:00Z");
    expect(A.evidence(rows([yes(d1),yes(d2),yes(d3,"no")]),395).prefer).toBe(true);
    expect(A.evidence(rows([yes(d1),yes(d2),yes(d3,"no"),yes(d4,"no")]),395).prefer).toBe(false);
  });
});

describe("Real starts and the right to opt out", () => {
  it("reuses a local date for the same instant and discards it after a change of city", () => {
    const {web} = client();
    const midnight = "2027-03-14T05:59:00Z";
    const parts = vi.spyOn(web,"parts");
    expect(web.ymd(midnight)).toBe("03/13/2027");
    expect(web.ymd(Date.parse(midnight))).toBe("03/13/2027");
    expect(web.ymd(new Date(midnight))).toBe("03/13/2027");
    expect(parts).toHaveBeenCalledTimes(1);
    expect(web.ymd(Date.parse(midnight)+60_000)).toBe("03/14/2027");
    web.S.loc.tz = "Asia/Kolkata";
    expect(web.ymd(midnight)).toBe("03/14/2027");
    web.S.loc.tz = tz;
    expect(web.ymd(midnight)).toBe("03/13/2027");
    expect(parts).toHaveBeenCalledTimes(4);
  });
  const base = {tier:"supportive",start:instant+4*3600e3,score:5};
  const early = {tier:"supportive",start:instant+30*60000,score:4};
  const compare = (start:object,alt:object,logs=rows([yes(d1),yes(d2)]),held=(_w:object)=>false) =>
    A.compare(start,[start,alt],logs,tz,instant,held);
  it("switches only close, clear starts on the same day without editing a score", () => {
    expect(compare(base,early).pick).toBe(early);
    expect(base.score).toBe(5);
    for (const extra of [{clash:true},{planId:"existing"},{tier:"small"},{tooLate:true},{oneOff:true},
      {tier:"strong"},{score:3.9},{start:early.start+864e5},{warn:["void Moon"]},{conditions:[{effect:"mixed"}]}]) {
      expect(compare(base,{...early,...extra})).toBeNull();
    }
    expect(compare({...base,warn:["void Moon"]},early)).toBeNull();
    expect(compare(base,early,undefined,w=>w===early)).toBeNull();
    expect(compare(base,early,undefined,w=>w===base)).toBeNull();
  });
  it("lets a repeated No suggest another clear hour without hiding the original", () => {
    const logs = [yes(d1,"no"),yes(d2,"no")];
    expect(compare(early,base,rows(logs)).pick).toBe(base);
    expect(compare(early,{...base,start:early.start+59*60000},rows(logs))).toBeNull();
    expect(compare(early,base,rows([...logs,yes(catchAt("2027-02-22T16:21:00Z"),"no")]))).toBeNull();
  });
  it("shows the two actual options, propagates the choice to the planner and restores it on opt-out", () => {
    const {web,action,getState,fetch,reload} = client();
    web.TAB = "almanac";
    const original = web.plan().goals[0];
    const key = web.ymd(Date.parse("2027-03-01T15:00:00Z"));
    const pick = () => web.dayBest(web.plan().goals[0],key);
    expect(web.tm(pick().offered)).toBe("10:05 am");
    action("quick","yes",0);
    expect(web.almanac()).not.toContain("With my timing ·");
    action("quick","yes",1);
    expect(web.almanac()).toContain("With my timing · 6:23 am");
    expect(web.tm(pick().offered)).toBe("10:05 am");
    action("switch","walk");
    expect(web.tm(pick().offered)).toBe("6:23 am");
    expect(web.weekBest(web.plan().goals[0])).toContain(pick());
    expect(web.Journal.trace(pick(),walk,pick().offered)).toContain("Picked from your Almanac");
    expect(web.plan().goals[0].windows.map((w:any)=>[+w.at,w.score,w.tier])).toEqual(
      original.windows.map((w:any)=>[+w.at,w.score,w.tier]));
    expect(getState().done[0].anyway).toBe("no");
    expect(getState().goals[1].useTiming).toBeUndefined();
    expect(reload().web.almanac()).toContain("Original pick · 10:05 am");
    action("switch","walk");
    expect(web.tm(pick().offered)).toBe("10:05 am");
    expect(getState().done).toHaveLength(2);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("does not replace an existing calendar choice or change a one-off search", () => {
    const g = {...walk,useTiming:A.key(walk)}, goal = {want:g.want,mine:g};
    const first = {...base,goal,id:"original"}, second = {...early,goal,id:"other"};
    const {web} = client({...legacy(),goals:[g],done:[yes(d1),yes(d2)]});
    const choose = () => web.Journal.choose([first,second],first);
    expect(choose()).toBe(second);
    web.S.saved = ["original"];
    expect(choose()).toBe(first);
    web.S.saved = [];
    web.compassBookings = () => [{start:instant+10000,end:instant+20000}];
    expect(choose()).toBe(first);
    web.compassBookings = () => [];
    Object.assign(g,{oneOff:true});
    expect(choose()).toBe(first);
    expect(web.Journal.trace(second,g,second.start)).toBe("");
  });
});
describe("Local transfer", () => {
  function review(raw:string) { return T.review(raw,legacy(),tz,instant,12); }
  it("previews an existing phone export without altering the profile and ignores duplicate waves", () => {
    const g = {want:"meditate",label:"Quiet before work",useTiming:"true",stats:true};
    const log = {...manual,want:"meditate",label:g.label};
    const input = source([d1,{...d1,at:d2.at},log,log],[walk,g]);
    const r = review(input);
    expect(r.duplicate).toBe(3);
    expect(r.added).toHaveLength(1);
    expect(r.logs).toHaveLength(1);
    expect(r.added[0]).not.toHaveProperty("useTiming");
    expect(r.added[0]).not.toHaveProperty("stats");
    expect(A.entry(r.logs[0],tz,instant).at).toBeNull();
    expect(T.review(input,{goals:[walk,...r.added],done:[d1,...r.logs]},tz,instant,12).logs).toEqual([]);
  });
  it("reports unknown categories and bad dates, rejects settings dumps and whitelists fields", () => {
    const bad = {...manual,want:"__proto__"};
    const raw = {...manual,note:"ignore me",birth,stats:true,reflection:{answer:"yes"}};
    const r = review(source([bad,null,{...manual,at:"2027-02-30T03:00:00Z"},{...manual,how:"maybe"},raw]));
    expect(r.invalid).toBe(4);
    expect(r.logs).toHaveLength(1);
    expect(JSON.stringify(r.logs)).not.toMatch(/birth|ignore me|reflection|stats/);
    for (const input of ["{}", "bad", JSON.stringify(legacy()), "null", "[]"])
      expect(review(input)).toEqual({error:"format"});
    expect(review("x".repeat(T.maxLength+1))).toEqual({error:"size"});
  });
  it("does not overwrite a goal with the same category and a different label", () => {
    const other = {...walk,label:"Evening stroll"};
    const r = review(source([{...manual,label:other.label}],[other]));
    expect(r.added).toEqual([]);
    expect(r.kept[0].mine.label).toBe(walk.label);
    expect(A.matches(walk,r.logs[0])).toBe(false);
  });
  it("round-trips explicit starts and votes without notes, chart details or automatic opt-in", () => {
    const note = {...manual,actualAt:"2027-02-23T11:30:00Z",reflection:{
      answer:"yes",answeredAt:instant,note:"keep local",recall:"chart",contact:{planet:"Venus",angle:"ic"}}};
    const state = {...legacy(),done:[note],goals:[{...walk,useTiming:A.key(walk)}]};
    const transfer = JSON.stringify(T.record(state,instant));
    expect(transfer).not.toMatch(/keep local|birth|contact|chart|2001|useTiming|reflection/);
    const r = review(transfer);
    expect(Date.parse(r.logs[0].actualAt)).toBe(Date.parse(note.actualAt));
    expect(r.logs[0].reflection.answer).toBe("yes");
    expect(state.done[0].reflection.note).toBe("keep local");
    const src = readWaveSource(JSON.stringify(state));
    expect(src.state).toBe("ready");
    if (src.state === "ready") {
      const worker = waveRequest(src.settings,[],new Date(instant));
      expect(JSON.stringify(worker)).not.toMatch(/keep local|reflection|wouldRepeat|useTiming/);
    }
  });
});

describe("Moving a chart deliberately", () => {
  const incoming = {birthDate:"2001-01-01", birthTime:"12:00", birthPlace:"Austin", utcOffset:-6,
    id:"chart-id", birthLat:30, birthLon:-97, planets:[{private:true}], timeKnown:true};
  const compass = () => {
    const c = client({...legacy(), birth:null});
    c.store.set("obs_tester_id","profile-a");
    c.store.set("obs_session_token","test-session");
    c.fetch.mockResolvedValue({ok:true,status:200,json:async()=>incoming});
    return c;
  };
  it("preserves fractional UTC offsets, identifies a noon estimate and rejects invalid fields", () => {
    const at = (p:object) => units.compassBirth({...incoming,...p},instant);
    expect(at({utcOffset:5.75}).utc).toBe("2001-01-01T06:15:00.000Z");
    expect(at({birthTime:"02:17",timeKnown:false})).toMatchObject({utc:birth.utc,time:""});
    expect(at({birthTime:"17:04",utcOffset:-3.5}).utc).toBe("2001-01-01T20:34:00.000Z");
    expect(at({birthTime:"7:05:00"})).toMatchObject({time:"07:05",utc:"2001-01-01T13:05:00.000Z"});
    expect(at({birthTime:"03:45:09"})).toBeNull();
    for (const p of [{birthDate:"2027-02-31"},{birthTime:"24:01"},{birthTime:""},{utcOffset:NaN},{utcOffset:16},
      {birthDate:"2030-04-21"},{birthDate:"x"},{utcOffset:null}]) expect(at(p)).toBeNull();
  });
  it("issues one same-origin read on request and saves only after review", async () => {
    const {web,action,getState,fetch,fields,reload} = compass();
    const before = getState();
    expect(web.you()).toContain("Review my Compass chart");
    expect(fetch).not.toHaveBeenCalled();
    await action("read");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("/api/natal-chart",{
      method:"GET",mode:"same-origin",redirect:"error",cache:"no-store",referrerPolicy:"no-referrer",
      headers:{"x-tester-id":"profile-a","x-session-token":"test-session"}
    });
    expect(getState()).toEqual(before);
    expect(fields.layer.innerHTML).toContain("Use this chart in Astrowaves");
    action("copy");
    expect(getState().birth).toEqual({date:birth.date,time:birth.time,city:"Austin",utc:birth.utc,offset:-6});
    expect(getState().goals).toEqual(before.goals);
    expect(getState().done).toEqual(before.done);
    expect(JSON.stringify(getState())).not.toMatch(/profile-a|test-session|planets|chart-id|birthLat/);
    expect(JSON.stringify(web.Journal.record())).not.toMatch(/2001-01|test-session|Austin|profile-a/);
    const reloaded = reload().web;
    expect(reloaded.chartBlock()).toContain("Saved offset · UTC−6:00");
    expect(reloaded.natal()).toEqual(P.natalPositions(birth.utc));
  });
  it("does not revive a dismissed request or copy a different account's chart", async () => {
    const c = compass();
    const result = c.action("read");
    c.web.closeSheet();
    await result;
    expect(c.fields.layer.innerHTML).toBe("");
    await c.action("read");
    c.store.set("obs_tester_id","profile-b");
    c.action("copy");
    expect(c.getState().birth).toBeNull();
    expect(c.get("jr-error").textContent).toContain("account changed");
    c.store.delete("obs_session_token");
    await c.action("read");
    expect(c.fields.layer.innerHTML).toContain("Sign in to Compass");
    expect(c.fetch).toHaveBeenCalledTimes(2);
  });
  it("retains the prior chart and notes on a storage failure and detaches chart recall on a real change", () => {
    const d = {...d1,reflection:{note:"private",recall:"chart",contact:{planet:"Venus",angle:"rise"}}};
    const c = client({...legacy(),done:[d]});
    const updated = {...birth,utc:"2001-01-01T17:00:00.000Z"};
    const store = c.web.localStorage.setItem;
    c.web.localStorage.setItem = () => { throw Error("full"); };
    expect(c.web.Journal.saveChart(updated)).toMatch(/storage/);
    c.web.toggleChartTiming();
    expect(c.web.toast).toHaveBeenCalledWith(expect.stringMatching(/storage/));
    expect(c.web.natal()).toBeTruthy();
    expect(c.getState().chartPaused).toBeFalsy();
    expect(c.web.S.done[0]).toEqual(d);
    expect(c.web.S.birth).toEqual(birth);
    c.web.localStorage.setItem = store;
    expect(c.web.Journal.saveChart(updated)).toBe("");
    expect(c.getState().done[0].reflection).toEqual({note:"private"});
    expect(c.getState().birth.utc).toBe(updated.utc);
  });
});
describe("What returns from the Almanac", () => {
  it("requires the requested hour, sky reason or exact chart angle and never infers an answer from a note", () => {
    const f = {note:"morning",updatedAt:instant};
    const contact = {planet:"Jupiter",angle:"ic"};
    const w = {why:["Mercury rising"],chartHits:[contact]};
    const match = (opts:object,n=390,wave:object=w) => A.reminder(rows([{...d1,reflection:{...f,...opts}}]),n,wave);
    expect(match({})).toBeNull();
    expect(match({recall:"hour"}).answer).toBe("");
    expect(match({recall:"hour"},800)).toBeNull();
    expect(match({recall:"sky",sky:"Mercury rising"},800)).toBeTruthy();
    expect(match({recall:"sky",sky:"Mercury setting"})).toBeNull();
    expect(match({recall:"chart",contact},800)).toBeTruthy();
    expect(match({recall:"chart",contact},390,{})).toBeNull();
    for (const other of [{...contact,planet:"Venus"},{...contact,angle:"mc"}])
      expect(match({recall:"chart",contact},390,{chartHits:[other]})).toBeNull();
  });
  it("connects the same real contact in a past session, Now and the next wave without inventing a late start", () => {
    const d = catchAt("2027-02-19T12:34:00Z",write);
    const c = client({...legacy(),done:[d]});
    c.web.TAB = "almanac";
    c.action("entry","0");
    expect(c.get("jr-matches").innerHTML).toContain("Jupiter in my chart at this angle");
    c.get("jr-note").value = "Read <twice> & publish.";
    c.get("jr-recall").value = "3";
    c.action("save");
    expect(c.getState().done[0].reflection).toMatchObject({contact:{planet:"Jupiter",angle:"ic"},recall:"chart"});
    expect(c.getState().done[0].reflection.answer).toBeUndefined();
    const html = c.web.nowView();
    expect(html).toContain("A note from Feb 19");
    expect(html).toContain("Read &lt;twice&gt; &amp; publish.");
    expect(html).not.toContain("Read <twice>");
    const pg = c.web.plan().goals[1], next = c.web.pickFor(pg).w;
    expect(c.web.tm(next.at)).toBe("6:19 am");
    expect(next.chartHits[0]).toMatchObject({planet:"Jupiter",angle:"ic",role:"near"});
    expect(c.web.tm(next.chartHits[0].at)).toBe("6:06 am");
    c.web.waveSheet(next);
    expect(c.fields.layer.innerHTML).toContain("A note from Feb 19");
    expect(c.web.icsEvent(next,60,0)).not.toMatch(/twice|chart|natal|birth/i);
    for (const w of pg.windows.filter((x:any)=>x.chartHits?.some((h:any)=>h.role==="peak")))
      expect(+w.at).toBeGreaterThanOrEqual(instant + 600_000);
    c.web.toggleChartTiming();
    expect(c.web.nowView()).not.toContain("A note from Feb 19");
    expect(c.getState().done[0].reflection.note).toContain("Read");
    expect(c.fetch).not.toHaveBeenCalled();
  });
});

describe("Editing an existing record on the web", () => {
  const renamed = {...walk,label:"Evening stroll"};
  const at = "2027-02-24T12:20:00Z";
  const incoming = source([{...catchAt(at,renamed),wouldRepeat:"yes"}],[renamed]);
  const review = async () => {
    const c = client();
    c.action("import");
    c.get("jr-paste").value = incoming;
    await c.action("preview");
    expect(c.fields.layer.innerHTML).toContain("Same activity?");
    expect(c.getState()).toEqual(legacy());
    return c;
  };
  it("keeps a different activity out of the day and timing until the user links that entry", async () => {
    const c = await review();
    c.action("accept");
    const before = c.getState();
    expect(before.done[2]).toMatchObject({journalOnly:true,label:renamed.label});
    expect(c.web.dayStatus(walk,c.web.ymd(at))).toBeNull();
    expect(rows(before.done)).toHaveLength(2);
    expect(before.birth).toEqual(birth);
    expect(before.goals).toEqual(legacy().goals);
    c.action("entry","2");
    c.get("jr-link-entry").checked = true;
    c.action("save");
    const after = c.getState();
    expect(after.done[2]).toMatchObject({linkedTiming:A.key(walk),label:renamed.label});
    expect(c.web.dayStatus(walk,c.web.ymd(at))).toMatchObject({label:"Logged today"});
    expect(rows(after.done)).toHaveLength(3);
    expect(A.matches({...walk,label:"Morning errands"},after.done[2])).toBe(false);
    expect(A.enabled(after.goals[0])).toBe(false);
    expect(c.web.Journal.record().done[2]).not.toHaveProperty("linkedTiming");
    c.action("entry","2");
    c.get("jr-link-entry").checked = false;
    c.action("save");
    expect(rows(c.getState().done)).toHaveLength(2);
    expect(c.web.dayStatus(walk,c.web.ymd(at))).toBeNull();
  });
  it("honors a link selected during review and ignores an identical second transfer", async () => {
    const c = await review();
    c.get("jr-link-0").checked = true;
    c.action("accept");
    const state = c.getState();
    expect(state.done[2].linkedTiming).toBe(A.key(walk));
    expect(A.evidence(rows(state.done),380)).toMatchObject({yes:1,prefer:false});
    expect(state.goals[0]).toEqual(walk);
    c.action("import");
    c.get("jr-paste").value = incoming;
    await c.action("preview");
    expect(c.fields.layer.innerHTML).toContain("1 duplicate left out");
    expect(c.fields.layer.innerHTML).not.toContain("Add to my Almanac");
    expect(c.getState()).toEqual(state);
  });
  it("refuses to save a stale note over a new session from another tab", () => {
    const c = client();
    c.action("entry","0");
    c.get("jr-note").value = "draft";
    const changed = {...legacy(),done:[...legacy().done,catchAt(at)]};
    c.store.set("astrowaves-web",JSON.stringify(changed));
    c.action("save");
    expect(c.getState()).toEqual(changed);
    expect(c.get("jr-error").textContent).toContain("another tab");
    expect(c.get("jr-note").value).toBe("draft");
  });
  it("lets a person withdraw a timing answer without erasing the original check-in or private note", () => {
    const c = client();
    c.action("entry","0");
    c.action("answer","yes");
    c.get("jr-note").value = "Quiet before the school run";
    c.action("save");
    expect(A.evidence(rows(c.getState().done),390).yes).toBe(1);
    c.action("entry","0");
    c.action("clear");
    c.action("save");
    const saved = c.getState().done[0];
    expect(saved.reflection).toMatchObject({note:"Quiet before the school run"});
    expect(saved.reflection.answer).toBeUndefined();
    expect(saved.anyway).toBe("no");
    expect(A.evidence(rows(c.getState().done),390).yes).toBe(0);
    expect(JSON.stringify(c.web.Journal.record())).not.toMatch(/Quiet before|wouldRepeat|reflection/);
  });
});
