// This instance owns one walkthrough. It uses the same sky, local clock,
// activity catalogue and chart as the main app, with a private working copy.
function createFirstVisit() {
  const art = intakeArt();
  const calendar = createIntakeCalendar();
  const examples = [
    ['first-draft','Write','pen'], ['train-hard','Train','weight'], ['deep-rest','Rest','flower']
  ];
  const favorites = ['first-draft','creative-practice','train-hard','gentle-movement','deep-work','call-family','meditate','deep-rest'];
  const state = {text:'',activity:'',more:false,last:-1,baseline:null,explicit:'',matched:''};
  const $ = id => document.getElementById(id);
  const profile = () => WaveSearch.profile(state.activity);
  const pick = (name, value) => name===value ? ' selected' : '';
  const picksForSetup=createIntakeActivities({state,art});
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
  const journey = createFocusJourney({state,art,head,go,image,forActivity,arrow,pick,$,calendar,picksForSetup,currentWave:()=>plot?.list[cursor]});
  function choices(){
    const rows = state.more ? WaveSearch.activities : favorites.map(x=>WaveSearch.profile(x));
    const a = profile();
    if (!state.more && a && !rows.includes(a)) rows.unshift(a);
    const option = x=>`<option value="${esc(x.act)}"${pick(x.act,state.activity)}>${esc(x.name)}</option>`;
    let html = '';
    if (state.more) {
      for (const group of [...new Set(rows.map(x=>x.group))]) {
        html+=`<optgroup label="${esc(group)}">${rows.filter(x=>x.group===group).map(option).join('')}</optgroup>`;
      }
    } else html = rows.map(option).join('')+'<option value="+">All activities…</option>';
    return `<option value=""${pick('',state.activity)}>${state.text.trim()?'Choose the closest activity':'More activities'}</option>${html}`;
  }
  function opening(){
    return head()+`<section class="fv-main fv-open">
      <h1>What would you like to make time for?</h1>
      <form id="fv-form">
        <div class="fv-pick-label"><label for="fv-choice" id="fv-pick">Pick an activity</label>
          <span class="small" id="fv-count" role="status">${picksForSetup.count()}</span></div>
        <div class="fv-examples" role="group" aria-labelledby="fv-pick">
          ${examples.map(([act,label,draw])=>`<button type="button" data-fv="example" data-key="${act}" aria-pressed="${pressed(act)}"${picksForSetup.full()&&!pressed(act)?' disabled':''}>${art[draw]}<span>${label}</span></button>`).join('')}
        </div>
        <span class="fv-select"><select id="fv-choice"${picksForSetup.full()?' disabled':''}>${choices()}</select>${art.down}</span>
        <label for="fv-words">In your own words</label>
        <div class="fv-entry"><input id="fv-words" maxlength="140" value="${esc(state.text)}" placeholder="Finish a song, call my sister…" autocomplete="off" enterkeyhint="next" aria-describedby="fv-match"${picksForSetup.full()?' disabled':''}>
          <button type="button" id="fv-add" data-fv="add"${profile()?'':' hidden'}>${replaceWord()}</button></div>
        <div class="fv-match" id="fv-match" role="status">${esc(prompt())}</div>
        <div id="fv-chosen">${picksForSetup.tray()}</div>
        <button type="button" data-fv="continue" id="fv-next" class="fv-cta" ${ready()?'':'disabled'}>Continue ${arrow}</button>
      </form>
      ${journey.invite()}
      <p class="small ff-privacy">Your choices last until you exit or refresh.</p>
    </section>`;
  }
  const named=()=>state.text.trim();
  const replacing=()=>profile() && picksForSetup.taken(profile().want);
  const replaceWord=()=>replacing()?'Replace':'Add';
  const ready=()=>named()?profile()&&!replacing():S.goals.length>0;
  function pressed(act) {
    if(named())return act===state.activity;
    const gl=picksForSetup.taken(WaveSearch.profile(act).want);
    return !!gl&&actOf(gl)===act;
  }
  function prompt() {
    if(picksForSetup.full())return 'Remove an activity to choose another.';
    if(!named())return '';
    if(replacing())return 'Use your wording in place of “'+goalName(replacing())+'” or pick a different activity above.';
    return profile() ? 'We’ll use the timing for '+profile().name.toLowerCase()+'.' : 'Pick the closest activity above to keep your wording.';
  }
  function reflect(rebuild=true){
    if(rebuild)$('fv-choice').innerHTML=choices();
    $('fv-choice').disabled=$('fv-words').disabled=picksForSetup.full();
    $('fv-add').hidden=!profile();
    $('fv-add').textContent=replaceWord();
    $('fv-match').textContent=prompt();
    $('fv-next').disabled=!ready();
    $('fv-count').textContent=picksForSetup.count();
    for(const el of app.querySelectorAll('[data-fv="example"]')){
      const on=pressed(el.dataset.key);
      el.setAttribute('aria-pressed',String(on));
      el.disabled=picksForSetup.full()&&!on;
    }
  }
  function selectedChanged(error=''){
    $('fv-chosen').innerHTML=picksForSetup.tray();
    reflect();
    if(error)$('fv-match').textContent=error;
  }
  function selectActivity(act,example=false){
    if(named()){
      state.explicit=act;
      state.activity=act||state.matched;
      reflect();
      return;
    }
    const a=WaveSearch.profile(act);
    if(!a)return;
    if(example&&pressed(act)){
      picksForSetup.remove(a.want);
      selectedChanged();
    }else selectedChanged(picksForSetup.put({want:a.want,flavor:a.act,label:a.name,times:2,per:'any',show:'best'}));
  }
  function keepWords(replace=false){
    if(!named())return true;
    const a=profile();
    if(!a || (replacing()&&!replace)){
      $('fv-match').textContent=prompt();
      $(a?'fv-add':'fv-choice').focus();
      return false;
    }
    const problem=picksForSetup.put({want:a.want,flavor:a.act,label:named(),times:2,per:'any',show:'best'},null,replace);
    if(problem){selectedChanged(problem);return false}
    state.text=state.activity=state.matched=state.explicit='';
    $('fv-words').value='';
    selectedChanged();
    return true;
  }
  function forActivity(){
    return `<div class="fv-choices">${S.goals.map(gl=>`<div class="fv-for">${art[image(actOf(gl))]}<span>${esc(goalName(gl))}</span></div>`).join('')}</div>`;
  }
  function place(){
    const savedPlace = S.loc && !CITIES.some(c=>c[0]===S.loc.city);
    const city = state.city ?? S.loc?.city;
    return head(journey.backTo(),journey.where('Your city'))+`<section class="fv-main">
      ${forActivity()}
      <h1>Where will you be?</h1>
      <p class="fv-intro">A nearby city is enough to see when the planets rise and set where you are.</p>
      <label for="ob-city">Nearest city</label>
      <div class="fv-city"><span aria-hidden="true">${art.pin}</span><select id="ob-city">
        <option value="">Choose a city</option>${savedPlace?`<option value="saved"${pick(S.loc.city,city)}>${esc(S.loc.city || 'Saved location')}</option>`:''}${CITIES.map((c,i)=>({c,i})).sort((a,b)=>a.c[0].localeCompare(b.c[0],'en')).map(({c,i})=>`<option value="${i}"${pick(c[0],city)}>${esc(c[0])}</option>`).join('')}</select>${art.down}</div>
      <details class="fv-hours"><summary>${art.time}<span>Your day</span><span>${esc(hhmm(S.wake))} – ${esc(hhmm(S.sleep))}</span>${art.down}</summary>${dayHours()}${journey.shortcut()}</details>
      ${calendar.optIn()}
      <button type="button" class="fv-cta" id="fv-show" data-fv="show-wave" ${city || savedPlace?'':'disabled'}>${S.goals.length>1?'Show my waves':'Show my first wave'} ${arrow}</button>
      ${navigator.geolocation ? '<button type="button" class="fv-link" data-act="ob-geo">Use my location instead</button>' : ''}
    </section>`;
  }
  // Use Today's selection as the default even if the first five minutes
  // have dropped out of Find. Other markers are real available starts.
  let plot=null, cursor=0;
  function dayPlot(w){
    const start=compassStart(w), instant=new Date(start);
    const offset = localHour(instant) < S.wake && S.sleep>24 ? -24 : 0;
    const from=atHour(instant,S.wake+offset), to=atHour(instant,S.sleep+offset);
    const {mine,want,dur}=w.goal;
    const q=P.findWaves({...findContext(),lat:S.loc.lat,lon:S.loc.lon,want,act:actOf(mine),minutes:dur,from,to,natal:natal(),busy:journey.busyFor(mine)});
    const first={...w,start:instant,highlight:true};
    const others=q.waves.filter(r=>+r.start!==start && calendar.covers(r.start,r.end)).map(r=>({...r,goal:w.goal}));
    const list=[first,...others].sort((a,b)=>a.start-b.start);
    const width=328, x=t=>Math.max(0,Math.min(width,width*(+t-from)/(to-from)));
    const peak=Math.max(...list.map(r=>r.score),3);
    const points=list.map(r=>({x:x(r.start),height:14+55*Math.max(0,r.score)/peak}));
    // One smooth, continuous curve through the actual candidate heights.
    // Troughs midway between starts are illustrative, never selectable.
    const anchors=[{x:-22,height:0}];
    points.forEach((p,i)=>{
      const left=anchors.at(-1);
      if (i>0 && p.x-left.x>14) anchors.push({x:(p.x+left.x)/2,height:.55*Math.min(left.height,p.height)});
      anchors.push(p);
    });
    anchors.push({x:width+22,height:0});
    function line(k){
      let d='M-6 89';
      for(let j=1;j<anchors.length;j++){
        const prev=anchors[j-1], p=anchors[j],mid=16+(prev.x+p.x)/2;
        d+=' C'+mid+' '+(89-prev.height*k)+' '+mid+' '+(89-p.height*k)+' '+(p.x+16)+' '+(89-p.height*k);
      }
      return d;
    }
    const svg=`<path fill="currentColor" fill-opacity=".09" d="${line(1)}V89H-6Z"/>
      ${[.16,.31,.47,.65,.82,1].map(k=>`<path d="${line(k)}" fill="none" stroke="currentColor" stroke-width="${k===1?2.75:1.3}" opacity="${k===1?1:.13+k*.46}"/>`).join('')}
      ${points.map((p,i)=>`<circle cx="${16+p.x}" cy="${89-p.height}" r="${list[i].highlight?3.7:2.2}" stroke="currentColor" stroke-width="1.4" fill="var(--bg)"/>`).join('')}`;
    cursor=list.indexOf(first);
    return {from,to,list,points,svg,first};
  }
  function selected(){
    const w=plot.list[cursor];
    return `<div class="fv-when"><span class="fv-date">${esc(dayName(w.start))} in ${esc(S.loc.city==='Where you are'?'your time zone':S.loc.city)}</span>
      <div class="fv-big">${esc(hm(w.start))}<small> ${ap(w.start)}</small></div></div>`;
  }
  function pin(){
    const p=plot.points[cursor],x=16+p.x,y=89-p.height;
    return `<g transform="translate(${x} ${y})"><path d="M0 13V${89-y}" stroke="var(--fv-gold)" stroke-dasharray="3 3" />
      <circle r="11.5" fill="var(--bg)" stroke="var(--fv-gold)" stroke-width="2.1"/>
      <path d="M0-8Q.7-.7 7 0Q.7.7 0 8Q-.7.7-7 0Q-.7-.7 0-8" fill="var(--fv-gold)"/></g>`;
  }
  function detail(){
    const w=plot.list[cursor], mine=w.goal.mine, act=actOf(mine);
    const link=WaveChart.connection(act,w.planet);
    const reason=localReasons(w)[0] || w.reason || '';
    const ordinary=whyLine(reason,{...mine,label:WaveSearch.profile(act)?.name});
    const personal=chartDetails(w,act,w.start);
    const choice=w===plot.first ? 'First pick' : w.highlight?'Another wave':'Smaller wave';
    const sameCrossing=personal && w.chartHits?.some(h=>h.planet===w.planet);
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
          <p class="small muted">Each dot marks a possible start. The higher waves have more support for this activity.</p>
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
      <div class="fv-plot">
        <svg viewBox="0 0 360 90" aria-hidden="true">${svg}<g id="fv-pin">${pin()}</g></svg>
        ${browse ? `<input type="range" id="fv-seek" min="0" max="${list.length-1}" step="1" value="${cursor}" aria-label="Compare start times" aria-valuetext="${esc(tm(list[cursor].start))}">`:''}
      </div>
      <div class="fv-axis"><span>${esc(tm(from))}</span><span>${browse ? 'Slide to compare '+list.length+' times' : ''}</span><span>${esc(tm(to))}</span></div>
      <div id="fv-detail">${detail()}</div>
    </section>`;
  }
  function choose(idx){
    if (!plot || !$('fv-seek') || !Number.isInteger(idx) || !plot.list[idx]) return;
    cursor=Math.min(plot.list.length-1,Math.max(0,idx));
    const field=$('fv-seek');
    field.value=String(cursor);field.setAttribute('aria-valuetext',tm(plot.list[cursor].start));
    if ($('fv-stamp')) $('fv-stamp').textContent=tm(plot.list[cursor].start);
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
  function result(){
    if (calendar.pending()) {
      plot=null;
      return head('city','Your first wave')+`<section class="fv-main">${forActivity()}
        <h1>When are you free?</h1>${calendar.panel()}</section>`;
    }
    const gl=picksForSetup.active();
    if(!gl)return opening();
    const suggestion=picks().find(row=>row.pg.want===gl.want);
    let w=suggestion?.w;
    // A previous log can close today, but shouldn't hide tomorrow's wave.
    if (!w && suggestion?.status) {
      const next=ahead(suggestion.pg).find(r=>!dayStatus(gl,ymd(r.start)));
      if (next) w=dayBest(suggestion.pg,ymd(next.start));
    }
    OB.firstSuggestion=w || null;
    plot=w ? dayPlot(w) : null;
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
      if (previous>=0) requestAnimationFrame(()=>{
        if(S.onboarded || OB.step!==step) return;
        const h=app.querySelector('.fv h1');
        if (h) {h.tabIndex=-1;h.focus({preventScroll:true})}
      });
    }
    const body=step===2 ? place() : step===5 ? journey.chart() : step===6 ? journey.ideas() : step===3 ? result() : opening();
    return `<div class="fv ff">${body}</div>`;
  }
  document.addEventListener('input', e=>{
    const t=e.target;
    if(t.id==='fv-seek') choose(+t.value);
    if(t.id!=='fv-words' || e.isComposing) return;
    state.text=t.value;
    const match=WaveSearch.match(state.text)?.act || '';
    // Honor a manual correction while that phrase still matches the same
    // activity. A new recognizable request can stand on its own.
    if (!state.text.trim() || (match && match!==state.matched)) state.explicit='';
    state.matched=match;
    state.activity=state.explicit || match;
    reflect();
  });
  document.addEventListener('change', e=>{
    const t=e.target;
    if(t.id==='fv-choice'){
      if (t.value==='+'){
        state.more=true;
        reflect();
        t.focus({preventScroll:true});
        if (typeof t.showPicker==='function') {try{ t.showPicker() }catch{}}
      } else {
        selectActivity(t.value);
      }
    }
    if(t.id==='fv-current' && picksForSetup.select(t.value)){
      render();
      $('fv-current')?.focus({preventScroll:true});
    }
    if(t.id==='ob-city' && $('fv-show')) {
      $('fv-show').disabled=t.value==='';
      if ($('ff-available')) $('ff-available').disabled=t.value==='';
      state.city=t.value==='saved' ? S.loc?.city : t.value==='' ? '' : CITIES[+t.value][0];
    }
    if (t.id==='fi-use') {
      calendar.want(t.checked);
      $('fi-include').closest('label').hidden=!t.checked;
      if (!t.checked) $('fi-include').checked=false;
    }
    if (t.id==='fi-include') calendar.includeAllDay(t.checked);
    if(t.closest('.fv-hours') && t.hasAttribute('data-set')){
      e.stopImmediatePropagation();
      S[t.dataset.set]=+t.value;
      save();
      document.querySelector('.fv-hours summary span:last-of-type').textContent=hhmm(S.wake)+' – '+hhmm(S.sleep);
    }
  },true);
  // Keyboard and pointer navigation use the same validation.
  function advanceActivity(){
    if(S.onboarded||OB.step!==0)return;
    if(!keepWords() || !S.goals.length)return;
    state.baseline=null;
    journey.manual();
    go(2);
  }
  document.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.isComposing||e.target.id!=='fv-words')return;
    e.preventDefault();
    advanceActivity();
  });
  document.addEventListener('submit',e=>{
    if(e.target.id!=='fv-form')return;
    e.preventDefault();advanceActivity();
  });
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-fv]');
    if (!el || S.onboarded) return;
    if(el.dataset.fv==='ideas'&&OB.step===0&&!keepWords())return;
    if(el.dataset.fv==='remove'&&OB.step===0){
      picksForSetup.remove(el.dataset.key);
      selectedChanged();
      ($('fv-chosen').querySelector('button') || $('fv-choice')).focus({preventScroll:true});
      return;
    }
    if (journey.handle(el)) return;
    switch(el.dataset.fv){
      case 'continue':advanceActivity();break;
      case 'example':selectActivity(el.dataset.key,true);break;
      case 'add':
        if(keepWords(true))$(picksForSetup.full()?'fv-next':'fv-words').focus();
        break;
      case 'activity':go(0);break;
      case 'city':go(2);break;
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
      case 'calendar':{
        const row=plot.list[cursor];
        if (+row.start < Date.now()-60000) {render();toast('That time has passed.');break;}
        if (row===plot.first) calendarSheet(OB.firstSuggestion);
        else {
          const w={...row,id:'find:'+row.goal.want+':'+(+row.start),at:row.start,oneOff:true};
          FOUND[w.id]=w;
          calendarSheet(w);
        }
        break;
      }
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
    if (!S.onboarded && OB.step!==3) return;
    if (layer.innerHTML && !layer.querySelector('.fw')) closeSheet();
    render();
    journey.updateWeek();
  }
  async function check(skip) {
    const pending=calendar.check(skip);
    refreshView();
    await pending;
    refreshView();
  }
  function cityChosen() {
    if (calendar.requested()) check();
    else render();
  }
  function expire() {
    if (calendar.refresh()) refreshView();
  }
  document.addEventListener('click', e=>{
    const control=e.target.closest('[data-fi]');
    if (!control) return;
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
  return {page,...journey,cityChosen,refresh:calendar.refresh,commit,positions,
    covers:(start,end)=>calendar.covers(start,end)&&journey.available(start,end),pending:calendar.pending,closed:calendar.closed};
}
