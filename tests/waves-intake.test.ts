import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { intakeRange } from "../artifacts/api-server/src/lib/wavesAvailability";

// Exercise the checked-in product, including the real ephemeris and the
// hosted bootstrap. Synthetic profiles keep the tests offline.
const read = (p:string) => readFileSync(join(__dirname,"../artifacts/tides",p),"utf8");
const page = read("static/waves/index.html");
const script = page.slice(page.indexOf("var P = window.StarswellPlan"), page.indexOf("var betaExample ="));
const engine = vm.runInThisContext("(function(){"+read("static/waves/core.js")+
  "\nreturn {StarswellPlan,Sky,WaveSearch,WaveChart,Astronomy,RULES};})()");
const {StarswellPlan:P, Sky, WaveSearch:Search} = engine;
const model = vm.runInThisContext("(function(P,Sky,Search){"+
  ["transits","focus-model"].map(p=>read("astrowaves/web/"+p+".js")).join("\n")+
  "\nreturn weeklyFocusModel({P,Sky,Search,read:personalTransits(Sky,P).read})})")(P,Sky,Search);
const now = new Date("2026-12-30T03:30:00Z");
const tz = "America/Chicago", loc = {lat:30.27,lon:-97.74,tz,city:"Austin"};
const dates:string[] = model.dates(now,tz).map((d:any)=>d.key);
const birth = {date:"1990-02-14",time:"09:30",utc:"1990-02-14T15:30:00.000Z",city:"Austin",tz};
const natal = P.natalPositions(birth.utc);
const options = (cfg = {}, extra = {}) => ({
  now, loc, goal:Search.profile("first-draft"), act:"first-draft", wake:6, sleep:23, natal:null,
  settings:{count:3,period:"any",enabled:dates,minutes:30,...cfg}, ...extra,
});

function browser(hash="#intake", overrides={}) {
  const record = {v:1, onboarded:true, onboardedAt:11, goals:[{want:"write",label:"Original essay"}],
    done:[{at:"2026-12-20T14:30:00Z",how:"other",want:"write"}], loc, birth, stats:true, ...overrides};
  const store = new Map([["astrowaves-web",JSON.stringify(record)],["obs_tester_id","fixture"],["obs_session_token","session"]]);
  let instant = +now;
  const el = () => ({innerHTML:"",hidden:false,value:"",textContent:"",isConnected:true,focus(){},scrollIntoView(){},
    querySelectorAll:()=>[],querySelector:()=>null,setAttribute(){},closest:()=>null,dataset:{}});
  const fields:Record<string,any> = {app:el(),layer:el(),tabs:el()};
  const fetch = vi.fn();
  const setItem = vi.fn(), removeItem = vi.fn();
  const web = vm.createContext({...engine,window:{...engine,addEventListener(){},
      crypto:{subtle:{},randomUUID:()=>"test"}},
    TextEncoder,URLSearchParams,AbortController,Response,location:{hostname:"compass.day",search:"",hash},navigator:{},console,
    document:{hidden:false,activeElement:{tagName:"BODY"},addEventListener(){},documentElement:el(),
      getElementById:(s:string)=>fields[s] ??= el(),querySelector:()=>null},
    localStorage:{getItem:(s:string)=>store.get(s)??null,setItem,removeItem},
    Date:class extends Date {
      constructor(value:any=instant){super(value)}
      static now(){return instant}
    },
    setTimeout(){},clearTimeout(){},setInterval(){},scrollTo(){},requestAnimationFrame(){},fetch
  });
  vm.runInContext(script,web);
  return {web, fetch, store, setItem, removeItem, tick:(ms:number)=>{instant+=ms}};
}

