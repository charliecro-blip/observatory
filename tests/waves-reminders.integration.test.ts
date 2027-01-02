import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";

const scratch = process.env.TEST_DATABASE_URL;
const owners = ["obs_wave_" + randomUUID(), "obs_wave_" + randomUUID()];
const auth: Record<string,string> = {};
let pool: typeof import("@workspace/db").pool;
let deliver: typeof import("../artifacts/api-server/src/lib/waveReminders").deliverNext;
let server: import("node:http").Server;
let base: string;
const minute = 60_000;
const start = Date.now() + 40 * minute;
const keys = { p256dh:Buffer.alloc(65,4).toString("base64url"), auth:Buffer.alloc(16,1).toString("base64url") };
const subscription = { endpoint: "https://fcm.googleapis.com/fcm/send/fixture", keys };
const alert = { start, lead:10, subscription };
const due = start - 10 * minute;

function request(method:string, id="", body?:any, owner=owners[0], token=auth[owner]) {
  const headers: Record<string,string> = {"content-type":"application/json"};
  if(owner) headers["x-tester-id"]=owner;
  if(token) headers["x-session-token"]=token;
  return fetch(base+id,{method,headers,body:JSON.stringify(body)});
}
async function ids(owner=owners[0]) {
  const r=await request("GET","",undefined,owner);
  expect(r.headers.get("cache-control")).toContain("no-store");
  return (await r.json()).ids;
}

// A real isolated database, the shipped HTTP gate and a fake push service.
// Never start the production timer or contact a notification provider.
describe.skipIf(!scratch)("One-time wave reminders",()=>{
  beforeAll(async()=>{
    vi.stubEnv("DATABASE_URL",scratch!);
    vi.stubEnv("VAPID_PUBLIC_KEY","fixture");
    vi.stubEnv("VAPID_PRIVATE_KEY","fixture");
    pool=(await import("@workspace/db")).pool;
    const {mintSessionFor}=await import("../artifacts/api-server/src/lib/accountAuth.js");
    deliver=(await import("../artifacts/api-server/src/lib/waveReminders.js")).deliverNext;
    for(const id of owners) {
      await pool.query("INSERT INTO tester_profiles(tester_id,recovery_code,claimed_at) VALUES ($1,$2,now())",[id,randomUUID()]);
      auth[id]=await mintSessionFor(id,"signup");
    }
    const express=(await import("../artifacts/api-server/node_modules/express/index.js" as any)).default;
    const app=express();
    app.use(express.json());
    app.use("/api",(await import("../artifacts/api-server/src/middlewares/session.js")).requireValidSession);
    app.use("/api/waves/reminders",(await import("../artifacts/api-server/src/routes/waveReminders.js")).default);
    server=app.listen(0,"127.0.0.1");
    if(!server.listening)await new Promise<void>((resolve,reject)=>{server.once("listening",resolve);server.once("error",reject)});
    base="http://127.0.0.1:"+(server.address() as AddressInfo).port+"/api/waves/reminders/";
  });
  afterEach(async()=>{
    if(pool)await pool.query("DELETE FROM wave_reminders WHERE tester_id=ANY($1)",[owners]);
  });
  afterAll(async()=>{
    server?.close();
    if(pool){
      await pool.query("DELETE FROM account_sessions WHERE tester_id=ANY($1)",[owners]);
      await pool.query("DELETE FROM tester_profiles WHERE tester_id=ANY($1)",[owners]);
      await pool.end();
    }
    vi.unstubAllEnvs();
  });
  it("requires an active session, a supported delivery endpoint and a future alert",async()=>{
    const id=randomUUID();
    expect((await request("PUT",id,alert,"","")).status).toBe(401);
    expect((await request("PUT",id,alert,owners[0],"invalid")).status).toBe(401);
    expect((await request("PUT","invalid",alert)).status).toBe(400);
    for(const bad of [{lead:-1},{lead:4},{start:Date.now()-100},{start:Date.now()+9*minute},
      {start:Date.now()+8*24*60*minute},{subscription:null},{subscription:{...subscription,keys:{...keys,auth:""}}},
      ...["http://example.org/x","https://127.0.0.1/a","https://web.push.apple.com.example.org/x",
        "https://a@web.push.apple.com/a","https://fcm.googleapis.com/other","https://99999.1111/a"].map(endpoint=>({subscription:{keys,endpoint}}))]){
      expect((await request("PUT",id,{...alert,...bad})).status).toBe(400);
    }
    expect(await ids()).toEqual([]);
  });
  it("isolates browsers and accounts, retries a save only once, and cancels without a delivery",async()=>{
    const id=randomUUID();
    expect((await request("PUT",id,alert)).status).toBe(201);
    expect((await request("PUT",id,alert)).status).toBe(200);
    expect((await request("PUT",id,{...alert,lead:0})).status).toBe(409);
    expect((await request("PUT",id,alert,owners[1])).status).toBe(409);
    expect(await ids(owners[1])).toEqual([]);
    expect((await request("DELETE",id,undefined,owners[1])).status).toBe(404);
    expect(await ids()).toEqual([id]);
    expect((await request("DELETE",id)).status).toBe(204);
    const send=vi.fn();
    await deliver(send,due);
    expect(send).not.toHaveBeenCalled();
    expect(await ids()).toEqual([]);
  });
  it("sends at the chosen minute, once across two workers, with no activity or chart",async()=>{
    const id=randomUUID();
    expect((await request("PUT",id,{...alert,title:"Private",birth:"Private"})).status).toBe(201);
    const send=vi.fn().mockResolvedValue({});
    expect(await deliver(send,due-1)).toBe(false);
    await Promise.all([deliver(send,due),deliver(send,due)]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(subscription,JSON.stringify({id,start}),
      expect.objectContaining({TTL:660,topic:id.replaceAll("-","")}));
    expect(await ids()).toEqual([]);
    const result=await pool.query("SELECT count(*) FROM push_subscriptions WHERE tester_id=ANY($1)",[owners]);
    expect(+result.rows[0].count).toBe(0);
  });
  it("retries a temporary outage, retires invalid devices and never sends an expired reminder",async()=>{
    const send=vi.fn().mockRejectedValueOnce({statusCode:503}).mockResolvedValueOnce({})
      .mockRejectedValueOnce({statusCode:410});
    const id=randomUUID();
    await request("PUT",id,alert);
    await deliver(send,due);
    expect(await ids()).toEqual([id]);
    expect(await deliver(send,due+9999)).toBe(false);
    await deliver(send,due+10000);
    expect(await ids()).toEqual([]);
    await request("PUT",randomUUID(),alert);
    await deliver(send,due);
    expect(await ids()).toEqual([]);
    await request("PUT",randomUUID(),alert);
    await deliver(send,start+minute);
    expect(send).toHaveBeenCalledTimes(3);
    expect(await ids()).toEqual([]);
  });
});
