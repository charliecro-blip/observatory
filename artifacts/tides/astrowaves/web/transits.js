// Personal transits compare the moving sky with a fixed birth instant.
// This is an explanation layer. It never mutates the daily wave scores.
function personalTransits(Sky, P) {
  const day = 86400000, step = 15*60000, angles = [0,60,90,120,180];
  // Sampling intervals keep movement over a sample comfortably below the
  // full width of a pass. Only the displayed edges are solved to a minute.
  const motion = {
    Sun:[2, .75], Mercury:[2,.5], Venus:[2,.75], Mars:[2,1],
    Jupiter:[1,2], Saturn:[1,3], Uranus:[1,4], Neptune:[1,4], Pluto:[1,4]
  };
  const wrap = a => ((a%360)+540)%360-180;
  const error = (a,b,angle) => {
    const d = wrap(a-b);
    if (angle===0 || angle===180) return wrap(d-angle);
    return d - (d<0 ? -angle : angle);
  };
  const cache = new Map();
  let cachedDate, reports = new Map();
  function position(body,t) {
    const k = body+':'+t;
    if (!cache.has(k)) cache.set(k,Sky.eclon(body,new Date(t)));
    return cache.get(k);
  }
  function select(natal,act,timed) {
    return Object.entries(P.ACTS_PLANETS(act)).filter(([name,w])=>
      w>0 && Number.isFinite(natal[name]) && (name!=='Moon' || timed))
      .sort((a,b)=>b[1]-a[1]).map(([planet,weight])=>({planet,weight,degree:natal[planet]}));
  }
  function root(fn,a,b) {
    const side = fn(a)<=0;
    while (b-a>60000) {
      const m = Math.floor((a+b)/2);
      if ((fn(m)<=0)===side) a=m;
      else b=m;
    }
    return Math.round((a+b)/2);
  }
  function read(natal,act,timed,instant) {
    const now = +instant, key = Math.floor(now/step), today = Math.floor(now/day);
    if (today!==cachedDate) { cachedDate=today; cache.clear(); reports.clear(); }
    const anchors = select(natal,act,timed);
    const tag = JSON.stringify([key,anchors]);
    const memo = reports.get(tag);
    if (memo && now>=memo.from && now<memo.until) return memo.result;
    const horizon = now+30*day;
    const active = [], next = [];
    for (const [body,[orb,stride]] of Object.entries(motion)) {
      const sample = stride*day;
      const times = [now];
      for (let t=(Math.floor(now/sample)+1)*sample; t<horizon; t+=sample) times.push(t);
      times.push(horizon);
      const path = times.map(t=>position(body,t));
      for (const anchor of anchors) {
        for (const angle of angles) {
          const errors = path.map(v=>error(v,anchor.degree,angle));
          let best, inside = false;
          for (let i=0; i<times.length; i++) {
            const gap = Math.abs(errors[i]);
            if (gap>orb) { inside=false; continue; }
            if (!inside) {
              best = {...anchor,body,orb,angle,sample,at:times[i],gap,first:i,
                startPair:i ? [times[i-1],times[i]] : null, now:i===0};
              (i===0 ? active : next).push(best);
              inside = true;
            }
            if (i>best.first && errors[i-1]*errors[i]<=0 && !best.cross)
              best.cross = [times[i-1],times[i]];
            if (gap<best.gap) { best.gap=gap; best.at=times[i]; }
          }
        }
      }
    }
    function rank(x) {
      // The primary activity planet and the closest contacts come first.
      // Prefer a slower, sustained pass when two are otherwise comparable.
      const distance = Math.abs(error(position(x.body,now),x.degree,x.angle));
      return x.weight*3 + (1-distance/x.orb) + (x.orb===1 ? .36 : 0) + (x.angle===0 ? .15 : 0);
    }
    function detail(x) {
      const f = t => error(position(x.body,t),x.degree,x.angle);
      const edge = t => Math.abs(f(t))-x.orb;
      function boundary(direction) {
        let prev = x.now ? now : x.at;
        // Treat ongoing outer-planet passes honestly when they extend
        // beyond this view. Never label an arbitrary horizon as their end.
        const stop = now+direction*90*day;
        for (;;) {
          const t = direction===1 ? Math.min(stop,prev+x.sample) : Math.max(stop,prev-x.sample);
          if (edge(t)>0) return root(edge,Math.min(t,prev),Math.max(t,prev));
          if (t===stop) return null;
          prev=t;
        }
      }
      const from = x.startPair ? root(edge,...x.startPair) : boundary(-1);
      const until = boundary(1);
      const exact = x.cross ? root(f,...x.cross) : null;
      const at = x.now ? now : exact || x.at;
      return {body:x.body,planet:x.planet,degree:x.degree,weight:x.weight,angle:x.angle,orb:x.orb,now:x.now,
        from,until,exact,at,longitude:position(x.body,at),gap:Math.abs(f(at))};
    }
    active.sort((a,b)=>rank(b)-rank(a));
    next.sort((a,b)=>a.startPair[1]-b.startPair[1] || b.weight-a.weight);
    // Refine the leading candidates before sorting. Fast and slow bodies
    // use different sample steps and can enter in the opposite order.
    const current = active.slice(0,3).map(detail);
    const upcoming = [];
    for (const candidate of next) {
      if (upcoming.length>=3 && candidate.startPair[0]>upcoming[2].from) continue;
      upcoming.push(detail(candidate));
      upcoming.sort((a,b)=>a.from-b.from || b.weight-a.weight);
      if (upcoming.length>3) upcoming.pop();
    }
    const result = {anchors,current,upcoming};
    reports.set(tag,{result,from:now,until:Math.min((key+1)*step,...current.map(x=>x.until || Infinity),...upcoming.map(x=>x.from))});
    if (reports.size>36) reports.delete(reports.keys().next().value);
    return result;
  }
  return {read,select,error};
}
