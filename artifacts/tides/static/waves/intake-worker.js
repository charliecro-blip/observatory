// Run the same local finder as the full wave, off the input thread.
// The version query matches the core loaded by the hosted page.
importScripts('./core.js'+self.location.search);
let timeline;
const cache={read:()=>timeline,write:value=>{timeline=value}};
self.onmessage=({data:{id,options}})=>{
  try {
    const result=self.StarswellPlan.findWaves({...options,cache});
    self.postMessage({id,result});
  } catch {
    self.postMessage({id,result:null});
  }
};
