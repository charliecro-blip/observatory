// Only the current picks are cached, in this walkthrough. Keep raw starts
// separate from the goal and offer fields the rest of the app attaches.
function createIntakeStarts(calendar){
  const entries=new Map();
  let worker,serial=0,localOnly=false;
  function stamp(q){
    return JSON.stringify([Math.ceil(+q.now/60000),+q.from,+q.to,q.lat,q.lon,q.tz,
      q.wake,q.sleep,q.act,q.minutes,q.natal,q.busy,calendar.revision()]);
  }
  function discard(want){
    const entry=entries.get(want);
    if(entry)clearTimeout(entry.timer);
    entries.delete(want);
  }
  function prune(){
    for(const want of entries.keys())if(!S.goals.some(gl=>gl.want===want))discard(want);
    if(!entries.size&&worker){worker.terminate();worker=null}
  }
  function read(q){
    prune();
    const key=stamp(q),hit=entries.get(q.want);
    if(hit?.key===key && hit.waves)return hit.waves;
    // The full view must still work if it opens before a preview finishes.
    discard(q.want);
    const {waves}=P.findWaves(q);
    entries.set(q.want,{key,waves});
    return waves;
  }
  function finish(entry,waves){
    if(entries.get(entry.q.want)!==entry)return;
    clearTimeout(entry.timer);
    entry.waves=waves;
    const done=entry.done;
    delete entry.done;
    done(waves);
  }
  function fallback(entry){
    // Browsers that block workers can still paint the checkmark first.
    clearTimeout(entry.timer);
    entry.timer=setTimeout(()=>{
      if(entries.get(entry.q.want)!==entry)return;
      let waves;
      try {waves=P.findWaves(entry.q).waves} catch {waves=null}
      finish(entry,waves);
    },0);
  }
  function offline(){
    localOnly=true;
    worker?.terminate();worker=null;
    for(const entry of entries.values())if(entry.done)fallback(entry);
  }
  function preview(q,done){
    prune();
    const key=stamp(q),hit=entries.get(q.want);
    if(hit?.key===key){
      if(hit.waves)return done(hit.waves);
      if(hit.done){hit.done=done;return}
    }
    discard(q.want);
    const entry={key,id:++serial,q,done};
    entries.set(q.want,entry);
    if(localOnly||typeof Worker==='undefined')return fallback(entry);
    try{
      if(!worker){
        const version=document.querySelector('meta[name="astrowaves-build"]')?.content.split(' ').pop();
        worker=new Worker('./intake-worker.js?v='+encodeURIComponent(version||''));
        worker.onerror=worker.onmessageerror=offline;
        worker.onmessage=({data:{id,result}})=>{
          const job=[...entries.values()].find(e=>e.id===id&&e.done);
          if(!job)return;
          if(!result)return fallback(job);
          finish(job,P.rankStarts(job.q,result).waves);
        };
      }
      entry.timer=setTimeout(offline,10000);
      worker.postMessage({id:entry.id,options:q});
    }catch{offline()}
  }
  return {read,preview,prune};
}
