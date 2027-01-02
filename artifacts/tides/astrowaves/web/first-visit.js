if (INTAKE) P=intakePlanner(P);

// This instance owns one walkthrough. It uses the same sky, local clock,
// activity catalogue and chart as the main app, with a private working copy.
function createFirstVisit() {
  const art = intakeArt();
  const calendar = createIntakeCalendar();
  const state = {last:-1,baseline:null};
  const $ = id => document.getElementById(id);
  const pick = (name, value) => name===value ? ' selected' : '';
  const picksForSetup=createIntakeActivities({state});
  const image = key => {
    const a = WaveSearch.profile(key);
    if (!a) return 'mark';
    return ({write:'pen',journal:'pen',create:'lyre',friends:'cups',connect:'cups',partner:'cups',
      move:'weight',rest:'flower',meditate:'flower',walk:'flower',run:'weight'})[a.want] || 'book';
  };
  const go = (n) => {OB.step=n;render()};
  const arrow = ' <span aria-hidden="true">'+art.arrow+'</span>';
  const head = (back='',where='') => `<header class="fv-head">
    ${back ? `<button type="button" class="fv-back" data-fv="${back}">${art.back} Back</button>` :
      `<div class="fv-brand">${art.mark}<span>Astrowaves</span></div>`}
    ${where ? `<span class="fv-indicator">${esc(where)}</span>` : ''}
    <a class="fi-exit" href="./" aria-label="Exit setup">Exit</a>
  </header>`;
  let plot=null, cursor=0;
  const current=()=>plot?.list[cursor];
  const actions=createWaveActions({art,$,calendar,current,refresh:refreshView,
    busyFor:gl=>journey.busyFor(gl)});
  const journey = createFocusJourney({state,reminders:actions.manageLink,art,head,go,image,forActivity,arrow,pick,$,calendar,picksForSetup,currentWave:current});
  const picker=createIntakePicker({art,reminders:actions.manageLink,head,go,image,arrow,$,selection:picksForSetup,journey,calendar,thumbnail,ready:refreshView});
  function forActivity(){
    return `<div class="fv-choices">${S.goals.map(gl=>`<div class="fv-for">${art[image(actOf(gl))]}<span>${esc(goalName(gl))}</span></div>`).join('')}</div>`;
  }
  function place(){
    const savedPlace = S.loc && !CITIES.some(c=>c[0]===S.loc.city);
    const city = state.city ?? S.loc?.city;
    return head(S.loc?'result':journey.backTo(),journey.where('Your city'))+`<section class="fv-main">
      ${forActivity()}
      <h1>Where will you be?</h1>
      <p class="fv-intro">A nearby city is enough to see when the planets rise and set where you are.</p>
      <label for="ob-city">Nearest city</label>
      <div class="fv-city"><span aria-hidden="true">${art.pin}</span><select id="ob-city">
        <option value="">Choose a city</option>${savedPlace?`<option value="saved"${pick(S.loc.city,city)}>${esc(S.loc.city || 'Saved location')}</option>`:''}${CITIES.map((c,i)=>({c,i})).sort((a,b)=>a.c[0].localeCompare(b.c[0],'en')).map(({c,i})=>`<option value="${i}"${pick(c[0],city)}>${esc(c[0])}</option>`).join('')}</select>${art.down}</div>
      <details class="fv-hours"><summary>${art.time}<span>Your day</span><span>${esc(hhmm(S.wake))} – ${esc(hhmm(S.sleep))}</span>${art.down}</summary>${dayHours()}${journey.shortcut()}</details>
      <button type="button" class="fv-cta" id="fv-show" data-fv="show-wave" ${city || savedPlace?'':'disabled'}>${S.goals.length>1?'Show my waves':'Show my first wave'} ${arrow}</button>
      <button type="button" class="fv-link" data-fi="open" id="fi-city" aria-haspopup="dialog" ${city||savedPlace?'':'disabled'}>${calendar.checked()?'Change calendar':'Check my calendar'}</button>
      ${navigator.geolocation ? '<button type="button" class="fv-link" data-act="ob-geo">Use my location instead</button>' : ''}
    </section>`;
  }
  function dayPlot(w,compact=false){
    const instant=new Date(compassStart(w)), pg=w.goal;
    const offset=localHour(instant)<S.wake && S.sleep>24 ? -24 : 0;
    const wake=atHour(instant,S.wake+offset), sleep=atHour(instant,S.sleep+offset);
    const starts=pg.starts?.get(ymd(instant)) || [w];
    const list=starts.filter(r=>+r.start>=+wake && +r.end<=+sleep &&
      !S.done.some(d=>!d.journalOnly && d.wave===pg.want+':'+(+r.start)))
      .map(r=>r===w?w:{...r,goal:pg});
    // A time someone kept is their choice, even if it is a smaller wave.
    if(!list.includes(w))list.push(w);
    list.sort((a,b)=>a.start-b.start);
    const index=list.indexOf(w);
    const halfHour=1800000;
    const edge=list.length===1 ? 3 : 1.5;
    const from=new Date(Math.max(+wake,Math.floor(+list[0].start/halfHour-edge)*halfHour));
    const to=new Date(Math.min(+sleep,Math.ceil(+list.at(-1).start/halfHour+edge)*halfHour));
    const {points,svg}=intakeCurve(list,from,to,compact);
    return {from,to,list,points,svg,index,first:w};
  }
  function selected(){
    const w=plot.list[cursor];
    const when=dayName(w.start)+' in '+(S.loc.city==='Where you are'?'your time zone':S.loc.city);
    return `<div class="fv-when">
      <button class="fv-date" type="button" data-fv="city" aria-label="${esc(when)}. Change city or hours">${esc(when)} ${art.down}</button>
      <div class="fv-big">${esc(hm(w.start))}<small> ${ap(w.start)}</small></div></div>`;
  }
  function pin(){
    const p=plot.points[cursor],x=16+p.x,y=89-p.height;
    return `<g transform="translate(${x} ${y})"><path d="M0 13V${89-y}" stroke="var(--fv-gold)" stroke-dasharray="3 3" />
      <circle r="11.5" fill="var(--bg)" stroke="var(--fv-gold)" stroke-width="2.1"/>
      <path d="M0-8Q.7-.7 7 0Q.7.7 0 8Q-.7.7-7 0Q-.7-.7 0-8" fill="var(--fv-gold)"/></g>`;
  }
  function trainingTiming(w,reason){
    if(reason==='Sun hour')return 'Astrologers divide daylight and nighttime into twelve parts each. The Sun rules this part, and its link with vitality counts less here than Mars.';
    if(reason==='Mars hour')return 'Astrologers divide daylight and nighttime into twelve parts each. Your workout starts in the part ruled by Mars.';
    const contact=/^(Mars|Sun) (on the IC|on the Midheaven|rising|setting)$/.exec(reason);
    if(!contact)return '';
    const [,planet,position]=contact;
    const [kind,phrase]={
      'on the IC':['ic','reaches the base of the local sky chart'],
      'on the Midheaven':['mc','reaches the top of the local sky chart'],
      'rising':['rise','reaches the eastern horizon on the chart'],
      'setting':['set','reaches the western horizon on the chart']
    }[position];
    // A session can contain a crossing. Its start is not necessarily
    // that crossing, especially when a meeting has just ended.
    const at=Sky.zodiacal(planet,kind,w.peak||w.start,S.loc.lat,S.loc.lon);
    if(!at)return '';
    const mins=Math.round((+at-w.start)/60000);
    const during=mins>0 && +at<+w.end ? ', '+mins+(mins===1?' minute':' minutes')+' into your workout' : '';
    const body=planet==='Sun'?'the Sun':'Mars';
    const context=planet==='Sun'?' We give the Sun a smaller role for its link with vitality.':'';
    return 'At '+tm(at)+during+', '+body+' '+phrase+', one of the four positions Astrowaves gives extra weight.'+context;
  }
  function detail(){
    const w=plot.list[cursor], mine=w.goal.mine, act=actOf(mine);
    const training=act==='train-hard';
    const link=training?'Mars carries the most weight for hard training because astrologers associate it with physical effort.':WaveChart.connection(act,w.planet);
    const reasons=localReasons(w);
    const reason=(training && reasons.find(s=>/\bMars\b/.test(s))) ||
      (reasons.includes(w.reason) && w.reason) || reasons[0] || '';
    const ordinary=(training && trainingTiming(w,reason)) ||
      whyLine(reason,{...mine,label:WaveSearch.profile(act)?.name});
    const personal=chartDetails(w,act,w.start);
    const choice=w.inWeek?'Your pick':w===plot.first ? 'First pick' : w.highlight?'Another wave':'Smaller wave';
    const sameCrossing=!training && personal && w.chartHits?.some(h=>h.planet===w.planet);
    const effect=ordinary || (sameCrossing?'':link);
    const issues=(w.warn || []).map(item=>item==='void Moon'
      ? 'Until the Moon changes signs, this stretch may suit preparation more than a final decision.'
      : (whyLine(item,mine).split('. ')[0] || localSkyLabel(item)).replace(/\.?$/,'.'));
    const fallback=goalName(mine);
    return `<div class="fv-note">
        <details><summary><span>${choice} · Why this time?</span>${art.down}</summary>
          ${ordinary && link && !sameCrossing ? `<p>${esc(link)}</p>` : ''}
          ${effect ? `<p>${esc(effect)}</p>` : !personal ? `<p>This time fits ${esc(durationLabel(w.goal.dur))} for “${esc(fallback)}” within your waking hours.</p>` : ''}
          ${personal}
          ${journey.personal(mine,w)}
          <p class="small muted">Each dot marks a possible start. Higher dots mean more support for this activity.</p>
        </details>
        ${issues.length?`<p class="fv-flag">${esc(issues.join(' '))}</p>`:''}
      </div>`;
  }
  function graph(){
    const {from,to,list,svg}=plot;
    const browse=list.length>1;
    return `<section class="fv-result" aria-label="Your first wave">
      <div class="fv-readout">
        ${browse?`<button type="button" data-fv="prev" aria-label="Earlier wave" ${cursor?'':'disabled'}>${art.back}</button>`:''}
        <div id="fv-when" aria-live="polite" aria-atomic="true">${selected()}</div>
        ${browse?`<button type="button" data-fv="next" aria-label="Later wave" ${cursor+1===list.length?'disabled':''}>${art.arrow}</button>`:''}
      </div>
      <div class="fv-meta">
        <span class="fv-duration">${esc(waveDuration(list[cursor].goal.dur))}</span>
        ${calendar.checked()?`<details><summary>${art.check} ${esc(calendar.shortLabel())} ${art.down}</summary>
          ${calendar.panel()}</details>`:
          '<button class="fv-check-link" type="button" data-fi="open" aria-haspopup="dialog">Check my calendar</button>'}
      </div>
      <div class="fv-plot">
        <svg viewBox="0 0 360 90" aria-hidden="true">${svg}<g id="fv-pin">${pin()}</g></svg>
        ${browse ? `<input type="range" id="fv-seek" min="0" max="${list.length-1}" step="1" value="${cursor}" aria-label="Compare start times" aria-valuetext="${esc(tm(list[cursor].start))}">`:''}
      </div>
      <div class="fv-axis"><span>${esc(tm(from))}</span><span>${browse ? 'Slide to compare '+list.length+' times' : ''}</span><span>${esc(tm(to))}</span></div>
      <div id="fv-practical">${actions.buttons()}</div>
      <div id="fv-detail">${detail()}</div>
    </section>`;
  }
  function choose(idx){
    if (!plot || !$('fv-seek') || !Number.isInteger(idx) || !plot.list[idx]) return;
    cursor=Math.min(plot.list.length-1,Math.max(0,idx));
    const field=$('fv-seek');
    field.value=String(cursor);field.setAttribute('aria-valuetext',tm(plot.list[cursor].start));
    if ($('fv-practical')) $('fv-practical').innerHTML=actions.buttons();
    $('fv-pin').innerHTML=pin();$('fv-when').innerHTML=selected();
    const wasOpen=$('fv-detail').querySelector('details')?.open;
    $('fv-detail').innerHTML=detail();
    if(wasOpen) $('fv-detail').querySelector('details').open=true;
    if ($('fv-compare')) $('fv-compare').innerHTML=compareChart();
    app.querySelector('[data-fv="prev"]').disabled=!cursor;
    app.querySelector('[data-fv="next"]').disabled=cursor+1===plot.list.length;
  }
  function conditions(){
    return JSON.stringify([S.loc,S.wake,S.sleep,picksForSetup.active(),ymd(new Date()),calendar.revision()]);
  }
  function compareChart(){
    if (!plot) return '';
    if (plot.list[cursor]!==plot.first) return `<button type="button" class="fv-visit" data-fv="restore">${art.back}<span>Back to the first pick at ${esc(tm(plot.first.start))}</span></button>`;
    if (!S.birth || S.chartPaused || !state.baseline || state.baseline.conditions!==conditions()) return '';
    const {start,existing}=state.baseline, after=+plot.first.start;
    const whose=journey.isSample()?'the sample chart':'your chart';
    const describe=at=>ymd(at)===ymd(after) && ymd(at)===ymd(start) ? tm(at) :
      parts(at,{weekday:'short',month:'short',day:'numeric'})+' at '+tm(at);
    if (start && start!==after) {
      return `<p class="fv-diff">With ${whose}, the first pick moves from ${esc(describe(start))} to ${esc(describe(after))}.</p>`;
    }
    const additional=plot.list.filter(w=>!existing.has(+w.start) &&
      w.chartHits?.some(h=>h.role==='peak' && (S.birth.time || h.planet!=='Moon'))).sort((a,b)=>b.score-a.score || a.start-b.start)[0];
    const hint = start ? `<p class="fv-diff">Your first pick is still ${esc(tm(start))}.</p>` : '';
    if (!additional) return hint;
    return hint + `<button class="fv-visit" type="button" data-fv="explore" data-index="${plot.list.indexOf(additional)}">
      ${art.star}<span>See why ${whose} adds a wave at ${esc(tm(additional.start))}</span>${art.arrow}</button>`;
  }
  function firstPick(pg){
    pg.windows.forEach(w=>{
      w.goal=pg;
      w.id=pg.want+':'+(+new Date(w.start));
      updateWaveOffer(w);
    });
    const {w,status}=pickFor(pg);
    if(w||!status)return w;
    // A previous log can close today, but shouldn't hide tomorrow's wave.
    const next=ahead(pg).find(r=>!dayStatus(pg.mine,ymd(r.start)));
    return next && dayBest(pg,ymd(next.start));
  }
  function thumbnail(pg){
    const w=firstPick(pg);
    if(!w)return 'No time this week';
    const {points,svg,index}=dayPlot(w,true);
    const p=points[index],day=dayName(w.start);
    return `<svg class="fv-mini" aria-hidden="true" viewBox="0 0 360 104" preserveAspectRatio="none">${svg}
      <ellipse cx="${16+p.x}" cy="${89-p.height}" rx="17" ry="11" stroke="var(--bg)" stroke-width="4" fill="var(--fv-gold)"/></svg>
      <span>${day==='Today'?'':`<small>${esc(day)}</small> `}${esc(tm(w.start))}</span>`;
  }
  function result(){
    const gl=picksForSetup.active();
    if(!gl)return picker.opening();
    calendar.prepare(refreshView);
    if(calendar.paused()){
      OB.firstSuggestion=null; plot=null; cursor=0;
      return head(journey.backTo(),journey.where('Your first wave'))+
        `<section class="fv-main fv-final"><h1>${esc(goalName(gl))}</h1>${calendar.panel()}</section>`;
    }
    const w=firstPick(journey.current(gl));
    OB.firstSuggestion=w || null;
    plot=w ? dayPlot(w) : null;
    cursor=plot?.index||0;
    const fallback=calendar.closed()?'':`<p>${calendar.checked()?'No full session stands out around your plans this week.':'No time stands out in the hours you chose this week.'}</p><button class="fv-link" data-fv="city">Change my hours</button>`;
    const comparison=compareChart();
    return journey.result({gl,w,chart:w?graph():fallback,comparison});
  }
  function page(){
    const step=OB.step, previous=state.last;
    if (step!==3) OB.firstSuggestion=null;
    state.last=step;
    if(previous!==step){
      scrollTo(0,0);
      if (previous>=0 && step!==1) requestAnimationFrame(()=>{
        if(S.onboarded || OB.step!==step) return;
        const h=app.querySelector('.fv h1');
        if (h) {h.tabIndex=-1;h.focus({preventScroll:true})}
      });
    }
    const body=step===2 ? place() : step===5 ? journey.chart() : step===6 ? journey.ideas() : step===3 ? result() : step===1 ? picker.editor() : picker.opening();
    return `<div class="fv ff">${body}</div>`;
  }
  document.addEventListener('input', e=>{
    const t=e.target;
    if(t.id==='fv-seek') choose(+t.value);
  });
  document.addEventListener('change', e=>{
    const t=e.target;
    if(t.id==='ob-city' && $('fv-show')) {
      $('fv-show').disabled=t.value==='';
      $('fi-city').disabled=t.value==='';
      if ($('ff-available')) $('ff-available').disabled=t.value==='';
      state.city=t.value==='saved' ? S.loc?.city : t.value==='' ? '' : CITIES[+t.value][0];
    }
    if(t.closest('.fv-hours') && t.hasAttribute('data-set')){
      e.stopImmediatePropagation();
      S[t.dataset.set]=+t.value;
      save();
      document.querySelector('.fv-hours summary span:last-of-type').textContent=hhmm(S.wake)+' – '+hhmm(S.sleep);
    }
  },true);
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-fv]');
    if (!el || S.onboarded) return;
    if (picker.handle(el) || journey.handle(el)) return;
    switch(el.dataset.fv){
      case 'activity':go(0);break;
      case 'city':state.city=S.loc?.city;go(2);break;
      case 'switch':
        if(picksForSetup.select(el.dataset.key)){
          render();
          app.querySelector('[data-fv="switch"][aria-pressed="true"]')?.focus({preventScroll:true});
        }
        break;
      case 'chart':
        state.baseline={start:plot?+plot.first.start:null,existing:new Set(plot?.list.map(w=>+w.start)||[]),conditions:conditions()};
        go(5);break;
      case 'explore':{
        choose(+el.dataset.index);
        const why=$('fv-detail').querySelector('details');
        why.open=true;
        const crossing=why.querySelector('.personal-reading');
        if (crossing) crossing.open=true;
        (crossing || why).querySelector('summary')?.focus({preventScroll:true});
        const target=app.querySelector('.fv-result');
        target.scrollIntoView({block:'start'});
        break;
      }
      case 'result':go(3);break;
      case 'restore':{
        choose(plot.list.indexOf(plot.first));
        $('fv-seek')?.focus({preventScroll:true});
        app.querySelector('.fv-result').scrollIntoView({block:'start'});
        break;
      }
      case 'prev':choose(cursor-1);break;
      case 'next':choose(cursor+1);break;
      case 'calendar':case 'remind':actions.open(el.dataset.fv);break;
    }
  });
  // The input exposes each candidate as a key stop, while the pointer
  // follows elapsed local time, including a clock change.
  function point(e){
    const box=e.target.getBoundingClientRect();
    const x=(e.clientX-box.left)*360/box.width-16;
    const nearest=plot.points.reduce((i,p,j)=>Math.abs(p.x-x)<Math.abs(plot.points[i].x-x)?j:i,0);
    if(cursor!==nearest) choose(nearest);
  }
  let dragging=null;
  document.addEventListener('pointerdown',e=>{
    if(e.target.id!=='fv-seek' || !e.isPrimary || e.button!==0) return;
    e.preventDefault();dragging=e.pointerId;e.target.focus({preventScroll:true});
    e.target.setPointerCapture(e.pointerId);point(e);
  });
  document.addEventListener('pointermove',e=>{
    if(e.target.id==='fv-seek' && e.pointerId===dragging) point(e);
  });
  for(const kind of ['pointercancel','pointerup','lostpointercapture']) {
    document.addEventListener(kind,e=>{if(e.pointerId===dragging)dragging=null});
  }
  // A request can finish after a person has backed up, changed cities or
  // switched accounts. Update only the screen that still needs its answer.
  function refreshView() {
    if (!S.onboarded && OB.step!==3) {
      picker.refresh();
      return;
    }
    if (layer.innerHTML && !layer.querySelector('.fw')) closeSheet();
    render();
    journey.updateWeek();
  }
  async function check(skip) {
    const result=calendar.check(skip);
    refreshView();
    await result;
    refreshView();
  }
  let checkCity=false;
  function cityChosen() {
    calendar.refresh();
    // Give the calendar picker the first paint. Otherwise three activities
    // would compute a full week before the dialog, then again after it.
    if(checkCity)openIntakeCalendar(calendar,art,refreshView,{fromCity:true});
    else render();
  }
  function refreshCalendar(returning=false){
    const changed=calendar.refresh(returning);
    if(!document.hidden && (S.onboarded||OB.step===3))calendar.prepare(refreshView);
    return changed;
  }
  function expire(e) {
    if(document.hidden)return;
    if(refreshCalendar(!!e))refreshView();
    else picker.refresh();
  }
  document.addEventListener('click', e=>{
    const control=e.target.closest('[data-fi]');
    if (!control) return;
    if(control.dataset.fi==='open' || control.dataset.fi==='reread'){
      if(OB.step===2 && !S.onboarded){
        if(!$('ob-city').value)return;
        checkCity=true;
        try {journey.handle({dataset:{fv:'show-wave'}})}
        finally {checkCity=false}
        return;
      }
      openIntakeCalendar(calendar,art,refreshView,{repeat:control.dataset.fi==='reread'});
    }
    if (control.dataset.fi==='check') check();
    if (control.dataset.fi==='skip') check(true);
    if (control.dataset.fi==='include') check(false);
    if (control.dataset.fi==='off') {calendar.want(false);refreshView()}
    if (control.dataset.fi==='restart') location.reload();
  });
  // Never carry a check, an imported chart or a draft log into another profile.
  window.addEventListener('storage', e=>{
    const changedLogin=(e.key==='obs_tester_id'||e.key==='obs_session_token') && e.oldValue;
    if (!e.key || changedLogin || e.key===KEY && !e.newValue) {
      calendar.invalidate();
      location.reload();
    }
  });
  window.addEventListener('pageshow', expire);
  window.addEventListener('focus', expire);
  document.addEventListener('visibilitychange', expire);
  setInterval(expire,15000);
  function commit(update,expected,version) {
    if (expected && version(S)!==expected) return 'Reopen this entry to see your latest changes.';
    const next=JSON.parse(JSON.stringify(S));
    update(next);
    S=next; save();
    if (FIND) delete FIND.result;
    FOUND={}; RARE=null;
    return '';
  }
  function positions(birth) {
    const chart={...P.natalPositions(birth.utc)};
    if (!birth.time) delete chart.Moon;
    return chart;
  }
  return {page,...journey,cityChosen,refresh:refreshCalendar,commit,positions,
    covers:(start,end)=>calendar.covers(start,end)&&journey.available(start,end),pending:calendar.paused,closed:calendar.closed};
}
