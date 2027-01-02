import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

const read = (file:string) => readFileSync(join(__dirname,"../artifacts/tides",file),"utf8");
const id = "dd125920-7ab0-4478-9fad-88346767b137";
const start = Date.now()+3_600_000;
const pick = { start, label:"Work on private draft", lead:10 };
const owner = "obs_fixture";
const publicKey = "browser-public-key";
const subscription = {endpoint:"https://fcm.googleapis.com/fcm/send/fixture",keys:{p256dh:"p",auth:"a"}};

function browser(){
  const records = new Map<string,Response>();
  const cache = {
    async keys(){return [...records.keys()]},
    async put(key:string,data:Response){records.set(key,data)},
    async delete(key:string){return records.delete(key)},
    async match(key:string){return records.get(key)?.clone()}
  };
  const caches = {has:vi.fn(async()=>records.size>0),open:vi.fn(async()=>cache)};
  const device={toJSON:()=>({...subscription,expirationTime:null})};
  const manager={getSubscription:vi.fn(async()=>null),subscribe:vi.fn(async()=>device)};
  const serviceWorker={
    register:vi.fn(async()=>({active:{},pushManager:manager})),
    addEventListener:vi.fn(),
  };
  const fetch=vi.fn();
  const window={
    Notification:{permission:"default",requestPermission:vi.fn(async()=>"granted")},
    isSecureContext:true,PushManager:{},crypto:{randomUUID:()=>id},caches
  };
  const calendar={owner:()=>owner,credentials:()=>({owner,token:"private-session"})};
  const change=vi.fn();
  const create=vm.runInNewContext(read("astrowaves/web/intake-reminders.js")+"\ncreateIntakeReminders",{
    window,fetch,navigator:{serviceWorker},AbortController,setTimeout,clearTimeout,Response
  });
  const setup=()=>create(calendar,change);
  return {reminders:setup(),setup,fetch,window,records,manager,serviceWorker,calendar,caches,cache};
}

describe("Web reminders in setup",()=>{
  it("makes no prompt on entry and sends the time and delivery address only on request",async()=>{
    const {reminders,setup,fetch,window,serviceWorker,manager,records}=browser();
    await reminders.load();
    expect(reminders.capable()).toBe(true);
    expect(window.Notification.requestPermission).not.toHaveBeenCalled();
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    fetch.mockResolvedValueOnce(Response.json({publicKey}))
      .mockResolvedValueOnce(Response.json({id},{status:201}));
    const record=await reminders.schedule(pick,()=>true);
    expect(record).toMatchObject({...pick,owner,id});
    expect(window.Notification.requestPermission).toHaveBeenCalledTimes(1);
    expect(serviceWorker.register).toHaveBeenCalledWith("/waves/reminder-worker.js",
      expect.objectContaining({scope:"/waves/"}));
    expect(manager.subscribe).toHaveBeenCalledWith({userVisibleOnly:true,applicationServerKey:publicKey});
    expect(fetch.mock.calls.map(a=>a[0])).toEqual(["/api/push/vapid-key","/api/waves/reminders/"+id]);
    const put=fetch.mock.calls[1]![1];
    expect(put.method).toBe("PUT");
    expect(put.headers).toMatchObject({"x-session-token":"private-session","x-tester-id":owner});
    expect(JSON.parse(put.body)).toEqual({start,lead:10,subscription});
    expect(reminders.existing(start,pick.label)).toEqual(record);
    expect(reminders.existing(start,"Another goal")).toBeUndefined();
    const resumed=setup();
    fetch.mockResolvedValueOnce(Response.json({ids:[id]}));
    await resumed.load();
    expect(resumed.list()).toEqual([record]);
    fetch.mockResolvedValueOnce(new Response(null,{status:204}));
    expect(await resumed.cancel(id)).toBe(true);
    expect(fetch).toHaveBeenLastCalledWith("/api/waves/reminders/"+id,expect.objectContaining({method:"DELETE"}));
    expect(records.size).toBe(0);
    expect(resumed.list()).toEqual([]);
  });
  it("cannot schedule after permission is declined, a sheet closes, or the session changes",async()=>{
    const {reminders,fetch,window,calendar,records}=browser();
    window.Notification.requestPermission.mockResolvedValueOnce("denied");
    await expect(reminders.schedule(pick,()=>true)).rejects.toThrow("denied");
    expect(fetch).not.toHaveBeenCalled();
    fetch.mockImplementation(async()=>Response.json({publicKey}));
    await expect(reminders.schedule(pick,()=>false)).rejects.toThrow("expired");
    window.Notification.requestPermission.mockImplementationOnce(async()=>{
      calendar.credentials=()=>({owner:"other",token:"other"});return "granted";
    });
    await expect(reminders.schedule(pick,()=>true)).rejects.toThrow("expired");
    expect(fetch.mock.calls.every(a=>a[0]==="/api/push/vapid-key")).toBe(true);
    expect(records.size).toBe(0);
    window.Notification.permission="denied";
    expect(reminders.capable()).toBe(false);
  });
  it.each([true,false])("reconciles a lost reply without duplicating a reminder, with confirmation %s",async confirmed=>{
    const {reminders,fetch}=browser();
    fetch.mockResolvedValueOnce(Response.json({publicKey})).mockRejectedValueOnce(Error("interrupted"));
    if(confirmed)fetch.mockResolvedValueOnce(Response.json({ids:[id]}));
    else fetch.mockRejectedValueOnce(Error("offline"));
    const result=await reminders.schedule(pick,()=>true);
    expect(!!result.unconfirmed).toBe(!confirmed);
    expect(fetch.mock.calls.map(c=>c[1].method)).toEqual([undefined,"PUT","GET"]);
    expect(reminders.list()).toHaveLength(1);
    fetch.mockResolvedValueOnce(new Response(null,{status:404}));
    expect(await reminders.cancel(id)).toBe(false);
    expect(reminders.list()).toHaveLength(0);
  });
  it("shows the local wording only for a matching push and releases the record on delivery",async()=>{
    const {cache,caches,records}=browser();
    const handlers:Record<string,(e:any)=>void>={};
    const shown=vi.fn(),focus=vi.fn(),postMessage=vi.fn();
    const client={url:"https://compass.day/waves/#intake",focus,postMessage};
    const self={
      registration:{showNotification:shown},clients:{matchAll:async()=>[client],openWindow:vi.fn()},
      addEventListener:(type:string,fn:(event:any)=>void)=>{handlers[type]=fn}
    };
    vm.runInNewContext(read("static/waves/reminder-worker.js"),{self,caches,URL});
    const event=(name:string,data={})=>new Promise<void>(resolve=>{
      handlers[name]!({notification:{close(){}},data:{json:()=>data},waitUntil:resolve});
    });
    expect(Object.keys(handlers)).toEqual(["push","notificationclick"]);
    await cache.put("/waves/reminders/"+id,Response.json({...pick,id,owner}));
    await event("push",{id,start});
    expect(shown).toHaveBeenCalledWith("Astrowaves",expect.objectContaining({
      body:expect.stringContaining(pick.label),tag:"wave-"+id,timestamp:start}));
    expect(postMessage).toHaveBeenCalledWith({waveDelivered:id});
    expect(records.size).toBe(0);
    await event("notificationclick");
    expect(focus).toHaveBeenCalledOnce();
    await event("push",{id,start:Date.now()-61_000});
    expect(shown).toHaveBeenCalledOnce();
    await event("push",{id,start});
    expect(shown).toHaveBeenLastCalledWith("Astrowaves",expect.objectContaining({body:expect.stringContaining("Your wave")}));
  });
});
