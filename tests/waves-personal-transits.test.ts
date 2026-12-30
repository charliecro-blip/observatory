import { describe, expect, it } from "vitest";
import vm from "node:vm";
import { read,code } from "./waves-sync-tools";

const {personalTransits,activityPrompt,Sky,P,WaveChart,RULES} = vm.runInThisContext(
  "(function(){\n"+read("static/waves/core.js")+"\n"+code("transits")+"\n"+code("you-prompts")+
  "\nreturn {personalTransits,activityPrompt,Sky,P:StarswellPlan,WaveChart,RULES};})()"
);
const day=86400000;
const at=Date.parse("2026-12-30T01:00:00.000Z");
const T=personalTransits(Sky,P);
const chart=Object.freeze(P.natalPositions("1990-10-26T15:22:00Z"));
const reading=(act:string,timed=true)=>T.read(chart,act,timed,at);
const movements=(x:any)=>[...x.current,...x.upcoming];
function synthetic(f:(t:number)=>number) {
  // The Sun moves along the path specified in degrees. The other bodies
  // never reach any of the five tested aspects to this birth degree.
  return personalTransits({eclon:(body:string,d:Date)=>body==="Sun"?(f((+d-at)/day)+360)%360:42},
    {ACTS_PLANETS:()=>({Mercury:1})});
}
describe("An activity and its personal transits",()=>{
  it("uses the existing weights and interprets every saved activity, including custom profiles",()=>{
    expect(RULES.acts.length).toBeGreaterThan(50);
    for (const {key} of RULES.acts) {
      const weights=P.ACTS_PLANETS(key);
      const anchors=T.select(chart,key,true);
      expect(anchors.length).toBeGreaterThan(0);
      for (const a of anchors) {
        expect(a.weight).toBe(weights[a.planet]);
        expect(a.degree).toBe((chart as any)[a.planet]);
        expect(WaveChart.connection(key,a.planet)).toContain("Astrowaves links");
      }
      const prompts=[0,60,90,120,180].map(angle=>activityPrompt(key,angle));
      expect(prompts.every(s=>s.length>14)).toBe(true);
      expect(new Set(prompts).size).toBe(5);
    }
    expect(activityPrompt("not-an-activity",90)).toBe("");
  });
  it("recomputes the links for different goals and excludes an uncertain natal Moon",()=>{
    const names=(r:any)=>r.anchors.map((x:any)=>x.planet);
    expect(names(reading("first-draft"))).toEqual(["Mercury","Moon"]);
    expect(names(reading("first-draft",false))).toEqual(["Mercury"]);
    expect(names(reading("edit-revise"))).toEqual(["Mercury","Saturn"]);
    expect(names(reading("train-hard"))).toEqual(["Mars","Sun"]);
    expect(names(reading("endurance"))).toEqual(["Mars","Saturn"]);
    expect(movements(reading("journal",false)).every(x=>x.planet!=="Moon")).toBe(true);
    expect(reading("first-draft").current).toHaveLength(1);
    expect(reading("train-hard").current).toEqual([]);
  });
  it("measures boundaries and exact angles against the bundled ephemeris, including across the new year",()=>{
    let exact=0, count=0;
    for (const key of ["first-draft","train-hard","deep-work","creative-practice","deep-rest","publish","journal"]) {
      const r=reading(key);
      expect(r.upcoming.map((x:any)=>x.from)).toEqual(r.upcoming.map((x:any)=>x.from).sort((a:number,b:number)=>a-b));
      for (const x of movements(r)) {
        const gap=(t:number)=>Math.abs(T.error(Sky.eclon(x.body,new Date(t)),x.degree,x.angle));
        expect(x.degree).toBe((chart as any)[x.planet]);
        expect(x.now).toBe(gap(at)<=x.orb && (x.from==null || x.from<=at));
        expect(gap(x.at)).toBeLessThanOrEqual(x.orb+.001);
        if (x.from!==null) expect(Math.abs(gap(x.from)-x.orb)).toBeLessThan(.001);
        if (x.until!==null) expect(Math.abs(gap(x.until)-x.orb)).toBeLessThan(.001);
        if (x.exact!==null) { expect(gap(x.exact)).toBeLessThan(.001); exact++; }
        if (!x.now) { expect(x.from).toBeGreaterThan(at); expect(x.from).toBeLessThanOrEqual(at+30*day); }
        count++;
      }
    }
    expect(count).toBeGreaterThan(14);
    expect(exact).toBeGreaterThan(5);
  });
  it("finds a pass at the degree wrap, with no discontinuity at opposition",()=>{
    expect(T.error(359,1,0)).toBe(-2);
    expect(T.error(1,359,0)).toBe(2);
    expect(T.error(359,179,180)).toBe(0);
    expect(T.error(59,359,60)).toBe(0);
    expect(T.error(299,359,60)).toBe(0);
    const r=synthetic(t=>t-4).read({Mercury:0},"write",true,at);
    const sun=r.upcoming[0];
    expect(sun.angle).toBe(0);
    for(const [edge,days] of [["from",2],["exact",4],["until",6]] as const)
      expect(Math.abs(sun[edge]-at-days*day)).toBeLessThan(60000);
  });
  it("distinguishes repeated passes and an approach that reverses without reaching exact",()=>{
    const twice=synthetic(t=>4*Math.cos((t-5)*Math.PI/10)).read({Mercury:0},"write",true,at);
    expect(twice.current.length).toBe(1);
    expect(twice.upcoming.length).toBeGreaterThan(1);
    expect(twice.upcoming[0].from).toBeGreaterThan(twice.current[0].until);
    const near=synthetic(t=>1.5+Math.min(5,(t-4)**2*.1)).read({Mercury:0},"write",true,at);
    expect(near.upcoming[0].exact).toBeNull();
    expect(near.upcoming[0].gap).toBeGreaterThanOrEqual(1.5);
  });
  it("returns an honest gap for a quiet month and no invented boundary for an ongoing transit",()=>{
    const quiet=synthetic(()=>31).read({Mercury:0},"write",true,at);
    expect(movements(quiet)).toEqual([]);
    const lasting=synthetic(()=>.7).read({Mercury:0},"write",true,at);
    expect(lasting.current[0]).toMatchObject({from:null,until:null,exact:null});
  });
  it("refreshes an active reading when its boundary passes between two opens",()=>{
    const close=synthetic(t=>1.996+t);
    expect(close.read({Mercury:0},"write",true,at).current).toHaveLength(1);
    expect(close.read({Mercury:0},"write",true,at+9*60000).current).toHaveLength(0);
  });
});
