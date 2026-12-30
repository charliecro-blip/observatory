// The exact starts you choose live only in this tab. They do not write
// anything to the calendar, the real profile or the synced Almanac.
function createFocusWeek({model,art,currentWave,calendar}){
  let kept=null,draft=null,defaultDuration=30;
  const textDate=dt=>parts(dt,{weekday:'short',month:'short',day:'numeric'});
  const number=n=>n+' '+(n===1?'time':'times');
  const choose=(a,b)=>a===b?' selected':'';
  const periodNames={any:'Any time',am:'Morning',pm:'Afternoon',eve:'Evening'};
  const gate=gl=>JSON.stringify([gl.want,actOf(gl),S.loc,S.birth?.utc,S.chartPaused,S.wake,S.sleep]);
  function apply(week){
    kept=week;
    PLAN=null;
  }
  function saved(){
    if(!kept)return null;
    const current=S.goals.find(g=>gate(g)===kept.gate);
    if(!current || !kept.picks.some(p=>+p.end>Date.now())){apply(null);return null}
    // Never turn a recheck into consent to move a hand-picked time.
    if(kept.revision!==calendar.revision()){
      if(calendar.pending()) return null;
      if(kept.picks.some(p=>BUSY.some(b=>+b.start<+p.end && +b.end>+p.start))){
        apply(null);toast('A calendar event overlaps a time you chose. Review the week to choose again.');return null;
      }
      kept.revision=calendar.revision();
    }
    kept.goal=current;
    return kept;
  }
  // Preserve the evidence on the original finder rows and selected duration.
  function project(pg){
    const selection=saved();
    if(!selection || selection.goal!==pg.mine) return;
    pg.inWeek=true;
    pg.dur=selection.settings.minutes;
    pg.windows=selection.picks.map(r=>({...r,at:+r.peak===+r.start?r.start:null,inWeek:true}));
  }
  function invitation(gl,w){
    defaultDuration=w?.goal?.dur||30;
    return `<button type="button" data-fw="open" class="ff-weeklink">${art.time}<span>Fit this into my week</span>${art.arrow}</button>`;
  }
  function open(skipWave=false){
    const previous=saved();
    const gl=previous?.goal || (S.onboarded && S.goals.find(g=>g.want===WEEK_GOAL)) || S.goals[0];
    if(!gl||!S.loc)return;
    const days=model.dates(new Date(),tz());
    const time=!skipWave && !S.onboarded ? currentWave()?.start : null;
    const prior=previous?.picks.map(r=>[r.key,+r.start]) || (time?[[WaveSearch.iso(time,tz()),+time]]:[]);
    draft={goal:gl,gate:gate(gl),settings:previous?{...previous.settings,enabled:[...previous.settings.enabled]}:
      {count:2,minutes:defaultDuration,period:'any',enabled:days.map(d=>d.key)},
      picks:[],byDay:new Map(prior)};
    edit();
  }
  function edit(){
    const cfg=draft.settings, dates=model.dates(new Date(),tz());
    const days=dates.map(d=>`<button type="button" aria-pressed="${cfg.enabled.includes(d.key)}" aria-label="${esc(textDate(d.d))}" data-fw="day" data-key="${d.key}"><span>${esc(parts(d.d,{weekday:'short'}))}</span><strong>${esc(parts(d.d,{day:'numeric'}))}</strong></button>`).join('');
    const lengths=[...new Set([15,30,45,60,90,120,cfg.minutes])].sort((a,b)=>a-b);
    const blocks=Object.entries(periodNames).map(([key,label])=>`<button type="button" data-fw="period" data-key="${key}" aria-pressed="${key===cfg.period}">${label}</button>`).join('');
    sheet(`<div class="fv fw" data-week-page="edit">
      <h2>When are you free?</h2><p class="fw-name">${esc(goalName(draft.goal))} · ${esc(S.loc.city)}</p>
      <div class="fw-pair">
        <label>How often<select id="fw-count">${Array.from({length:7},(_,i)=>`<option value="${i+1}"${choose(i+1,cfg.count)}>${number(i+1)}</option>`).join('')}</select></label>
        <label>How long<select id="fw-mins">${lengths.map(m=>`<option value="${m}"${choose(m,cfg.minutes)}>${m} minutes</option>`).join('')}</select></label>
      </div>
      <fieldset><legend>Which days work?</legend><div class="fw-days">${days}</div></fieldset>
      <fieldset><legend>Time of day</legend><div class="fw-period">${blocks}</div></fieldset>
      ${calendar.panel()}
      <p class="small" id="fw-feedback" role="status">${esc(feedback())}</p>
      <button type="button" class="fv-cta" data-fw="see" ${cfg.enabled.length&&!calendar.pending()?'':'disabled'}>Show me times ${art.arrow}</button>
      ${saved()?'<button type="button" class="fv-link" data-fw="clear">Remove this schedule</button>':''}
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
      wake:S.wake,sleep:S.sleep,settings,busy:BUSY});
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
  function summary(){
    const keep=saved();
    if(!keep || (TAB==='week' && WEEK_GOAL!=='all' && WEEK_GOAL!==keep.goal.want))return '';
    return `<section class="card fw-saved">
      <div class="between"><strong>${esc(goalName(keep.goal))}</strong>
      <button type="button" data-fw="open" class="ff-text">Edit schedule</button></div>
      <p class="small muted">Next seven days</p>
      ${keep.picks.map(r=>`<div class="fw-time"><span>${esc(textDate(r.start))}</span><strong>${esc(range(r.start,r.end))}</strong></div>`).join('')}
      <button type="button" class="ff-text" data-fw="file">Review for calendar export ${art.arrow}</button>
    </section>`;
  }
  function openWeek(){
    if(saved())return S.goals.length>1 && (WEEK_GOAL==='all'||WEEK_GOAL!==kept.goal.want) && plusOn()?'<button class="btn wide" data-act="planweek">Plan my week</button>':'';
    const target=S.goals.find(g=>g.want===WEEK_GOAL) || S.goals[0];
    const label=S.goals.length>1?'Find times for “'+goalName(target)+'”':'Fit this into my week';
    return '<button class="btn soft wide" type="button" data-fw="open">'+esc(label)+'</button>'+
      (plusOn()?'<button class="btn wide" data-act="planweek">Review calendar options</button>':'');
  }
  function today(){
    const week=saved();
    if(!week)return '';
    const remaining=week.picks.filter(q=>+q.end>Date.now()).length;
    return `<details class="fw-fold"><summary>My week · ${number(remaining)} ${art.down}</summary>${summary()}</details>`;
  }
  function exportReview(){
    const plan=saved();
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
    if(fw==='open'){open();return}
    if(fw==='file'){exportReview();return}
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
        const selection=draft.picks.map(q=>+q.start).join();
        collect();
        if(!draft.picks.length || selection!==draft.picks.map(q=>+q.start).join()){review();return}
        apply({gate:draft.gate,goal:draft.goal,settings:draft.settings,revision:calendar.revision(),picks:draft.picks});
        closeSheet();
        if(!S.onboarded){
          OB.firstSuggestion=null;
          finishSetup();TAB='today';
        }
        render();scrollTo(0,0);
        app.querySelector('.fw-saved [data-fw="open"]')?.focus({preventScroll:true});
        break;
      }
    }
  });
  return {open,invitation,summary,today,openWeek,project,update,hasWeek:()=>!!saved()};
}
