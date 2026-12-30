import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { protocol, keys, makeLocal, model, sample, session, goal } from "./waves-sync-tools";

const scratch = process.env.TEST_DATABASE_URL;
const owners = ["obs_aw_"+randomUUID(),"obs_aw_"+randomUUID()];
let pool: typeof import("@workspace/db").pool;
let server: import("node:http").Server;
let base: string;
const auth: Record<string,string> = {};
async function request(path:string,body:any,token?:string,owner?:string) {
  const headers: Record<string,string> = {"content-type":"application/json"};
  if (token) headers.authorization="Bearer "+token;
  if (owner) { headers["x-tester-id"]=owner; headers["x-session-token"]=auth[owner] || "none"; }
  const r=await fetch(base+path,{method:"POST",headers,body:JSON.stringify(body)});
  const response=await r.json();
  if (!r.ok) throw Error(response.error);
  expect(r.headers.get("cache-control")).toContain("no-store");
  return response;
}
type Send = (s:string,b:any,t?:string,a?:boolean)=>Promise<any>;
function app(owner:string|null,record:any=sample()) {
  const local=makeLocal(record,owner);
  const api:Send=(s,b,t,a)=>request(s,b,t,a?local.owner()||undefined:undefined);
  const wrap:{send:Send}={send:api};
  const make=()=>protocol(model,keys,(...args:Parameters<Send>)=>wrap.send(...args),local);
  return {client:make(),make,local,api,wrap};
}
async function link(a:any,b:any) {
  const offer=await a.client.invite();
  const claim=await b.client.claim(offer.code,null);
  const peer=await a.client.checkInvite(offer);
  expect(peer.handshake.match).toBe(claim.handshake.match);
  await a.client.approve(offer,peer);
  return b.client.accept(await b.client.wait(claim));
}
describe.skipIf(!scratch)("Two devices, real HTTP and PostgreSQL",()=>{
  beforeAll(async()=>{
    vi.stubEnv("DATABASE_URL",scratch!);
    pool=(await import("@workspace/db")).pool;
    const {mintSessionFor}=await import("../artifacts/api-server/src/lib/accountAuth.js");
    for(const id of owners) {
      await pool.query("INSERT INTO tester_profiles(tester_id,recovery_code,claimed_at) VALUES ($1,$2,now())",[id,randomUUID()]);
      auth[id]=await mintSessionFor(id,"signup");
    }
    const express=(await import("../artifacts/api-server/node_modules/express/index.js" as any)).default;
    const app=express();
    app.set("trust proxy",1);
    app.use(express.json({limit:"2mb"}));
    app.use("/api",(await import("../artifacts/api-server/src/middlewares/session.js")).requireValidSession);
    app.use("/api/waves/sync",(await import("../artifacts/api-server/src/routes/waveSync.js")).default);
    server=app.listen(0,"127.0.0.1");
    if (!server.listening) await new Promise<void>((resolve,reject)=>{server.once("listening",resolve);server.once("error",reject);});
    base="http://127.0.0.1:"+(server.address() as AddressInfo).port+"/api/waves/sync/";
  });
  afterAll(async()=>{
    server?.close();
    if (pool) {
      await pool.query("DELETE FROM account_sessions WHERE tester_id=ANY($1)",[owners]);
      await pool.query("DELETE FROM tester_profiles WHERE tester_id=ANY($1)",[owners]);
    }
    vi.unstubAllEnvs();
  });
  it("requires a verified account, a one-use invitation, an approved key and explicit enrollment",async()=>{
    const a=app(owners[0]), b=app(null,model.empty());
    await expect(request("create",{})).rejects.toThrow("sign_in");
    await expect(request("account",{},undefined,"obs_unknown")).rejects.toThrow("sign_in");
    expect(await a.client.account()).toEqual({id:null});
    await a.client.create();
    const linkA=a.local.link();
    try {
      expect(await a.client.account()).toEqual({id:linkA.id});
      await expect(app(owners[0]).client.create()).rejects.toThrow("already_exists");
      expect(await app(owners[1]).client.account()).toEqual({id:null});
      await expect(app(owners[1]).client.erase(linkA.id)).rejects.toThrow("expired");
      const invite=await a.client.invite();
      expect(invite.code).toMatch(/^\d{8}$/);
      const claimant=await b.client.claim(invite.code,null);
      await expect(app(null).client.claim(invite.code,null)).rejects.toThrow("expired");
      expect(await b.client.wait(claimant)).toBeNull();
      await expect(request("pair/finish",{id:invite.id},claimant.token)).rejects.toThrow("expired");
      await expect(request("read",{revision:0},claimant.token)).rejects.toThrow("unlinked");
      const peer=await a.client.checkInvite(invite);
      await a.client.approve(invite,peer);
      await expect(a.client.approve(invite,peer)).rejects.toThrow("expired");
      const linkB=await b.client.wait(claimant);
      await b.client.accept(linkB);
      expect(b.local.state().birth).toEqual(a.local.state().birth);
      expect(b.local.state().done).toEqual(a.local.state().done);
      await expect(b.client.wait(claimant)).rejects.toThrow("expired");
      const raw=await pool.query("SELECT * FROM wave_sync_records WHERE id=$1",[linkA.id]);
      expect(JSON.stringify(raw.rows)).not.toContain(linkA.key);
      expect(JSON.stringify(raw.rows)).not.toMatch(/Austin|Venus|Walk to|2001-02/);
      const listing=await a.client.send(linkA,"devices");
      expect(listing.devices.length).toBe(2);
      const other=listing.devices.find((x:any)=>x.id!==listing.self);
      expect(JSON.stringify(listing)).not.toContain("token");
      await a.client.send(linkA,"revoke",{id:other.id},true);
      await expect(b.client.sync()).rejects.toThrow("unlinked");
      expect(b.local.state().done).toHaveLength(1);
    } finally {await a.client.erase(linkA.id);}
  });
  it("merges simultaneous offline saves, replays a dropped response and syncs notes and a chart correction in both directions",async()=>{
    const a=app(owners[0]),b=app(null,{...sample(),done:[session(2)]});
    await a.client.create();
    try {
      await link(a,b); await a.client.sync();
      expect(a.local.state().done).toHaveLength(2);
      a.local.state().done.push(session(3)); b.local.state().done.push(session(4));
      a.local.state().birth.utc="2001-02-04T16:30:00.000Z";
      b.local.state().done[0].reflection={answer:"yes",note:"Stay by the river",updatedAt:555,answeredAt:555};
      await Promise.all([a.client.sync(),b.client.sync()]);
      await Promise.all([a.make().sync(),b.make().sync()]);
      expect(a.local.state().done).toEqual(b.local.state().done);
      expect(a.local.state().done).toHaveLength(4);
      expect(a.local.state().done[0].reflection.note).toBe("Stay by the river");
      expect(a.local.state().birth.utc).toBe(b.local.state().birth.utc);
      b.local.state().done.push(session(5));
      b.wrap.send=async(...args)=>{const res=await b.api(...args); if(args[0]==="write")throw Error("offline");return res;};
      await expect(b.client.sync()).rejects.toThrow("offline");
      expect(b.local.state().done).toHaveLength(5);
      b.wrap.send=b.api;
      await b.make().sync();await a.client.sync();
      expect(a.local.state().done).toHaveLength(5);
      a.local.account(owners[1]);
      await expect(a.client.sync()).rejects.toThrow("account_changed");
      a.local.account(owners[0]);
      b.local.hold(true); a.local.state().done.push(session(6));
      await a.client.sync();
      await expect(b.client.sync()).rejects.toThrow("changed");
      expect(b.local.state().done).toHaveLength(5);
      b.local.hold(false);
      await b.client.sync();
      expect(b.local.state().done).toHaveLength(6);
    } finally {await a.client.erase(a.local.link().id);}
  });
  it("checks signed-in accounts before enrollment and can recover management from a paired browser",async()=>{
    const a=app(owners[0]),b=app(null),c=app(owners[1]),d=app(owners[0]);
    await a.client.create();
    try {
      const offer=await a.client.invite();
      await expect(c.client.claim(offer.code)).rejects.toThrow("wrong_account");
      expect(await a.client.checkInvite(offer)).toBeNull();
      const peer=await b.client.claim(offer.code);
      await a.client.approve(offer,await a.client.checkInvite(offer));
      await b.client.accept(await b.client.wait(peer));
      expect(b.local.link().primary).toBe(false);
      b.local.account(owners[1]);
      await expect(b.client.sync()).rejects.toThrow("account_changed");
      await expect(b.client.reconnect()).rejects.toThrow("wrong_account");
      expect(b.local.link().owner).toBeNull();
      b.local.account(owners[0]);
      await b.client.reconnect();
      expect(b.local.link().primary).toBe(true);
      await link(b,d);
      expect(d.local.link().primary).toBe(true);
      await d.client.send(d.local.link(),"leave");
      await expect(d.client.sync()).rejects.toThrow("unlinked");
      expect((await b.client.send(b.local.link(),"devices")).devices).toHaveLength(2);
    } finally {await a.client.erase(a.local.link().id);}
  });
  it("recovers from a dropped enrollment response without overwriting an existing record",async()=>{
    const a=app(owners[0]),b=app(null),c=app(owners[0],{...sample(),done:[]});
    a.wrap.send=async(...args)=>{const res=await a.api(...args);if(args[0]==="create")throw Error("offline");return res;};
    await expect(a.client.create()).rejects.toThrow("offline");
    const id=a.local.link().id;
    try {
      expect(a.local.link().starting).toBe("create");
      a.local.state().done.push(session(2));
      a.wrap.send=a.api;
      await a.make().sync();
      expect(a.local.link().starting).toBeUndefined();
      await expect(c.client.create()).rejects.toThrow("already_exists");
      expect(c.local.link()).toBeNull();
      b.wrap.send=async(...args)=>{const res=await b.api(...args);if(args[0]==="pair/finish")throw Error("offline");return res;};
      await expect(link(a,b)).rejects.toThrow("offline");
      b.wrap.send=b.api;
      await b.make().sync();
      expect(b.local.state().done).toEqual(a.local.state().done);
      expect(b.local.state().done).toHaveLength(2);
      expect((await a.client.send(a.local.link(),"devices")).devices).toHaveLength(2);
    } finally {await a.client.erase(id);}
  });
  it("surfaces a conflict and refuses a stale resolution if the other note has since changed",async()=>{
    const a=app(owners[0]),b=app(null);
    await a.client.create();
    try {
      await link(a,b);
      a.local.state().done[0].reflection={note:"Mac",updatedAt:500};
      b.local.state().done[0].reflection={note:"Phone",updatedAt:501};
      await a.client.sync();
      const clash=await b.client.sync();
      expect(clash.conflicts[0].kind).toBe("done");
      a.local.state().done[0].reflection={note:"A later draft",updatedAt:502};
      await a.client.sync();
      const choices={[clash.conflicts[0].token]:"remote"};
      const again=await b.client.sync({...clash,choices});
      expect(again.conflicts[0].remote.reflection.note).toBe("A later draft");
      expect(b.local.state().done[0].reflection.note).toBe("Phone");
      await b.client.sync({...again,choices});
      expect(b.local.state().done[0].reflection.note).toBe("A later draft");
      b.local.state().done=[];
      await b.client.sync();await a.client.sync();
      expect(a.local.state().done).toEqual([]);
    } finally {await a.client.erase(a.local.link().id);}
  });
  it("invalidates old or expired codes and removes all grants on account deletion",async()=>{
    const a=app(owners[1]),b=app(null), c=app(null);
    await a.client.create();
    const first=await a.client.invite(), next=await a.client.invite();
    await expect(b.client.claim(first.code)).rejects.toThrow("expired");
    await pool.query("UPDATE wave_sync_invites SET expires_at=now()-interval '1 minute' WHERE id=$1",[next.id]);
    await expect(b.client.claim(next.code)).rejects.toThrow("expired");
    await link(a,b);
    const invite=await a.client.invite();
    await a.client.cancel(invite);
    await expect(c.client.claim(invite.code)).rejects.toThrow("expired");
    await pool.query("DELETE FROM tester_profiles WHERE tester_id=$1",[owners[1]]);
    await expect(b.client.sync()).rejects.toThrow("unlinked");
    await expect(a.client.sync()).rejects.toThrow("unlinked");
    expect(b.local.state().goals[0].want).toBe(goal.want);
  });
});