describe("Astrowaves web setup",()=>{
  it.each([{}, {birth:null}, {chartPaused:true}])("makes each selection sufficient and offers a separate route to free text, with %j",overrides=>{
    const {web,fetch}=browser("#intake",overrides);
    const screen=web.onboarding();
    expect(screen).toContain("Choose 1 to 3 activities to see suggested times.");
    expect(screen.match(/type="checkbox"/g)).toHaveLength(3);
    expect(screen).toMatch(/id="fv-choice"[\s\S]+Add your own[\s\S]+Help me choose/);
    expect(screen).not.toMatch(/birth|chart|data-fv="discover"|fv-words|Continue|fv-count|fv-next/i);
    expect(screen).toContain('data-fv="ideas"');
    expect(screen).toContain('All activities…');
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([{birth:null},{chartPaused:true}])("offers chart ideas on request and lets a newcomer go straight to a wave, with %j",overrides=>{
    const {web,fetch,setItem,store}=browser("#intake",{...overrides,loc:null});
    store.delete("obs_session_token");store.delete("obs_tester_id");
    web.render=()=>{};
    const select=(fv:string,key="")=>web.firstVisit.handle({dataset:{fv,key}});
    select("ideas");
    const ideas=web.onboarding();
    expect(ideas).toContain("Ideas for this week");
    expect(ideas).toContain("See ideas from my birth chart");
    expect(ideas).toContain("Choose 1 to 3 activities");
    expect(ideas).not.toMatch(/Birth date|Why this idea|transit/i);
    expect(model.starters).toHaveLength(3);
    for(const item of model.starters) {
      expect(ideas).toContain(item.title);
      expect(item.minutes).toBe(P.GOALS[item.profile.want].dur);
      expect(ideas).toContain(item.minutes+" min");
    }
    select("take",model.starters[0].id);
    expect(web.onboarding()).toContain("Where will you be?");
    expect(web.onboarding()).not.toContain("birth chart");
    expect(web.natal()).toBeNull();
    web.useCity(loc);
    const wave=web.onboarding();
    expect(wave).toContain("Compare times with your birth chart.");
    expect(web.OB.firstSuggestion).toBeTruthy();
    expect(web.S.goals[0].flavor).toBe(model.starters[0].act);
    web.finishSetup();
    expect(web.natal()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });
  it("uses the saved chart and Almanac in a fresh draft without enabling sync, writing or making requests",()=>{
    const {web,fetch,setItem,removeItem,store}=browser();
    const original=store.get("astrowaves-web");
    expect(web.INTAKE).toBe(true);
    expect(web.DeviceSync).toBeNull();
    expect(web.S).toMatchObject({onboarded:false,birth,loc,goals:[],stats:false});
    expect(web.S.done).toHaveLength(1);
    expect(web.onboarding()).toContain("Help me choose");
    web.OB.step=6;
    expect(web.onboarding()).toContain("Ideas for this week");
    expect(web.onboarding()).toContain('<details class="yr-why"><summary>Why this idea?</summary><div class="ff-contact">');
    const intro=web.onboarding();
    expect(intro).toContain("From your birth chart");
    expect(intro).not.toContain("General ideas");
    const first=model.ideas(natal,true,now,tz)[0];
    expect(intro.split("Why this idea?")[0]).toContain(web.YouReading.intake.aspectText(first.x));
    expect(intro.split("Why this idea?")[0]).toContain(engine.WaveChart.connection(first.act,first.x.planet));
    expect(intro).not.toContain('id="b-date"');
    web.S.goals=[{want:"write",flavor:"first-draft",label:"An experiment",times:1,per:"any",show:"best"}];
    web.S.birth.time="";
    expect(web.natal().Moon).toBeUndefined();
    web.finishSetup();
    expect(web.Journal.saveChart({...birth,time:"09:30"})).toBeFalsy();
    web.save();
    expect(store.get("astrowaves-web")).toBe(original);
    expect(setItem).not.toHaveBeenCalled();
    expect(removeItem).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("does not resume a paused chart or silently replace the normal web app",()=>{
    const {web}=browser("#intake",{chartPaused:true});
    expect(web.natal()).toBeNull();
    expect(web.onboarding()).not.toContain("See what my saved chart");
    const normal=browser("#you").web;
    expect(normal.firstVisit).toBeNull();
    expect(normal.S.goals[0].label).toBe("Original essay");
    expect(normal.DeviceSync).toBeTruthy();
    expect(normal.you()).toContain("Try the new setup");
  });
  it("keeps an imported historical offset selected even when the birthplace also matches a city",()=>{
    const imported={date:"1990-02-14",time:"09:30",city:"Austin",offset:-5.5,utc:"1990-02-14T15:00:00.000Z"};
    const {web}=browser("#intake",{birth:imported});
    web.OB.step=5;
    const form=web.onboarding();
    expect(form).toContain('value="fixed" selected');
    const hiddenCity=form.split('id="b-city"')[1].split("</select>")[0];
    expect(hiddenCity).toContain(">Austin<");
    expect(hiddenCity).not.toContain(" selected");
    expect(web.natal()).toEqual(P.natalPositions(imported.utc));
  });
  it("recommends distinct, current or approaching transits linked to the actual chart",()=>{
    const handoff=read("ASTROLYRICA-COPY-HANDOFF.md");
    for(const starter of model.starters) expect(handoff).toContain(starter.prompt);
    for(const c of model.catalogue) {
      expect(c.minutes).toBe(P.GOALS[c.profile.want].dur);
      expect(handoff).toContain("| "+c.act+" | "+c.title+" |");
      expect(P.actFor(c.profile.want,c.act)).toBe(c.act);
    }
    const ideas=model.ideas(natal,true,now,tz);
    expect(ideas.map((r:any)=>r.act)).toEqual(["see-friends","edit-revise","train-hard"]);
    expect(new Set(ideas.map((r:any)=>r.x.planet)).size).toBe(3);
    expect(new Set(ideas.map((r:any)=>r.profile.want)).size).toBe(3);
    for(const idea of ideas) {
      expect(P.ACTS_PLANETS(idea.act)[idea.x.planet]).toBeGreaterThanOrEqual(.8);
      expect(idea.x.now || idea.x.from<intakeRange(now,tz).until).toBeTruthy();
    }
    const another=P.natalPositions("1991-04-28T14:30:00Z");
    expect(model.ideas(another,true,now,tz).map((r:any)=>r.act)).not.toEqual(ideas.map((r:any)=>r.act));
    expect(model.ideas(another,false,now,tz).some((r:any)=>r.x.planet==="Moon")).toBe(false);
    expect(model.ideas(null,false,now,tz)).toEqual([]);
  });
});

// Dispatch only the listeners registered by the isolated setup. The real
// page, chart engine, planner and calendar are used in all of these flows.
function interactiveSetup(overrides={},signedIn=false) {
  const fixture=browser("#intake",overrides);
  if(!signedIn){
    fixture.store.delete("obs_tester_id");
    fixture.store.delete("obs_session_token");
  }
  const {web}=fixture;
  const events:Record<string,Array<(e:any)=>void>>={};
  web.document.addEventListener=(kind:string,f:(e:any)=>void)=>(events[kind]??=[]).push(f);
  const field=(id:string)=>web.document.getElementById(id);
  const emit=(name:string,target:any)=>events[name].forEach(fn=>fn({target}));
  const button=(attr:string,value:string,key="")=>{
    const el={dataset:{[attr]:value,key},closest:(selector:string)=>selector==="[data-"+attr+"]"?el:null};
    emit("click",el);
  };
  const input=(id:string,value:string,action="input")=>{
    const el=field(id);
    Object.assign(el,{id,value,closest:()=>null,hasAttribute:()=>false});
    emit(action,el);
  };
  const fv=(action:string,key?:string)=>button("fv",action,key);
  const fw=(action:string,key?:string)=>button("fw",action,key);
  const calendar=web.createIntakeCalendar();
  web.createIntakeCalendar=()=>calendar;
  web.firstVisit=web.createFirstVisit();
  web.render=()=>{};
  web.toast=vi.fn();
  web.sheet=(html:string)=>{web.layer.innerHTML=html};
  web.closeSheet=()=>{web.layer.innerHTML=""};
  web.layer.querySelector=(selector:string)=>selector==='[data-fw="see"]'?field("see"):null;
  const fi=(action:string)=>button("fi",action);
  const wa=(action:string)=>button("wa",action);
  return {...fixture,field,input,fv,fw,fi,wa,calendar};
}

// Queue messages so removal, navigation and stale replies can be tested
// independently. Run the shipped worker with the same cloned data as a tab.
function withPreviewWorker(web:any) {
  const queue:Array<()=>void>=[];
  const sent:any[]=[];
  const sources:string[]=[];
  web.Worker=class {
    onmessage!: (event:any)=>void;
    world:any;
    constructor(script:string) {
      sources.push(script);
      this.world=vm.createContext({
        location:{search:script.slice(script.indexOf("?"))},
        // Use the exact core.js loaded above in the realm that owns the cloned dates.
        importScripts:(url:string)=>{
          sources.push(url);
          this.world.StarswellPlan=P;
        },
        postMessage:(data:unknown)=>this.onmessage({data:structuredClone(data)}),
      });
      this.world.self=this.world;
      vm.runInContext(read("static/waves/intake-worker.js"),this.world);
    }
    postMessage(message:any) {
      const data=structuredClone(message);
      sent.push(data);
      queue.push(()=>this.world.onmessage({data}));
    }
    terminate(){}
  };
  web.requestAnimationFrame=(fn:()=>void)=>fn();
  web.document.querySelector=(q:string)=>q==="meta[name=\"astrowaves-build\"]"?{content:"Web 123abc45"}:null;
  return {sent,sources,deliver:()=>queue.shift()!()};
}

describe("The same time on the graph, Today and the calendar",()=>{
  const shot=Date.parse("2026-12-31T15:27:10Z");
  const day=intakeRange(new Date(shot),tz);
  const at=(h:number,m:number)=>day.from+(h*60+m)*60000;
  const meeting=[{start:at(16,0),end:at(16,30)}];
  const data={outcome:"checked",...day,timed:meeting,including:[{start:day.from,end:day.until}],days:7};
  function replay(){
    const run=browser("#intake",{birth:null,done:[],wake:7,sleep:22.5});
    run.tick(shot- +now);
    const {web,store}=run;
    store.delete("obs_session_token");
    store.delete("obs_tester_id");
    const cal=web.createIntakeCalendar();
    web.createIntakeCalendar=()=>cal;
    web.firstVisit=web.createFirstVisit();
    web.S.goals=[{want:"move",flavor:"train-hard",label:"Hard training",times:2,per:"any",show:"best"}];
    web.OB.step=3;
    return {...run,cal};
  }
  it("never repeats the shortcuts or a chosen activity in either menu, and still matches custom wording",()=>{
    const {web,field,input,fv}=interactiveSetup({birth:null});
    const menu=(s:string)=>s.match(/<select id="fv-choice"[^>]*>([\s\S]*?)<\/select>/)![1]!;
    const compact=menu(web.onboarding());
    expect(compact).toContain("More activities</option><option value=\"creative-practice\">Making art");
    for(const all of [false,true]){
      if(all)input("fv-choice","+","change");
      const options=menu(web.onboarding());
      for(const act of ["first-draft","train-hard","deep-rest"])expect(options).not.toContain('value="'+act+'"');
      if(all)expect(options).toContain("<optgroup");
      expect(options).toContain("Walking or yoga");
    }
    input("fv-choice","creative-practice","change");
    expect(menu(web.onboarding())).not.toContain("Making art");
    expect(web.onboarding()).not.toContain("fv-words");
    fv("custom");
    input("fv-words","Leg day");
    expect(field("fv-profile").value).toBe("train-hard");
    fv("add");
    expect(web.S.goals.map((g:any)=>g.label)).toEqual(["Making art","Leg day"]);
    fv("custom");
    input("fv-words","Something else entirely");
    expect(field("fv-prompt").textContent).toBe("Which activity is closest?");
    expect(field("fv-add").disabled).toBe(true);
    input("fv-profile","first-draft","change");fv("add");
    expect(web.S.goals[2].flavor).toBe("first-draft");
  });
  it("checks once before the first three previews and never shows a peak that runs into a meeting",async()=>{
    const {web,field,tick,calendar,fv,fetch,setItem}=interactiveSetup({birth:null},true);
    tick(shot- +now);
    const {sent,deliver}=withPreviewWorker(web);
    let resolve!:(r:Response)=>void;
    fetch.mockReturnValueOnce(new Promise<Response>(yes=>{resolve=yes}));
    fv("example","train-hard");
    fv("example","first-draft");
    fv("example","deep-rest");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("/api/integrations/google-cal/waves-availability?tz=America%2FChicago&allDay=skip",
      expect.objectContaining({method:"GET",cache:"no-store",headers:{"x-tester-id":"fixture","x-session-token":"session"}}));
    expect(field("fv-check").innerHTML).toContain("Checking your calendar");
    expect(field("fv-next").hidden).toBe(true);
    expect(sent).toHaveLength(0);
    expect(field("fv-reply-move").innerHTML).not.toContain("3:58 pm");
    resolve(Response.json({...day,busy:meeting,connected:true,allDay:{days:1,ignored:true}}));
    await vi.waitFor(()=>expect(sent).toHaveLength(3));
    expect(calendar.status()).toBe("ready");
    expect(field("fv-next").hidden).toBe(false);
    for(const message of sent){
      expect(message.options.busy).toHaveLength(1);
      expect(message.options.busy[0]).not.toHaveProperty("title");
      deliver();
    }
    expect(field("fv-reply-move").innerHTML).toContain("4:30 pm");
    fv("continue");
    const html=web.onboarding();
    expect(html).toContain("timed Google events");
    expect(+web.OB.firstSuggestion.start).toBe(at(16,30));
    for(const gl of web.S.goals){
      const pg=web.firstVisit.current(gl);
      const choices=[...pg.starts.values()].flat();
      expect(choices.length).toBeGreaterThan(0);
      expect(choices.every((r:any)=>+r.start>=at(16,30)||+r.end<=at(16,0))).toBe(true);
    }
    expect(setItem).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
  },25000);
  it("does not race the city or ideas shortcut, uses the saved chart and renews a signed-in check",async()=>{
    const {web,field,fv,fetch,calendar,tick,setItem}=interactiveSetup({loc:null},true);
    const current=()=>({...intakeRange(new Date(web.Date.now()),tz),connected:false,busy:[]});
    fetch.mockResolvedValueOnce(Response.json(current()));
    fv("ideas");fv("take",model.ideas(natal,true,now,tz)[0].id);
    expect(fetch).not.toHaveBeenCalled();
    web.useCity(loc);
    expect(web.onboarding()).toContain("Checking your calendar");
    expect(web.OB.firstSuggestion).toBeNull();
    await vi.waitFor(()=>expect(calendar.status()).toBe("compass"));
    expect(web.onboarding()).toContain("Google Calendar isn’t connected");
    expect(web.natal()).toEqual(natal);
    expect(web.OB.firstSuggestion).toBeTruthy();
    tick(601000);
    fetch.mockResolvedValueOnce(Response.json(current()));
    expect(web.onboarding()).toContain("Checking your calendar");
    expect(web.OB.firstSuggestion).toBeNull();
    await vi.waitFor(()=>expect(calendar.status()).toBe("compass"));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(field("fv-reply-move").innerHTML).toBe("");
    expect(setItem).not.toHaveBeenCalled();
  },15000);
  it("rechecks once on returning from a linked Google draft, even if the tab never reloaded",async()=>{
    const {web,field,fv,wa,fetch,calendar,tick}=interactiveSetup({birth:null},true);
    tick(shot- +now);
    const res={...day,connected:true,busy:[],allDay:{days:0,ignored:true}};
    fetch.mockResolvedValueOnce(Response.json(res)).mockResolvedValueOnce(Response.json({...res,busy:meeting}));
    fv("example","train-hard");fv("continue");
    expect(web.OB.step).toBe(0);
    await vi.waitFor(()=>expect(calendar.status()).toBe("ready"));
    fv("continue");web.onboarding();
    expect(+web.OB.firstSuggestion.start).toBe(at(15,58));
    fv("calendar");
    expect(web.firstVisit.refresh(true)).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);
    wa("google");
    expect(web.firstVisit.refresh()).toBe(false);
    expect(web.firstVisit.refresh(true)).toBe(true);
    expect(web.firstVisit.refresh(true)).toBe(false);
    expect(calendar.paused()).toBe(true);
    await vi.waitFor(()=>expect(calendar.status()).toBe("ready"));
    expect(fetch).toHaveBeenCalledTimes(2);
    web.onboarding();
    expect(+web.OB.firstSuggestion.start).toBe(at(16,30));
    expect(field("wa-status").textContent).toBe("");
  },15000);
  it("keeps previews empty after a failed automatic check until retry or explicit opt-out",async()=>{
    const {web,field,fi,fv,fetch,calendar,tick}=interactiveSetup({},true);
    const {sent}=withPreviewWorker(web);
    fetch.mockRejectedValueOnce(Error("offline"));
    fv("example","first-draft");
    await vi.waitFor(()=>expect(calendar.status()).toBe("offline"));
    expect(field("fv-check").innerHTML).toMatch(/Try again[\s\S]+Show times without checking/);
    expect(sent).toHaveLength(0);
    fetch.mockResolvedValueOnce(Response.json({...intakeRange(now,tz),connected:true,busy:[],allDay:{days:0,ignored:true}}));
    fi("check");
    await vi.waitFor(()=>expect(sent).toHaveLength(1));
    expect(calendar.status()).toBe("ready");
    fi("off");
    tick(601000);
    fv("example","deep-rest");
    fv("continue");
    expect(web.onboarding()).toContain("Check my calendar");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(calendar.status()).toBe("off");
  },15000);
  it("previews a real peak, moves it around a calendar event and defaults to skipping all-day events",async()=>{
    const {web,field,tick,calendar,fv,fetch,setItem}=interactiveSetup({birth:null});
    tick(shot- +now);
    const {sent,sources,deliver}=withPreviewWorker(web);
    const onPage=vi.spyOn(web.P,"findWaves");
    const wholeWeek=vi.spyOn(web.P,"plan");
    const row=()=>field("fv-reply-move").innerHTML;
    fv("example","train-hard");
    expect(sent).toHaveLength(1);
    expect(sources).toEqual(["./intake-worker.js?v=123abc45","./core.js?v=123abc45"]);
    deliver();
    expect(row()).toContain('class="fv-mini"');
    expect(row()).toContain("3:58 pm");
    expect(web.OB.firstSuggestion).toBeFalsy();
    fv("continue");
    expect(web.OB.step).toBe(3);
    expect(web.onboarding()).toContain("Change city or hours");
    expect(+web.OB.firstSuggestion.start).toBe(at(15,58));
    expect(onPage).not.toHaveBeenCalled();
    expect(wholeWeek).not.toHaveBeenCalled();
    const source={provider:"apple",mode:"file"};
    expect(calendar.receive(data,tz,true,source,undefined)).toBe(true);
    fv("activity");
    expect(web.onboarding()).toContain("Using Apple Calendar");
    expect(sent).toHaveLength(2);
    expect(sent[1].options.busy).toHaveLength(1);
    expect(sent[1].options.busy[0]).not.toHaveProperty("title");
    deliver();
    expect(row()).toContain("4:30 pm");
    fv("continue");
    expect(web.onboarding()).toContain("Checked Apple Calendar file");
    expect(+web.OB.firstSuggestion.start).toBe(at(16,30));
    expect(onPage).not.toHaveBeenCalled();
    await calendar.check(false);
    fv("activity");
    web.onboarding();
    deliver();
    expect(row()).not.toContain("4:30 pm");
    fv("continue");
    expect(web.onboarding()).toContain("All-day events in Apple Calendar cover all seven days.");
    expect(web.OB.firstSuggestion).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  },20000);
  it("reuses only the current selections and shows the day for a future start with the saved chart and log",()=>{
    const {web,field,fv,setItem,fetch}=interactiveSetup({done:[{at:now.toISOString(),how:"other",want:"write"}]});
    const {sent,deliver}=withPreviewWorker(web);
    fv("example","train-hard");
    fv("example","first-draft");
    expect(sent).toHaveLength(2);
    expect(sent[1].options.natal).toEqual(natal);
    expect(JSON.stringify(sent)).not.toMatch(/Original essay|1990-02-14|fixture|session/);
    fv("remove","move");
    deliver();
    expect(field("fv-reply-move").innerHTML).toBe("");
    deliver();
    const row=field("fv-reply-write").innerHTML;
    expect(row).toContain("Tomorrow");
    fv("continue");
    const view=web.onboarding();
    expect(view).toContain("What’s happening in my chart?");
    expect(row).toContain(web.tm(web.OB.firstSuggestion.start));
    expect(web.dayName(web.OB.firstSuggestion.start)).toBe("Tomorrow");
    expect(sent).toHaveLength(2);
    expect(fetch).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  },15000);
  it("still finds the same peak when the browser blocks the preview worker",()=>{
    const {web,field,tick,fv}=interactiveSetup({birth:null});
    tick(shot- +now);
    const jobs:Array<()=>void>=[];
    web.setTimeout=(job:()=>void)=>jobs.push(job);
    web.Worker=class {constructor(){throw new Error("Disabled in this browser")}};
    fv("example","train-hard");
    expect(jobs.length).toBe(1);
    jobs.shift()!();
    expect(field("fv-reply-move").innerHTML).toContain("3:58 pm");
    fv("continue");
    expect(web.onboarding()).toContain("First pick · Why this time?");
    expect(+web.OB.firstSuggestion.start).toBe(at(15,58));
  });
  it("opens the custom editor only on request and leaves the selected activity alone if canceled",()=>{
    const {web,fv,input,field}=interactiveSetup({loc:null});
    const {sent}=withPreviewWorker(web);
    fv("example","deep-rest");
    const chosen=web.onboarding();
    expect(chosen).toContain('aria-label="Rest"');
    expect(chosen).toContain('data-fv="remove"');
    expect(chosen).not.toMatch(/fv-words|fv-picks|fv-count|Continue|Finding a time/);
    fv("custom");
    expect(web.onboarding()).toContain('id="fv-words"');
    input("fv-words","  REST ");
    expect(field("fv-add").textContent).toBe("Back to activities");
    input("fv-words","Finish a song");
    fv("cancel-custom");
    expect(web.S.goals.map((g:any)=>g.label)).toEqual(["Rest"]);
    expect(web.onboarding()).toBe(chosen);
    fv("continue");
    expect(web.onboarding()).toContain("Where will you be?");
    expect(sent).toHaveLength(0);
  });
  it("replays the 11 starts in Austin, with one score per start and the actual Mars crossing inside the session",()=>{
    const {web,setItem,fetch}=replay();
    const screen=web.onboarding();
    const first=web.OB.firstSuggestion;
    const rows=first.goal.starts.get(web.ymd(first.start));
    expect(rows).toHaveLength(11);
    expect(screen).toContain("Slide to compare 11 times");
    expect(first.planet).toBe("Mars");
    expect(+first.start).toBe(at(15,58));
    expect(+first.end).toBe(at(16,58));
    expect(first.score).toBe(Math.max(...rows.map((x:any)=>x.score)));
    expect(screen).toContain("At 4:36 pm, 38 minutes into your workout");
    expect(screen).not.toContain("At 3:58 pm, Mars reaches");
    expect(web.tm(web.Sky.zodiacal("Mars","ic",first.start,loc.lat,loc.lon))).toBe("4:36 pm");
    const solar=rows.find((x:any)=>+x.start===at(15,7));
    expect(solar.score).toBeCloseTo(2.1);
    expect(solar.why).toContain("Sun hour");
    expect(solar.highlight).toBe(false);
    expect(rows.find((x:any)=>+x.start===at(14,16)).score).toBe(2);
    const selected=Number(screen.match(/id="fv-seek"[^>]* value="(\d+)"/)[1]);
    const curve=web.intakeCurve(rows,at(8,30),at(18,30));
    expect(rows[selected]).toBe(first);
    expect(curve.points[selected].height).toBe(Math.max(...curve.points.map((p:any)=>p.height)));
    expect(screen).toContain(curve.svg);
    expect(screen).toContain('aria-valuetext="3:58 pm"');
    expect(screen).toMatch(/Remind me[\s\S]+Add to calendar[\s\S]+Why this time\?[\s\S]+Plan my week[\s\S]+See my day/);
    expect(screen).not.toContain("Calendar options for");
    expect(web.compassStart(first)).toBe(at(15,58));
    web.finishSetup();
    expect(web.picks()[0].w.offered).toBe(at(15,58));
    expect(web.S.seen.some((r:any)=>r.start===at(15,58))).toBe(true);
    expect(setItem).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("ties the reminder and calendar sheets to the time under the cursor without making requests",()=>{
    const {web,field,fv,fetch,setItem,tick}=interactiveSetup({birth:null,done:[]});
    tick(shot- +now);
    fv("example","train-hard");fv("continue");
    const screen=web.onboarding();
    const wave=web.OB.firstSuggestion;
    const starts=wave.goal.starts.get(web.ymd(wave.start));
    const selected=Number(screen.match(/id="fv-seek"[^>]* value="(\d+)"/)[1]);
    expect(+starts[selected].start).toBe(at(15,58));
    web.app.querySelector=()=>field("arrow");
    fv("next");
    const later=+starts[selected+1].start;
    expect(later).toBeGreaterThan(+wave.start);
    fv("remind");
    expect(web.layer.innerHTML).toContain(web.tm(later));
    expect(web.layer.innerHTML).toContain("10 minutes before · "+web.tm(later-600000));
    expect(web.layer.innerHTML).toContain("Download reminder");
    expect(web.layer.innerHTML).not.toContain("Set reminder");
    fv("calendar");
    expect(web.layer.innerHTML).toContain(web.tm(later)+" – "+web.tm(later+3600000));
    expect(web.layer.innerHTML).toContain("dates="+web.icsStamp(later)+"%2F"+web.icsStamp(later+3600000));
    expect(web.layer.innerHTML).not.toContain("Mars");
    expect(web.layer.innerHTML).toContain("Review in Compass");
    expect(fetch).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  },15000);
  it("keeps the entire adjusted event clear of commitments and includes exact times without chart details",()=>{
    const {web,fv,tick,calendar}=interactiveSetup({done:[],birth:null});
    tick(shot- +now);
    const busy=[{start:at(17,0),end:at(17,30)}];
    expect(calendar.receive({...data,timed:busy,including:busy,days:0},tz,true,{provider:"apple",mode:"file"},undefined)).toBe(true);
    fv("example","train-hard");fv("continue");web.onboarding();
    expect(+web.OB.firstSuggestion.start).toBe(at(15,58));
    fv("calendar");
    expect(web.layer.innerHTML).toMatch(/value="60" selected [^d]/);
    expect(web.layer.innerHTML).toMatch(/value="90" +disabled/);
    expect(web.layer.innerHTML).toContain("3:58 pm – 4:58 pm");
    const c={want:"move",start:at(15,58),minutes:60,label:"Call Sam, then Jo; & plan? ✨".repeat(6)+"\r\nATTENDEE:injected",zone:tz,
      birth,chart:"private",why:"Mars"};
    const url=new URL(web.waveGoogleDraft(c));
    expect(url.origin).toBe("https://calendar.google.com");
    expect(url.searchParams.get("text")).toBe(c.label);
    expect(url.searchParams.get("dates")).toBe("20261231T215800Z/20261231T225800Z");
    expect(url.searchParams.get("stz")).toBe(tz);
    expect(url.searchParams.get("etz")).toBe(tz);
    expect(url.href).not.toMatch(/Mars|private|1990/);
    const event=web.waveCalendarFile(c),reminder=web.waveCalendarFile(c,10);
    expect(event).toContain("DTEND:20261231T225800Z");
    expect(event).toContain("TRANSP:OPAQUE");
    expect(event).not.toContain("VALARM");
    expect(reminder).toContain("DTEND:20261231T215900Z");
    expect(reminder).toContain("TRANSP:TRANSPARENT");
    expect(reminder).toContain("TRIGGER:-PT10M");
    expect(web.waveCalendarFile(c,0)).toContain("TRIGGER:PT0S");
    for(const file of [event,reminder]){
      expect(file).toContain("DTSTART:20261231T215800Z");
      expect(file).not.toMatch(/Mars|private|1990|\r\nATTENDEE/);
      const lines=file.split("\r\n");
      expect(lines.every((s:string)=>Buffer.byteLength(s)<=75)).toBe(true);
      expect(file.replace(/\r\n /g,"")).toContain("SUMMARY:"+web.icsText(c.label));
    }
  },15000);
  it("keeps real close starts without vertical cliffs or stretching the curve over hours with no starts",()=>{
    const {web}=browser();
    const wave=(minute:number,score:number)=>({start:new Date(at(12,minute)),score});
    const curve=web.intakeCurve([wave(0,2),wave(4,6),wave(300,3)],at(7,0),at(23,0));
    expect(curve.points).toHaveLength(3);
    expect(curve.points[0].x).toBeLessThan(curve.points[1].x);
    expect(curve.points[1].height).toBe(69);
    const outline=curve.svg.match(/d="([^"]+)Z"/)[1];
    expect(outline).not.toMatch(/NaN|Infinity/);
    expect(outline.startsWith("M16 89")).toBe(true);
    expect(outline.endsWith("344 89")).toBe(true);
    // One crest per cluster. The three real markers are still selectable.
    const ends=outline.split(" C").slice(1).map((c:string)=>c.split(" ").slice(-2).map(Number));
    expect(ends.filter((p:number[])=>p[1]!<89)).toHaveLength(2);
    expect(ends[0][0]).toBeGreaterThan(80);
    expect(ends.at(-2)[0]).toBeLessThan(270);
  });
  it("refreshes the wave around a real session-length conflict and keeps the crossing minute fixed",async()=>{
    const {web,cal,fetch,setItem}=replay();
    const source={provider:"apple",mode:"file"};
    expect(cal.receive(data,tz,true,source,undefined)).toBe(true);
    const view=web.onboarding();
    expect(view).not.toMatch(/When are you free|Open Compass|Sign in to Compass/);
    expect(view).toContain("Checked Apple Calendar file");
    expect(view).toContain("At 4:36 pm, 6 minutes into your workout");
    const wave=web.OB.firstSuggestion, starts=wave.goal.starts.get(web.ymd(wave.start));
    expect(+wave.start).toBe(at(16,30));
    expect(wave.score).toBe(Math.max(...starts.map((r:any)=>r.score)));
    expect(starts.every((r:any)=>+r.end<=at(16,0)||+r.start>=at(16,30))).toBe(true);
    await cal.check(false);
    expect(web.onboarding()).toContain("All-day events in Apple Calendar cover all seven days.");
    expect(web.OB.firstSuggestion).toBeNull();
    await cal.check(true);
    web.onboarding();
    expect(web.compassStart(web.OB.firstSuggestion)).toBe(at(16,30));
    expect(fetch).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  },15000);
  it("waits for a decision if a requested calendar check was unavailable",async()=>{
    const {web,cal}=replay();
    await cal.check();
    expect(cal.status()).toBe("session");
    const view=web.onboarding();
    expect(view).toContain("Show times without checking");
    expect(web.OB.firstSuggestion).toBeNull();
    cal.want(false);
    expect(view).not.toMatch(/When are you free|Open Compass|Sign in to Compass|Check again/);
    expect(web.onboarding()).toContain("Check my calendar");
    expect(web.OB.firstSuggestion).toBeTruthy();
  });
  it.each([["google","primary"],["google","busy"],["apple","link"],["outlook","file"]])("validates the %s %s snapshot and forgets it after ten minutes",(provider,mode)=>{
    const {web,cal,tick,store}=replay();
    const source={provider,mode};
    expect(cal.receive(data,"UTC",true,source,undefined)).toBe(false);
    expect(cal.receive({...data,including:[]},tz,true,source,undefined)).toBe(false);
    expect(cal.receive({...data,outcome:"cancelled"},tz,true,source,undefined)).toBe(false);
    expect(cal.receive(data,tz,true,source,undefined)).toBe(true);
    expect(web.BUSY).toHaveLength(1);
    expect(cal.source()).toEqual(source);
    tick(600001);
    expect(cal.refresh()).toBe(true);
    expect(cal.source()).toBeUndefined();
    expect(web.BUSY).toEqual([]);
    store.set("obs_session_token","new");
    store.set("obs_tester_id","different");
    expect(cal.receive({...data,checkedAt:shot+600001},tz,true,source,undefined)).toBe(false);
  });
});

describe("Choosing more than one activity in setup",()=>{
  it("mixes a shortcut, custom wording and an idea without resetting the list on Back",()=>{
    const {web,fv,input,fetch,setItem}=interactiveSetup({birth:null});
    fv("example","first-draft");
    expect(web.onboarding()).toContain("See my wave");
    fv("custom");
    input("fv-words","Take a walk around the lake");
    fv("add");
    fv("ideas");
    expect(web.onboarding()).toContain("2 selected");
    fv("toggle-idea","starter/journal");
    expect(web.S.goals.map((g:any)=>g.label)).toEqual(["Writing","Take a walk around the lake","Keep a journal"]);
    expect(web.onboarding()).toContain("3 selected");
    fv("example","deep-rest");
    fv("toggle-idea","starter/call-family");
    expect(web.S.goals).toHaveLength(3);
    fv("continue-ideas");
    expect(web.OB.step).toBe(3);
    expect(web.onboarding()).toContain("Show waves for");
    fv("ideas");fv("opening");
    expect(web.onboarding()).toContain('aria-label="Take a walk around the lake"');
    expect(web.onboarding()).toContain("See my waves");
    fv("remove","write");
    fv("example","deep-rest");
    expect(web.S.goals.map((g:any)=>g.flavor)).toEqual(["gentle-movement","journal","deep-rest"]);
    fv("continue");
    web.useCity(loc);
    expect(web.onboarding()).toContain("Show waves for");
    for(const gl of web.S.goals){
      fv("switch",gl.want);
      expect(web.onboarding()).toContain(`aria-pressed="true">${gl.label}</button>`);
      expect(web.OB.firstSuggestion.goal.want).toBe(gl.want);
    }
    web.finishSetup();
    expect(web.plan().goals).toHaveLength(3);
    expect(fetch).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  },25000);
  it("requires a deliberate replacement for two names sharing the same timing profile",()=>{
    const {web,fv,input,field}=interactiveSetup();
    fv("example","first-draft");
    fv("custom");
    input("fv-words","Write a short story");
    expect(field("fv-add").textContent).toBe("Use instead of “Writing”");
    fv("continue");
    expect(web.OB.step).toBe(1);
    expect(web.S.goals[0].label).toBe("Writing");
    fv("add");
    expect(web.S.goals.map((g:any)=>g.label)).toEqual(["Write a short story"]);
    fv("example","train-hard");fv("remove","move");
    expect(web.S.goals).toHaveLength(1);
  });
  it("brings a paused chart back only on request, returns to ideas and keeps the original selection",()=>{
    const {web,fv,fetch,setItem}=interactiveSetup({chartPaused:true});
    fv("example","deep-rest");fv("ideas");
    expect(web.onboarding()).toContain("See ideas from my birth chart");
    fv("ideas-chart");
    expect(web.onboarding()).toContain("Use my saved Astrowaves chart");
    expect(web.natal()).toBeNull();
    fv("saved-chart");
    expect(web.OB.step).toBe(6);
    expect(web.onboarding()).toContain("From your birth chart");
    expect(web.onboarding()).toContain("Remove Rest");
    fv("general");
    expect(web.natal()).toBeNull();
    expect(web.onboarding()).toContain("See ideas from my birth chart");
    expect(fetch).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });
  it("keeps three chart suggestions distinct and shows each reason on its own wave",()=>{
    const {web,fv}=interactiveSetup({birth:null});
    fv("ideas");fv("ideas-chart");fv("sample");
    expect(web.onboarding()).toContain("From the sample chart");
    const options=model.ideas(natal,true,now,tz);
    for(const q of options)fv("toggle-idea",q.id);
    expect(web.S.goals).toHaveLength(3);
    fv("continue-ideas");
    web.useCity(loc);
    for(const q of options){
      fv("switch",q.profile.want);
      const result=web.onboarding();
      expect(result).toContain("Why this activity this week?");
      expect(result).toContain(engine.WaveChart.connection(q.act,q.x.planet));
    }
  },25000);
  it("keeps schedules per activity, avoids overlap, and survives switching all-day events on and off",async()=>{
    const {web,fv,fw,fi,fetch,field,setItem}=interactiveSetup({birth:null},true);
    fetch.mockResolvedValueOnce(Response.json({...intakeRange(now,tz),connected:true,busy:[],allDay:{days:0,ignored:true}}));
    for(const act of ["first-draft","train-hard","deep-rest"])fv("example",act);
    fv("continue");
    web.useCity(loc);
    await vi.waitFor(()=>expect(web.firstVisit.pending()).toBe(false));
    const starts:number[]=[];
    for(const gl of web.S.goals){
      web.onboarding();
      expect(web.OB.firstSuggestion.goal.want).toBe(gl.want);
      fw("open");
      expect(web.layer.innerHTML).toContain(gl.label);
      field("fw-count").value="2";
      field("fw-mins").value="30";
      fw("see");
      expect(web.layer.innerHTML).toContain("Keep these times");
      fw("keep");
      const schedule=web.plan().goals.find((pg:any)=>pg.want===gl.want);
      expect(schedule.inWeek).toBe(true);
      for(const w of schedule.windows){
        expect(starts.every(t=>Math.abs(t- +w.start)>=30*60000)).toBe(true);
        starts.push(+w.start);
      }
    }
    expect(web.S.onboarded).toBe(true);
    expect(starts).toHaveLength(6);
    expect(web.firstVisit.summary().match(/Edit schedule/g)).toHaveLength(3);
    const span=intakeRange(now,tz);
    const covered={...span,connected:true,busy:[{start:span.from,end:span.until}],allDay:{days:7,ignored:false}};
    const first=starts[0]!;
    const overlap={...span,connected:true,busy:[{start:first+60000,end:first+120000}],allDay:{days:7,ignored:true}};
    const allClear={...overlap,busy:[]};
    const before=web.firstVisit.summary();
    for(const [action,response,missing] of [["include",covered,6],["skip",overlap,1],["check",allClear,0]] as const){
      fetch.mockResolvedValueOnce(Response.json(response));
      fi(action);
      await vi.waitFor(()=>expect(web.firstVisit.pending()).toBe(false));
      const badge=web.firstVisit.badge();
      if(missing)expect(badge).toContain(missing+" "+(missing===1?"time you kept overlaps":"times you kept overlap"));
      else expect(badge).not.toContain("fw-conflicts");
      const available=web.plan().goals.filter((g:any)=>g.inWeek).flatMap((g:any)=>g.windows);
      expect(available).toHaveLength(6-missing);
      expect(available.every((w:any)=>starts.includes(+w.start))).toBe(true);
      if(missing)expect(available.some((w:any)=>+w.start===first)).toBe(false);
    }
    expect(web.firstVisit.summary()).toBe(before);
    expect(web.toast).not.toHaveBeenCalled();
    fw("open",web.S.goals[1].want); fw("clear");
    expect(web.firstVisit.summary().match(/Edit schedule/g)).toHaveLength(2);
    expect(web.plan().goals.map((x:any)=>!!x.inWeek)).toEqual([true,false,true]);
    expect(setItem).not.toHaveBeenCalled();
  },45000);
});

describe("Upcoming week",()=>{
  it("covers six more mornings when opened late at night across New Year",()=>{
    const result=model.schedule(options({count:7,period:"am"}));
    expect(dates).toEqual(["2026-12-29","2026-12-30","2026-12-31","2027-01-01","2027-01-02","2027-01-03","2027-01-04"]);
    expect(result.picks.map((r:any)=>r.key)).toEqual(dates.slice(1));
    expect(result.reason).toBe("partial");
  });
  it.each([
    ["2027-03-14T04:00:00Z",tz,167],
    ["2027-11-07T03:00:00Z",tz,169],
    ["2027-01-02T17:00:00Z","Asia/Kolkata",168],
    ["2027-01-02T22:00:00Z","UTC",168],
  ] as const)("keeps the server and planner on the same civil dates at %s in %s",(stamp,zone,hours)=>{
    const instant=new Date(stamp), span=intakeRange(instant,zone), days=model.dates(instant,zone);
    expect(+days[0].start).toBe(span.from);
    expect(+days[6].end).toBe(span.until);
    expect((span.until-span.from)/3600000).toBe(hours);
    for(let i=1;i<7;i++) expect(+days[i].start).toBe(+days[i-1].end);
  });
  it("rejects every conflict for the whole duration, including a hand-picked time, and respects free events",()=>{
    const cfg=options({enabled:dates.slice(1,5),period:"am",minutes:45},{natal});
    const base=model.schedule(cfg);
    const chosen=base.days[4].rows.at(-1);
    const preferred=[+chosen.start];
    expect(model.schedule({...cfg,preferred}).picks.some((r:any)=>+r.start===+chosen.start)).toBe(true);
    const block={start:+chosen.end-60000,end:+chosen.end+60000};
    const busy=model.schedule({...cfg,preferred,busy:[block]});
    for(const day of busy.days) for(const r of day.rows) {
      expect(+r.start>=block.end || +r.end<=block.start).toBe(true);
      expect(+r.end- +r.start).toBe(45*60000);
      expect(r.key).toBe(day.key);
      expect(+r.start>=day.lo && +r.end<=day.hi).toBe(true);
    }
    const free=model.schedule({...cfg,preferred,busy:[{...block,free:true}]});
    expect(free.picks.some((r:any)=>+r.start===+chosen.start)).toBe(true);
  });
  it("preserves gaps when days, hours or the calendar leave no openings",()=>{
    expect(model.schedule(options({enabled:[]}))).toMatchObject({picks:[],reason:"days"});
    expect(model.schedule(options({period:"am",minutes:90},{wake:11}))).toMatchObject({picks:[],reason:"hours"});
    expect(model.schedule(options({},{busy:[{start:now,end:intakeRange(now,tz).until}]}))).toMatchObject({picks:[],reason:"no-wave"});
  });
});

describe("Calendar checks stay in memory for one session",()=>{
  const data={...intakeRange(now,tz),connected:true,busy:[{start:+now,end:+now+3600000}]};
  const timedOnly={...data,allDay:{days:0,ignored:true}};
  it("skips all-day events on the first check and clears the check after ten minutes",async()=>{
    const {web,fetch,tick,setItem}=browser();
    const cal=web.createIntakeCalendar();
    expect(cal.optIn()).toContain("Include all-day events");
    expect(cal.optIn()).not.toContain('id="fi-include" checked');
    fetch.mockResolvedValueOnce(Response.json(timedOnly));
    await cal.check();
    expect(fetch).toHaveBeenCalledWith("/api/integrations/google-cal/waves-availability?tz=America%2FChicago&allDay=skip",
      expect.objectContaining({method:"GET",mode:"same-origin",cache:"no-store",redirect:"error",
        headers:{"x-tester-id":"fixture","x-session-token":"session"}}));
    expect(cal.status()).toBe("ready");
    expect(cal.panel()).toContain("Include all-day events");
    expect(web.BUSY.map((b:any)=>[+b.start,+b.end])).toEqual([[+now,+now+3600000]]);
    tick(600000);
    expect(cal.refresh()).toBe(true);
    expect(cal.status()).toBe("expired");
    expect(web.BUSY).toEqual([]);
    expect(setItem).not.toHaveBeenCalled();
  });
  it("retains an explicit all-day choice through empty weeks, failed checks and expiry, only in this preview",async()=>{
    const {web,fetch,tick,setItem}=browser();
    const cal=web.createIntakeCalendar();
    cal.want(true);
    cal.includeAllDay(true);
    expect(cal.optIn()).toContain('id="fi-include" checked');
    fetch.mockResolvedValueOnce(Response.json(data))
      .mockResolvedValueOnce(Response.json({}, {status:503}))
      .mockResolvedValueOnce(Response.json({...data,checkedAt:+now+600000}))
      .mockResolvedValueOnce(Response.json({...timedOnly,checkedAt:+now+600000}));
    await cal.check();
    expect(cal.panel()).toContain("Skip all-day events");
    tick(600000);
    expect(cal.refresh()).toBe(true);
    await cal.check();
    expect(cal.status()).toBe("offline");
    await cal.check();
    expect(cal.status()).toBe("ready");
    expect(fetch.mock.calls.every(row=>!row[0].includes("allDay"))).toBe(true);
    await web.createIntakeCalendar().check();
    expect(fetch.mock.calls[3]?.[0]).toMatch(/&allDay=skip$/);
    expect(setItem).not.toHaveBeenCalled();
  });
  it("explains a fully booked week and can recheck timed events without changing Compass or the saved profile",async()=>{
    const {web,fetch,setItem}=browser();
    const cal=web.createIntakeCalendar();
    const covered={...data,allDay:{days:7,ignored:false},busy:[{start:data.from,end:data.until}]};
    const timed={...data,allDay:{days:7,ignored:true}};
    fetch.mockResolvedValueOnce(Response.json(covered)).mockResolvedValueOnce(Response.json(timed))
      .mockResolvedValueOnce(Response.json(timed)).mockResolvedValueOnce(Response.json(covered))
      .mockResolvedValueOnce(Response.json(timedOnly));
    await cal.check(false);
    expect(cal.closed()).toBe(true);
    expect(cal.panel()).toContain("cover all seven days");
    expect(cal.panel()).toContain("Skip all-day events");
    await cal.check(true);
    expect(fetch.mock.calls[1]?.[0]).toMatch(/&allDay=skip$/);
    expect(cal.closed()).toBe(false);
    expect(cal.summary()).toContain("timed Google events");
    expect(cal.panel()).toContain("Include all-day events");
    expect(web.BUSY.map((b:any)=>[+b.start,+b.end])).toEqual([[+now,+now+3600000]]);
    await cal.check();
    expect(fetch.mock.calls[2]?.[0]).toMatch(/&allDay=skip$/);
    await cal.check(false);
    expect(cal.closed()).toBe(true);
    expect(fetch.mock.calls[3]?.[0]).not.toContain("allDay");
    cal.want(false);
    await cal.check();
    expect(fetch.mock.calls[4]?.[0]).toMatch(/&allDay=skip$/);
    expect(cal.status()).toBe("ready");
    expect(cal.panel()).not.toContain("Skip all-day events");
    expect(setItem).not.toHaveBeenCalled();
  });
  it("does not present an unconfirmed filter or a stale filter response as a checked week",async()=>{
    const {web,fetch}=browser();
    const cal=web.createIntakeCalendar();
    for(const allDay of [undefined,{days:8,ignored:true},{days:3,ignored:false}]) {
      fetch.mockResolvedValueOnce(Response.json({...data,allDay}));
      await cal.check(true);
      expect(cal.status()).toBe("offline");
      expect(cal.checked()).toBe(false);
    }
    fetch.mockResolvedValueOnce(Response.json({...data,allDay:{days:7,ignored:true}}))
      .mockResolvedValueOnce(Response.json(data));
    await Promise.all([cal.check(true),cal.check(false)]);
    expect(cal.checked()).toBe(true);
    expect(cal.panel()).not.toContain("Include all-day events");
  });
  it("explains the calendar block once on the first wave and Today, and restores picks on a filtered check",async()=>{
    const {web,fetch}=browser();
    const cal=web.createIntakeCalendar();
    web.createIntakeCalendar=()=>cal;
    web.firstVisit=web.createFirstVisit();
    web.S.goals=[{want:"write",flavor:"first-draft",label:"My draft",times:1,per:"any",show:"best"}];
    web.OB.step=3;
    fetch.mockResolvedValueOnce(Response.json({...data,allDay:{days:7,ignored:false},busy:[{start:data.from,end:data.until}]}))
      .mockResolvedValueOnce(Response.json({...data,allDay:{days:7,ignored:true}}));
    await cal.check(false);
    expect(web.onboarding()).toContain("Skip all-day events");
    expect(web.onboarding()).not.toContain("Change my hours");
    expect(web.firstVisit.badge()).toContain("cover all seven days");
    expect(web.pickCard(web.picks()[0])).toBe("");
    await cal.check(true);
    expect(web.onboarding()).toContain("Include all-day events");
    expect(web.OB.firstSuggestion).toBeTruthy();
    expect(web.OB.firstSuggestion.offered).toBeGreaterThanOrEqual(data.busy[0]!.end);
    expect(web.pickCard(web.picks()[0])).toContain("My draft");
  });
  it("rejects stale, short or invalid snapshots and distinguishes a signed-out browser",async()=>{
    const {web,fetch,store}=browser();
    const cal=web.createIntakeCalendar();
    for (const broken of [{until:data.until-60000},{checkedAt:+now-600001},{busy:[{start:10,end:11}]}]) {
      fetch.mockResolvedValueOnce(Response.json({...timedOnly,...broken}));
      await cal.check();
      expect(cal.status()).toBe("offline");
      expect(cal.pending()).toBe(false);
      expect(cal.paused()).toBe(true);
      expect(cal.panel()).toContain("Show times without checking");
      expect(web.BUSY).toEqual([]);
    }
    store.delete("obs_session_token");
    await cal.check();
    expect(cal.status()).toBe("session");
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it("expires at the selected city's midnight even when the last check was only a minute ago", async()=>{
    const {web,fetch,tick}=browser();
    const justBeforeMidnight=+Sky.localAt(now,tz,24)-60000;
    tick(justBeforeMidnight- +now);
    const cal=web.createIntakeCalendar();
    fetch.mockResolvedValueOnce(Response.json({...data,checkedAt:justBeforeMidnight,connected:false}));
    await cal.check();
    expect(cal.status()).toBe("compass");
    tick(60000);
    expect(cal.refresh()).toBe(true);
    expect(web.BUSY).toEqual([]);
    expect(cal.status()).toBe("expired");
  });
  it("keeps the current calendar when a switch to Compass is canceled or fails",async()=>{
    const {web,fetch,setItem}=browser();
    const cal=web.createIntakeCalendar();
    const source={provider:"outlook",mode:"file"};
    const {from,until,checkedAt,busy}=data;
    expect(cal.receive({from,until,checkedAt,timed:busy,including:busy,days:0,outcome:"checked"},
      tz,false,source,"fixture")).toBe(true);
    expect(cal.panel()).not.toContain("An all-day event");
    const revision=cal.revision();
    const change=new AbortController();
    fetch.mockResolvedValueOnce(Response.json(timedOnly));
    const canceled=cal.check(true,change.signal);
    expect(cal.source()).toEqual(source);
    change.abort();
    expect(await canceled).toBe(false);
    fetch.mockResolvedValueOnce(new Response("Unavailable",{status:503}));
    expect(await cal.check(true,new AbortController().signal)).toBe(false);
    expect(cal.revision()).toBe(revision);
    expect(cal.source()).toEqual(source);
    expect(cal.panel()).toContain("Skip all-day events");
    expect(web.BUSY).toHaveLength(1);
    fetch.mockResolvedValueOnce(Response.json({...timedOnly,busy:[]}));
    expect(await cal.check(true,new AbortController().signal)).toBe(true);
    expect(cal.source()).toBeUndefined();
    expect(cal.summary()).toContain("Compass plans");
    expect(web.BUSY).toHaveLength(0);
    expect(setItem).not.toHaveBeenCalled();
  });
  it("discards a late response after opting out or switching accounts",async()=>{
    const {web,fetch,store}=browser();
    const cal=web.createIntakeCalendar();
    fetch.mockResolvedValue(Response.json(timedOnly));
    const stale=cal.check();
    cal.want(false);
    await stale;
    expect(cal.status()).toBe("off");
    expect(web.BUSY).toEqual([]);
    fetch.mockResolvedValueOnce(Response.json(timedOnly));
    const switched=cal.check();
    store.set("obs_tester_id","changed");
    await switched;
    expect(cal.status()).toBe("session");
    expect(web.BUSY).toEqual([]);
  });
});
