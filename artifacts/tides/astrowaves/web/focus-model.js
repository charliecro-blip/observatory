// Keep the web experiment local to this page. No mutation of the shared
// planner, chart rules or a person's regular Astrowaves profile.
function intakePlanner(engine) {
  // Reuse the engine’s lunar timeline while comparing activities. The
  // engine checks its six-hour bucket and coordinates on every read.
  let timeline;
  const cache={read:()=>timeline,write:value=>{timeline=value}};
  const plan=options=>engine.plan({cache,...options});
  function findWaves(options) {
    return rankStarts(options,engine.findWaves({cache,...options}));
  }
  function rankStarts(options,result) {
    const act=engine.actFor(options.want,options.act);
    if(act!=='train-hard')return result;
    const weights=engine.ACTS_PLANETS(act);
    for(const r of result.waves){
      // Engine.findTimes awards two points for either matching hour.
      // Angular and lunar contacts already use the activity weights, so
      // change ONLY that hour's contribution, never a whole combined score.
      if(r.kind!=='hour' || !r.why.includes('Sun hour'))continue;
      r.score-=2*(1-weights.Sun);
      if(r.score<engine.HIGHLIGHT_MIN){r.highlight=false;r.tier='small'}
    }
    return result;
  }
  return {...engine,plan,findWaves,rankStarts};
}

