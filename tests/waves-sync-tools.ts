import vm from "node:vm";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";

const root = join(__dirname,"../artifacts/tides");
export const read = (x:string) => readFileSync(join(root,x),"utf8");
export const code = (n:string) => read("astrowaves/web/"+n+".js");
const src = ["almanac","sync-record","device-crypto","sync-protocol"].map(code).join("\n");
export const {P,Sky,A,model,keys,protocol} = vm.runInThisContext(
  "(function(provider){\n"+read("static/waves/core.js")+"\n"+src+
  "\nconst P=StarswellPlan,A=createAlmanac(P,Sky);return {P,Sky,A,model:waveSyncRecord(P,A),keys:waveDeviceKeys(provider),protocol:waveSyncProtocol};})"
)(webcrypto);
export const chart = {date:"2001-02-04",time:"09:30",tz:"America/Chicago",utc:"2001-02-04T15:30:00.000Z",city:"Austin"};
export const goal = {want:"walk",label:"Walk to the library",flavor:null,times:2,per:"week"};
export const session = (i:number,label=goal.label) => {
  const at = new Date(Date.UTC(2026,11,i,16,19)).toISOString();
  return {want:"walk",label,at,how:"caught",wave:"walk:"+Date.parse(at),planet:"Venus",word:"Enjoy"};
};
export const sample = () => ({v:1,goals:[{...goal}],done:[session(1)],birth:{...chart},chartPaused:false});
export function makeLocal(initial:any, owner:string|null) {
  let state = structuredClone(initial), saved:any, busy = false;
  return {
    state:()=>state, owner:()=>owner, kind:owner ? "browser" : "phone",
    saveLink:(v:any)=>{saved=structuredClone(v);},link:()=>saved ? structuredClone(saved) : null,
    busy:()=>busy, forget:()=>{saved=null;},apply:(next:any)=>{state=model.apply(state,next);},
    account:(s:string|null)=>{owner=s;},hold: (v:boolean)=>{busy=v;}
  };
}
