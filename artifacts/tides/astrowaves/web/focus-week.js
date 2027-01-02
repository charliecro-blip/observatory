// The exact starts you choose live only in this tab. They do not write
// anything to the calendar, the real profile or the synced Almanac.
function createFocusWeek({model,art,currentWave,calendar,selection}){
  const kept=new Map();
  const starts=createIntakeStarts(calendar);
  let draft=null;
  const textDate=dt=>parts(dt,{weekday:'short',month:'short',day:'numeric'});
  const number=n=>n+' '+(n===1?'time':'times');
  const choose=(a,b)=>a===b?' selected':'';
  const periodNames={any:'Any time',am:'Morning',pm:'Afternoon',eve:'Evening'};
  const gate=gl=>JSON.stringify([gl.want,actOf(gl),S.loc,S.birth?.utc,S.chartPaused,S.wake,S.sleep]);
  function apply(week){
    if(week)kept.set(week.goal.want,week);
    else kept.delete(draft.goal.want);
    PLAN=null;
  }
  // Keep the user's original choices separate from the currently usable
  // subset. A temporary calendar filter should never rewrite the draft.
  function validate(){
    let changed=false;
    for(const [want,item] of kept){
      const current=S.goals.find(g=>gate(g)===item.gate);
      if(!current || !item.picks.some(p=>+p.end>Date.now())){
        kept.delete(want);PLAN=null;
        if(!current && S.goals.some(g=>g.want===want))changed=true;
        continue;
      }
      item.goal=current;
    }
    if(changed)toast('Your settings changed. Check your week to choose new times.');
  }
  function originals(){
    validate();
    return calendar.pending()?[]:[...kept.values()];
  }
  function conflict(p){
    return BUSY.some(b=>!b.free&&+b.start<+p.end&&+b.end>+p.start);
  }
  function savedWeeks(){
    return originals().map(plan=>({...plan,picks:plan.picks.filter(r=>!conflict(r))})).filter(plan=>plan.picks.length);
  }
  function saved(gl){
    return savedWeeks().find(plan=>plan.goal.want===gl?.want);
  }
  function conflicts(){
    const items=originals().map(s=>({...s,picks:s.picks.filter(conflict)})).filter(s=>s.picks.length);
    const n=items.reduce((sum,s)=>sum+s.picks.length,0);
    if(!n)return '';
    return `<details class="fw-conflicts"><summary>${n===1?'1 time you kept overlaps':n+' times you kept overlap'} your calendar</summary>
      <p>These times will show up again if the conflicts clear. You can also choose new times below.</p>
      ${items.map(s=>`<div class="fw-blocked"><strong>${esc(goalName(s.goal))}</strong>
        ${s.picks.map(row=>`<span>${esc(textDate(row.start))} · ${esc(range(row.start,row.end))}</span>`).join('')}
        <button class="ff-text" data-fw="open" data-key="${esc(s.goal.want)}" type="button">Edit schedule</button></div>`).join('')}
    </details>`;
  }
  // Reserve the full interval of each kept session, even if a temporary
  // all-day filter is hiding one end of it. Never alter the calendar feed.
  function busyFor(gl){
    const others=originals().filter(s=>s.goal.want!==gl.want);
    return BUSY.concat(others.flatMap(s=>s.picks.map(r=>({start:r.start,end:r.end,free:false}))));
  }
  function available(start,end){
    for(const item of kept.values()){
      if(item.picks.some(r=>+r.start<+end&&+r.end>+start))return false;
    }
    return true;
  }
  // Use the exact scored starts in the finder. The legacy daily short list
  // merges hours, rounds scores and drops many smaller crossings. Mixing
  // the two scales made the first pick sit below a different crest.
  function query(gl,minutes){
    const now=new Date();
    return {...findContext(),now,lat:S.loc.lat,lon:S.loc.lon,want:gl.want,act:actOf(gl),minutes,
      from:atHour(now,0),to:atHour(now,168),hours:[S.wake,S.sleep],natal:natal(),
      busy:busyFor(gl).map(({start,end,free})=>({start,end,free}))};
  }
  // Both sizes of wave use this one goal. Opening the full plot shouldn't
  // also compute the rest of Today, the week and the alternate activities.
  function setupGoal(gl){
    return {...P.GOALS[gl.want],mine:gl,want:gl.want,act:actOf(gl),minor:[],spans:[],windows:[]};
  }
  function current(gl){
    const pg=setupGoal(gl);
    project(pg);
    return pg;
  }
  function preview(gl,done){
    const pg=setupGoal(gl);
    if(saved(gl)){project(pg);done(pg);return}
    starts.preview(query(gl,pg.dur),rows=>{
      if(!rows){done(null);return}
      populate(pg,rows);
      done(pg);
    });
  }
  function project(pg){
    const schedule=saved(pg.mine);
    if(schedule){
      pg.inWeek=true;
      pg.dur=schedule.settings.minutes;
      pg.windows=schedule.picks.map(r=>({...r,at:+r.peak===+r.start?r.start:null,inWeek:true}));
      return;
    }
    if(pg.mine.precision && pg.mine.precision!=='moment')return;
    populate(pg,starts.read(query(pg.mine,pg.dur)));
  }
  function populate(pg,rows){
    const byDate=new Map();
    for(const start of rows){
      if(!calendar.covers(start.start,start.end))continue;
      const row={...start};
      row.at=+row.start===+row.peak?row.start:null;
      row.word=P.WORD[row.planet];
      const key=ymd(row.start);
      if(!byDate.has(key))byDate.set(key,[]);
      byDate.get(key).push(row);
    }
    pg.starts=byDate;
    // Leave all starts on the interactive plot, but keep Today compact.
    // Retain the top start even on days with no engine highlights.
    pg.windows=[...byDate.values()].flatMap(rows=>{
      const best=bestOf(rows);
      return rows.filter(r=>r===best || r.highlight);
    });
    pg.best=bestOf(pg.windows);
    pg.minor=pg.minor.filter(m=>!pg.windows.some(w=>+w.start===Math.floor(+m.at/60000)*60000));
  }
  function invitation(){
    return `<button type="button" data-fw="open" class="ff-weeklink">${art.time}<span>Fit this into my week</span>${art.arrow}</button>`;
  }
  function open(skipWave=false,want){
    const gl=S.goals.find(g=>g.want===(want||(S.onboarded?WEEK_GOAL:''))) || selection.active();
    if(!gl||!S.loc)return;
    const previous=originals().find(s=>s.goal.want===gl.want);
    const days=model.dates(new Date(),tz());
    const time=!skipWave && !S.onboarded && currentWave()?.goal?.want===gl.want ? currentWave().start : null;
    const prior=previous?.picks.map(r=>[r.key,+r.start]) || (time?[[WaveSearch.iso(time,tz()),+time]]:[]);
    draft={goal:gl,gate:gate(gl),settings:previous?{...previous.settings,enabled:[...previous.settings.enabled]}:
      {count:2,minutes:P.GOALS[gl.want].dur,period:'any',enabled:days.map(d=>d.key)},
      picks:[],byDay:new Map(prior)};
    edit();
  }
  function edit(){
    const cfg=draft.settings, dates=model.dates(new Date(),tz());
    const days=dates.map(d=>`<button type="button" aria-pressed="${cfg.enabled.includes(d.key)}" aria-label="${esc(textDate(d.d))}" data-fw="day" data-key="${d.key}"><span>${esc(parts(d.d,{weekday:'short'}))}</span><strong>${esc(parts(d.d,{day:'numeric'}))}</strong></button>`).join('');
    const lengths=[...new Set([15,30,45,60,90,120,cfg.minutes])].sort((a,b)=>a-b);
    const others=savedWeeks().filter(w=>w.goal.want!==draft.goal.want);
    const blocks=Object.entries(periodNames).map(([key,label])=>`<button type="button" data-fw="period" data-key="${key}" aria-pressed="${key===cfg.period}">${label}</button>`).join('');
    sheet(`<div class="fv fw" data-week-page="edit">
      <h2>Plan my week</h2><p class="fw-name">${esc(goalName(draft.goal))} · ${esc(S.loc.city)}</p>
      <div class="fw-pair">
        <label>How often<select id="fw-count">${Array.from({length:7},(_,i)=>`<option value="${i+1}"${choose(i+1,cfg.count)}>${number(i+1)}</option>`).join('')}</select></label>
        <label>How long<select id="fw-mins">${lengths.map(m=>`<option value="${m}"${choose(m,cfg.minutes)}>${m} minutes</option>`).join('')}</select></label>
      </div>
      <fieldset><legend>Which days work?</legend><div class="fw-days">${days}</div></fieldset>
      <fieldset><legend>Time of day</legend><div class="fw-period">${blocks}</div></fieldset>
      ${others.length?`<p class="small">We’ll leave room for ${others.map(w=>'“'+esc(goalName(w.goal))+'”').join(' and ')} at the times you kept.</p>`:''}
      ${calendar.panel()}
      <p class="small" id="fw-feedback" role="status">${esc(feedback())}</p>
      <button type="button" class="fv-cta" data-fw="see" ${cfg.enabled.length&&!calendar.pending()?'':'disabled'}>Show me times ${art.arrow}</button>
      ${kept.has(draft.goal.want)?'<button type="button" class="fv-link" data-fw="clear">Remove this schedule</button>':''}
      </div>`);
  }
  function feedback(){
    const cfg=draft.settings,n=cfg.enabled.length;
    if(!n)return 'Choose at least one day.';
    if(n<cfg.count)return 'With one session per day, we can suggest up to '+number(n)+'.';
    const q={any:[S.wake,S.sleep],am:[S.wake,Math.min(12,S.sleep)],pm:[Math.max(12,S.wake),Math.min(17,S.sleep)],eve:[Math.max(17,S.wake),Math.min(24,S.sleep)]}[cfg.period];
    return (q[1]-q[0])*60<cfg.minutes?'A full session won’t fit in those hours. Try another time of day.':
      'We’ll look between '+hhmm(q[0])+' and '+hhmm(q[1]%24)+' on the days you choose.';
  }
  function sync(){
    const cfg=draft.settings;
    cfg.count=+document.getElementById('fw-count').value;
    cfg.minutes=+document.getElementById('fw-mins').value;
    document.getElementById('fw-feedback').textContent=feedback();
    layer.querySelector('[data-fw="see"]').disabled=!cfg.enabled.length || calendar.pending();
  }
  function collect(){
    const {goal,settings,byDay}=draft;
    const plan=model.schedule({now:new Date(),loc:S.loc,goal,act:actOf(goal),natal:natal(),preferred:[...byDay.values()],
      wake:S.wake,sleep:S.sleep,settings,busy:busyFor(goal)});
    draft.picks=plan.picks;
    draft.plan=plan;
  }
  function showRow(row){
    const options=draft.plan.days.find(d=>d.key===row.key).rows;
    const date=textDate(row.start);
    const caution=row.warn?.includes('void Moon')?'Allow time for preparation before a final decision.':row.warn?.includes('close to bedtime')?'This runs close to bedtime.':'';
    const newTime=draft.replaced===row.key?' <em>New time</em>':'';
    const label=esc(range(row.start,row.end));
    return `<div><strong>${esc(date)}</strong>${newTime}
      ${caution?`<small>${esc(caution)}</small>`:''}</div>
      ${options.length===1?`<span>${label}</span>`:
        `<button type="button" data-fw="swap" class="fw-swap" data-key="${row.key}" aria-label="Change ${esc(date)}, ${label}">${label} ${art.arrow}</button>`}`;
  }
  function swap(key){
    const row=draft.picks.find(r=>r.key===key);
    const choices=draft.plan.days.find(d=>d.key===key)?.rows;
    if(!row || !choices?.length)return;
    const options=choices.slice().sort((a,b)=>a.start-b.start);
    sheet(`<div class="fv fw" data-week-page="swap"><h2>${esc(textDate(row.start))}</h2>
      <p class="fw-name">${esc(goalName(draft.goal))} · ${draft.settings.minutes} min · ${esc(S.loc.city)}</p>
      <div class="fw-times" role="group" aria-label="Available times">
        ${options.map(o=>`<button type="button" data-fw="use" data-key="${key}" data-instant="${+o.start}" aria-pressed="${+row.start===+o.start}">
          ${esc(range(o.start,o.end))}${+row.start===+o.start?art.check:''}</button>`).join('')}
      </div>
      <button type="button" class="fv-link" data-fw="back" data-key="${key}">Keep my original time</button>
    </div>`);
    const current=layer.querySelector('.fw-times [aria-pressed="true"]');
    current?.focus({preventScroll:true});
    if(current?.getBoundingClientRect().bottom>window.innerHeight-40)current.scrollIntoView({block:'center'});
  }
  function resume(key){
    review();
    layer.querySelector('[data-fw="swap"][data-key="'+key+'"]')?.focus();
  }
  function reason(){
    switch(draft.plan.reason){
      case 'days':return 'Choose a day to see times.';
      case 'hours':return 'Try a shorter session or another day to fit the time you have left.';
      case 'partial':{
        const cfg=draft.settings;
        const n=draft.plan.available;
        const place=cfg.enabled.length<cfg.count?'on the days you chose':calendar.checked()?'around your calendar':'in the hours left this week';
        return n+' of '+cfg.count+' sessions fit '+place+'.';
      }
      case 'no-wave':return calendar.closed()?'':calendar.checked()?'No full session fits around your plans in those hours. Try another day or a shorter session.':'A shorter session or a different day may leave room for a wave.';
      default:return '';
    }
  }
  function update(){
    const page=layer.querySelector('[data-week-page]')?.dataset.weekPage;
    if(!draft || !page)return;
    if(page==='edit'){edit();return}
    if(calendar.pending()){
      sheet(`<div class="fv fw" data-week-page="review"><h2>Next seven days</h2>${calendar.panel()}</div>`);
      return;
    }
    const prior=new Set(draft.picks.map(q=>+q.start));
    collect();
    draft.replaced=draft.picks.find(q=>!prior.has(+q.start))?.key;
    review();
  }
  function review(){
    const {picks,settings}=draft, why=reason();
    sheet(`<div class="fv fw" data-week-page="review"><h2>Next seven days</h2>
      <p class="fw-name">${esc(goalName(draft.goal))} · ${settings.minutes} min · ${esc(S.loc.city)}</p>
      <div id="fw-review" role="status">${why?`<p class="small">${esc(why)}</p>`:''}
      ${picks.map(q=>`<div class="fw-row">${showRow(q)}</div>`).join('')}</div>
      ${calendar.panel()}
      ${picks.length?`<button class="fv-cta" type="button" data-fw="keep">Keep ${picks.length===1?'this time':'these times'} ${art.check}</button>`:''}
      <button type="button" class="${picks.length?'fv-link':'fv-cta'}" data-fw="edit">Change my schedule</button>
      ${picks.length?'<p class="small ff-privacy">Your choices stay in this tab and won’t add events to your calendar.</p>':''}</div>`);
  }
  function visibleWeeks(){
    return savedWeeks().filter(s=>TAB!=='week'||WEEK_GOAL==='all'||WEEK_GOAL===s.goal.want);
  }
  function summary(){
    return visibleWeeks().map(keep=>`<section class="card fw-saved">
      <div class="between"><strong>${esc(goalName(keep.goal))}</strong>
      <button type="button" data-fw="open" data-key="${esc(keep.goal.want)}" class="ff-text">Edit schedule</button></div>
      <p class="small muted">Next seven days</p>
      ${keep.picks.map(r=>`<div class="fw-time"><span>${esc(textDate(r.start))}</span><strong>${esc(range(r.start,r.end))}</strong></div>`).join('')}
      <button type="button" class="ff-text" data-fw="file" data-key="${esc(keep.goal.want)}">Review for calendar export ${art.arrow}</button>
    </section>`).join('');
  }
  function openWeek(){
    const links=S.goals.filter(g=>(WEEK_GOAL==='all'||WEEK_GOAL===g.want)&&!saved(g)).map(gl=>{
      const label=S.goals.length>1?'Find times for “'+goalName(gl)+'”':'Fit this into my week';
      return `<button class="btn soft wide" type="button" data-fw="open" data-key="${esc(gl.want)}">${esc(label)}</button>`;
    }).join('');
    return links+(plusOn() && (links || visibleWeeks().length>1)?'<button class="btn wide" data-act="planweek">Review calendar options</button>':'');
  }
  function today(){
    const plans=savedWeeks();
    if(!plans.length)return '';
    const remaining=plans.flatMap(p=>p.picks).filter(q=>+q.end>Date.now()).length;
    if(!remaining)return '';
    return `<details class="fw-fold"><summary>My week · ${number(remaining)} ${art.down}</summary>${summary()}</details>`;
  }
  function exportReview(key){
    const plan=saved(S.goals.find(g=>g.want===key));
    if(!plan) return;
    const pg=planFor(plan.goal);
    if(!pg)return;
    const future=plan.picks.filter(row=>+row.start>Date.now());
    PICKS=future.map(row=>({...row,id:'find:'+plan.goal.want+':'+(+row.start),
      at:row.start,oneOff:true,goal:{...pg,dur:plan.settings.minutes,mine:{...plan.goal,per:'week',times:plan.picks.length}}}));
    showWeekSheet(PICKS,future.length===plan.picks.length?[]:['A time you chose has passed.']);
  }
  function planFor(gl){return plan()?.goals?.find(pg=>pg.want===gl.want)}
  document.addEventListener('change',e=>{
    const t=e.target;
    if(!draft)return;
    if(t.id==='fw-count'||t.id==='fw-mins')sync();
  });
  document.addEventListener('click',e=>{
    const btn=e.target.closest('[data-fw]');
    if(!btn)return;
    if(calendar.refresh()){render();update();return}
    const {fw,key}=btn.dataset;
    if(fw==='open'){open(false,key);return}
    if(fw==='file'){exportReview(key);return}
    if(!draft)return;
    switch(fw){
      case 'day':{
        const cfg=draft.settings;
        cfg.enabled=cfg.enabled.includes(key)?cfg.enabled.filter(k=>k!==key):[...cfg.enabled,key];
        btn.setAttribute('aria-pressed',String(cfg.enabled.includes(key)));
        sync();break;
      }
      case 'period':{
        draft.settings.period=key;
        for(const b of layer.querySelectorAll('[data-fw="period"]'))b.setAttribute('aria-pressed',String(b===btn));
        sync();break;
      }
      case 'see':sync();draft.replaced=null;collect();review();break;
      case 'edit':edit();break;
      case 'swap':swap(key);break;
      case 'back':resume(key);break;
      case 'use':{
        const choice=draft.plan.days.find(d=>d.key===key)?.rows.find(r=>+r.start===+btn.dataset.instant);
        if(!choice)return;
        draft.byDay.set(key,+choice.start);
        draft.picks=draft.picks.map(q=>q.key===key?choice:q);
        resume(key);break;
      }
      case 'clear':apply(null);closeSheet();render();break;
      case 'keep':{
        if(draft.gate!==gate(draft.goal)){open();return}
        const originalStarts=draft.picks.map(q=>+q.start).join();
        collect();
        if(!draft.picks.length || originalStarts!==draft.picks.map(q=>+q.start).join()){review();return}
        apply({gate:draft.gate,goal:draft.goal,settings:draft.settings,picks:draft.picks});
        closeSheet();
        if(!S.onboarded){
          OB.firstSuggestion=null;
          const next=S.goals.find(g=>!saved(g));
          if(next)selection.select(next.want);
          else {finishSetup();TAB='today'}
        }
        render();scrollTo(0,0);
        app.querySelector('.fw-saved [data-fw="open"]')?.focus({preventScroll:true});
        break;
      }
    }
  });
  return {open,invitation,summary,today,openWeek,project,current,preview,prune:starts.prune,update,busyFor,available,conflicts,hasWeek:()=>originals().length>0};
}