// Use the timing engine's aspect windows and the same finder for the
// first wave, the weekly schedule and the rest of the web preview.
function weeklyFocusModel({P,Sky,Search,read}) {
  // Only everyday possibilities. An unknown person's chart cannot imply
  // a debt, a relationship problem, a medical need or a major decision.
  // The last column breaks a tie when two ideas share the birth planet.
  const catalogue = [
    ['first-draft','Write a first draft','pen',['Sun','Mercury','Neptune']],
    ['edit-revise','Rework a draft','pen',['Saturn','Pluto']],
    ['learn-skill','Practice a skill','book',['Jupiter','Mars','Uranus']],
    ['journal','Keep a journal','book',['Mercury','Neptune','Pluto']],
    ['call-family','Call someone close','cups',['Venus','Jupiter','Sun']],
    ['cook','Cook a meal','bowl',['Mars','Saturn','Uranus']],
    ['creative-practice','Make something','lyre',['Mercury','Uranus','Neptune']],
    ['gentle-movement','Take a walk','leaf',['Mars','Saturn','Pluto']],
    ['see-friends','Catch up with a friend','cups',['Venus','Sun','Jupiter']],
    ['train-hard','Make time to train','weight',['Sun','Jupiter','Mars']],
    ['endurance','Go for a run or a ride','trail',['Saturn','Uranus','Mercury']],
    ['repair','Fix something at home','tools',['Venus','Neptune','Pluto']],
    ['finish-polish','Finish a piece','pen',['Sun','Venus','Pluto']],
    ['deep-work','Work on one project','book',['Mars','Saturn','Mercury']],
    ['start-regimen','Try a new routine','trail',['Jupiter','Uranus','Neptune']],
    ['deep-rest','Leave time to rest','flower',['Saturn','Mars','Sun','Pluto']],
    ['meditate','Sit quietly','flower',['Uranus','Jupiter','Mercury','Venus','Neptune']],
    ['set-intention','Choose a goal','starburst',['Saturn','Mars','Sun','Uranus']],
    ['publish','Share a piece of work','pen',['Venus','Mercury','Jupiter','Pluto','Neptune']],
    ['host','Invite friends over','cups',['Sun','Jupiter','Venus','Mars','Uranus']],
    ['release','Let go of a habit','leaf',[]]
  ].map(([act,title,icon,visitors])=>{
    const profile=Search.profile(act);
    return {act,title,icon,visitors,profile,minutes:P.GOALS[profile.want].dur};
  });
  // A few everyday options with the same duration the finder will use.
  // They are prompts to choose from, with no implied transit or free time.
  const starters = [
    ['journal','What do you want to remember about today?'],
    ['call-family','Who would you call if you had half an hour to catch up?'],
    ['gentle-movement','Is there a walk you’ve been meaning to take?']
  ].map(([act,prompt])=>({...catalogue.find(x=>x.act===act),id:'starter/'+act,prompt}));
  const slow=new Set(['Jupiter','Saturn','Uranus','Neptune','Pluto']);
  const outer=new Set(['Uranus','Neptune','Pluto']);
  const dayMS=86400000;
  const stamp=x=>[x.body,x.planet,x.angle,Math.round((x.from || 0)/3600000)].join('/');
  const iso=(d,zone)=>Search.iso(new Date(d),zone);
  function dates(now,zone){
    return Array.from({length:7},(_,i)=>{
      const d=Sky.localAt(now,zone,24*i+12);
      return {d,key:iso(d,zone),start:Sky.localAt(now,zone,24*i),end:Sky.localAt(now,zone,24*i+24)};
    });
  }
  function ideas(natal,timed,now,zone){
    if(!natal) return [];
    const end=+Sky.localAt(now,zone,168);
    const byEvent=new Map();
    for (const idea of catalogue){
      const r=read(natal,idea.act,timed,+now);
      const weights=P.ACTS_PLANETS(idea.act);
      for(const x of [...r.current,...r.upcoming]){
        // The first visit should read the same way in You. Start from the
        // contacts shown there and require a strong link to the activity.
        if(!(weights[x.planet]>=.8) || !Number.isFinite(natal[x.planet])) continue;
        if(!timed && x.planet==='Moon') continue;
        if(outer.has(x.planet) && outer.has(x.body)) continue;
        if(!x.now && (!Number.isFinite(x.from) || x.from>=end || x.from<+now)) continue;
        if(x.until!=null && x.until<=+now) continue;
        if(x.gap>x.orb+.001 || !(x.orb>0)) continue;
        const id=stamp(x);
        const nearest=x.exact!=null && x.exact>=+now && x.exact<end;
        // Highlight an active pass, a close angle or a peak this week.
        // Slow contacts get a modest preference. We do not interpret
        // a transit as a forecast of success for a particular session.
        const soon=x.now?1:Math.max(0,1-(x.from-(+now))/(7*dayMS));
        const rank=(x.now?2:0)+.8*soon+(nearest?1:0)+
          (x.now?Math.max(0,1-x.gap/x.orb):0)+(slow.has(x.body) ? .55 : 0)+
          (x.angle===0 ? .2 : 0)+.4*weights[x.planet];
        const suitability=2*weights[x.planet]+(idea.visitors.includes(x.body) ? .7 : 0)+
          (idea.profile.want==='move' && (x.angle===90 || x.angle===180)?-.2:0);
        const rec={...idea,x,id,rank,suitability};
        if(!byEvent.has(id) || suitability>byEvent.get(id).suitability) byEvent.set(id,rec);
      }
    }
    const rows=[...byEvent.values()].sort((a,b)=>b.rank-a.rank || a.id.localeCompare(b.id));
    const chosen=[];
    // A single contact cannot supply several apparently independent reasons.
    for(const uniqueVisitor of [true,false]){
      for(const row of rows){
        if (chosen.length>=3) break;
        if (chosen.some(o=>o.x.planet===row.x.planet || o.profile.want===row.profile.want ||
             (uniqueVisitor && o.x.body===row.x.body))) continue;
        chosen.push(row);
      }
    }
    return chosen;
  }
  const bounds={
    any:[0,24],am:[0,12],pm:[12,17],eve:[17,24]
  };
  function schedule(input) {
    const {now,loc,goal,act,natal,wake,sleep,settings,busy=[],preferred=[]}=input;
    const {tz:zone}=loc;
    const days=dates(now,zone);
    const {count,minutes,period,enabled}=settings;
    if (!Number.isInteger(count) || count<1 || count>7 ||
        !Number.isInteger(minutes) || minutes<1 || minutes>240 || !Object.hasOwn(bounds,period))
      throw Error('Invalid week settings');
    const [a,b]=bounds[period], lower=Math.max(wake,a), upper=Math.min(sleep,b);
    const allowed=new Set(enabled);
    // Work on local civil days. Repeating a preference never generates a
    // weekday that has already passed, including at a change of clocks.
    for(let i=0;i<days.length;i++){
      const d=days[i];
      d.allowed=allowed.has(d.key);
      d.lo=+Sky.localAt(now,zone,24*i+lower);
      d.hi=+Sky.localAt(now,zone,24*i+upper);
      d.rows=[];
    }
    const length=minutes*60000;
    const nowCutoff=Math.ceil((+now+300000)/60000)*60000;
    const possible=days.filter(d=>d.allowed && Math.max(d.lo,nowCutoff)+length<=d.hi);
    const blocked=busy.filter(b=>!b.free && +b.end>+b.start);
    if(possible.length) {
      const q=P.findWaves({now,lat:loc.lat,lon:loc.lon,tz:zone,wake,sleep,
        want:goal.want,act,minutes,from:days[0].start,to:days[6].end,
        natal,busy:blocked,hours:[lower,upper]});
      const byDate=new Map(possible.map(d=>[d.key,d]));
      for(const row of q.waves){
        const d=byDate.get(iso(row.start,zone));
        const t=+row.start,until=+row.end;
        if(!d || !Number.isFinite(row.score) || t<nowCutoff || t<d.lo || until>d.hi ||
            until-t!==length || blocked.some(b=>+b.start<until && +b.end>t) ||
            d.rows.some(other=>+other.start===t)) continue;
        d.rows.push({...row,key:d.key});
      }
    }
    // Offer at most one start per day. Anyone can change the specific day
    // or minute before keeping a plan. Never fill a gap by relaxing filters.
    // Carry a hand-picked time forward only if it survived all filters.
    // Exact instants matter when the same wall time happens twice.
    const pinned=new Set(preferred.map(t=>+t));
    const order=(u,v)=>(Number(pinned.has(+v.start))-Number(pinned.has(+u.start))) ||
      (Number(!!u.warn?.length)-Number(!!v.warn?.length)) ||
      v.score-u.score || +u.start-+v.start;
    const best=days.flatMap(d=>d.rows.length?[d.rows.slice().sort(order)[0]]:[]).sort(order);
    const picks=best.slice(0,count).sort((a,b)=>+a.start-+b.start);
    return {days,picks,available:best.length,
      reason:!days.some(d=>d.allowed)?'days':!possible.length?'hours':!best.length?'no-wave':
        picks.length<count?'partial':''};
  }
  return {catalogue,starters,ideas,stamp,dates,schedule};
}
