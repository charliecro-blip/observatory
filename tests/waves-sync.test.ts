import { describe, it, expect } from "vitest";
import { keys, model, chart, session, sample, goal, A } from "./waves-sync-tools";

describe("The record shared by Astrowaves devices",()=>{
  it("selects only the requested data and preserves local device settings",()=>{
    const profile = {...sample(),loc:{lat:33,city:"Here"},stats:true,saved:["local.calendar"],sid:"private",
      goals:[{...goal,useTiming:A.key(goal),lead:45,words:{Mercury:"Local"},show:"all"}],
      done:[{...session(1),reflection:{note:"A quiet morning",answer:"yes",answeredAt:440,updatedAt:440},
        eventTitle:"Private event",secret:"session"}]};
    const value=model.project(profile);
    expect(JSON.stringify(value)).not.toMatch(/private|session|calendar|Here|Local|stats|lead|show|eventTitle/i);
    expect(value.done[0].reflection.note).toBe("A quiet morning");
    expect(value.goals[0].useTiming).toBeTruthy();
    const applied=model.apply(profile,value);
    expect(applied.goals[0]).toEqual(profile.goals[0]);
    expect(applied.stats).toBe(true);
    expect(applied.loc).toEqual(profile.loc);
    expect(applied.saved).toEqual(profile.saved);
  });
  it("unions first-time check-ins, later propagates undo and keeps independent edits to a note and a vote",()=>{
    const base=sample(), a=sample(), b=sample();
    a.done.push(session(2)); b.done.push(session(3));
    const first=model.merge(model.empty(),a,b);
    expect(first.conflicts).toEqual([]);
    expect(first.data.done).toHaveLength(3);
    const noSecond={...first.data,done:[session(1),session(3)]};
    expect(model.merge(first.data,noSecond,first.data).data.done).toEqual(noSecond.done);
    const left = {...base,done:[{...session(1),reflection:{note:"Before work",updatedAt:100}}]};
    const right = {...base,done:[{...session(1),reflection:{answer:"no",answeredAt:150,updatedAt:150}}]};
    const both=model.merge(base,left,right);
    expect(both.conflicts).toEqual([]);
    expect(both.data.done[0].reflection).toMatchObject({answer:"no",note:"Before work",answeredAt:150});
    expect(model.merge(base,right,left).data).toEqual(both.data);
  });
  it("recognizes a legacy phone session imported on the web without losing its new metadata or note",()=>{
    const phone=model.project(sample());
    const input={...session(1),timingAct:"gentle-movement",recordedZone:"America/Chicago",
      reflection:{note:"The early walk helped",updatedAt:29},actualAt:"2026-12-01T16:18:00Z"};
    const browser=model.project({...sample(),done:[input]});
    for(const pair of [[browser,phone],[phone,browser]]) {
      const {data,conflicts}=model.merge(model.empty(),...pair);
      expect(conflicts).toEqual([]);
      expect(data.done).toEqual([input]);
      expect(model.merge(data,data,data).data).toEqual(data);
    }
    const relinked=model.project({...sample(),done:[{...input,linkedTiming:A.key(goal)}]});
    expect(model.merge(model.empty(),phone,relinked).conflicts).toHaveLength(1);
    expect(model.merge(browser,phone,browser).data.done).toEqual(phone.done);
  });
  it("asks before replacing charts, overwriting a changed note, or deleting an edited entry",()=>{
    const x=sample(), y=sample();
    const withNote=(s:any,n:string)=>({...s,done:[{...session(1),reflection:{note:n,updatedAt:100}}]});
    y.birth={...chart,time:"11:00",utc:"2001-02-04T17:00:00.000Z"};
    const left=withNote(x,"Earlier"),right=withNote(y,"Later");
    const first=model.merge(model.empty(),left,right);
    expect(first.conflicts.map((v:any)=>v.kind)).toEqual(["birth","done"]);
    const decisions=Object.fromEntries(first.conflicts.map((v:any)=>[v.token,v.kind==="done"?"local":"remote"]));
    const accepted=model.merge(model.empty(),left,right,decisions);
    expect(accepted.conflicts).toEqual([]);
    expect(accepted.data.birth).toEqual(y.birth);
    expect(accepted.data.done[0].reflection.note).toBe("Earlier");
    expect(model.merge(x,{...x,done:[]},left).conflicts[0].kind).toBe("done");
  });
  it("removes a reminder for a replaced placement but leaves the words and other reminders alone",()=>{
    const d={...session(1),reflection:{note:"Listen first",recall:"chart",contact:{planet:"Moon",angle:"rise"},updatedAt:77}};
    const left={...sample(),done:[d]}, right={...sample(),birth:{...chart,utc:"2001-02-05T12:00:00Z"},done:[]};
    const result=model.merge(model.empty(),left,right,{"birth/chart":"remote"});
    expect(result.data.done[0].reflection).toEqual({note:"Listen first",updatedAt:77});
    expect(left.done[0]).toEqual(d);
  });
  it("refuses partial, duplicate or incompatible input rather than losing a local entry",()=>{
    expect(()=>model.receive({...sample(),v:2})).toThrow("format");
    expect(()=>model.project({...sample(),done:[session(1),session(1)]})).toThrow("format");
    expect(()=>model.project({...sample(),done:[{...session(1),at:"x"}]})).toThrow("format");
    expect(()=>model.project({...sample(),done:[{...session(1),reflection:{recall:"chart"}}]})).toThrow("format");
  });
});
describe("Pairing through Web Crypto",()=>{
  it("requires the paired key and authenticates the record id and version",async()=>{
    const a=await keys.offer(), b=await keys.offer(), start=keys.fresh();
    const x=await keys.handshake(a,b.publicKey,"invitation",start.id);
    const y=await keys.handshake(b,a.publicKey,"invitation",start.id);
    expect(x.match).toMatch(/^\d{6}$/);
    expect(y.match).toBe(x.match);
    const box=await x.wrap(start.key);
    const key=await y.unwrap(box);
    expect(key).toBe(start.key);
    const value={...sample(),done:[{...session(1),reflection:{note:"星 🌊"}}]};
    const sealed=await keys.encrypt(start,1,value);
    expect(await keys.decrypt({key,id:start.id},1,sealed)).toEqual(value);
    expect(sealed).not.toMatch(/library|Austin|2001-02/);
    expect(await keys.encrypt(start,1,value)).not.toBe(sealed);
    await expect(keys.decrypt(start,2,sealed)).rejects.toThrow();
    await expect(keys.decrypt({...start,id:keys.fresh().id},1,sealed)).rejects.toThrow();
    await expect(keys.decrypt({...start,key:keys.fresh().key},1,sealed)).rejects.toThrow();
  });
});
