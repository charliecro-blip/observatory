// Each marker is a real start. Keep the curve local to those starts, with
// a flat baseline in empty stretches. Two starts a few minutes apart can
// share a crest without a vertical stroke between their different scores.
function intakeCurve(list,from,to,compact=false) {
  const width=328, base=89;
  const peak=Math.max(3,...list.map(r=>r.score));
  const points=list.map(r=>({
    x:Math.max(0,Math.min(width,width*(+r.start-from)/(to-from))),
    height:14+55*Math.max(0,r.score)/peak
  }));
  const crests=[];
  for(const p of [...points].sort((a,b)=>b.height-a.height)){
    if(crests.some(c=>Math.abs(c.x-p.x)<10))continue;
    crests.push(p);
  }
  crests.sort((a,b)=>a.x-b.x);
  const reach=Math.min(62,Math.max(16,width*65*60000/(to-from)));
  const anchors=[];
  const flat=x=>anchors.push({x,height:0});
  const edge=crests[0].x-reach;
  if(edge>0)flat(0);
  flat(edge);
  crests.forEach((p,i)=>{
    if(i){
      const last=crests[i-1], gap=p.x-last.x;
      if(gap>=reach*2){
        flat(last.x+reach);
        flat(p.x-reach);
      }else{
        // A wider gap between starts leaves a deeper valley. Limit the
        // drop between close neighbors so the line never forms a spike.
        const depth=Math.max(0,(gap-10)/(2*reach-10));
        const low=Math.min(last.height,p.height);
        anchors.push({x:(last.x+p.x)/2,height:low*(1-Math.sin(depth*Math.PI/2))});
      }
    }
    anchors.push(p);
  });
  const end=crests.at(-1).x+reach;
  flat(end);
  if(end<width)flat(width);
  const n=v=>Number(v.toFixed(2));
  function line(k){
    let d='M'+n(16+anchors[0].x)+' '+base;
    for(let j=1;j<anchors.length;j++){
      const prev=anchors[j-1], p=anchors[j],mid=n(16+(prev.x+p.x)/2);
      const y=n(base-p.height*k);
      d+=' C'+mid+' '+n(base-prev.height*k)+' '+mid+' '+y+' '+n(16+p.x)+' '+y;
    }
    return d;
  }
  const layers=compact?[.48,1]:[.16,.31,.47,.65,.82,1];
  const stroke=k=>compact?(k===1?8:5):(k===1?2.75:1.3);
  const svg=`<path fill="currentColor" fill-opacity=".09" d="${line(1)}Z"/>
    ${layers.map(k=>`<path d="${line(k)}" fill="none" stroke="currentColor" stroke-width="${stroke(k)}" opacity="${k===1?1:.13+k*.46}"/>`).join('')}
    ${compact?'':points.map((p,i)=>`<circle cx="${n(16+p.x)}" cy="${n(base-p.height)}" r="${list[i].highlight?3.4:2.2}" stroke="currentColor" stroke-width="1.4" fill="var(--bg)"/>`).join('')}`;
  return {points,svg};
}
