// An activity and a city are enough to see a first wave. A saved chart
// can inform the ideas, but choosing one never requires birth details.
function createFocusJourney({state,art,head,go,image,forActivity,arrow,pick,$,currentWave,calendar,picksForSetup:selection}){
  const reading=YouReading.intake;
  const model=weeklyFocusModel({P,Sky,Search:WaveSearch,read:reading.read});
  const week=createFocusWeek({model,art,currentWave,calendar,selection});
  const savedBirth=S.birth;
  const sample={date:'1990-02-14',time:'09:30',city:'Austin',lat:30.2672,lon:-97.7431,
    tz:'America/Chicago',utc:'1990-02-14T15:30:00.000Z'};
  let sampleUTC='', fromIdeas=false, chartForIdeas=false, focusID='', edits={};
  const allIdeas=()=>model.ideas(natal(),!!S.birth?.time,new Date(),tz());
  const freshIdeas=()=>allIdeas().filter(q=>!S.goals.some(gl=>actOf(gl)===q.act));
  const isSample=()=>!!sampleUTC && S.birth?.utc===sampleUTC;
  const where=s=>isSample()?'Sample chart':s;
  const smallMap=`<svg viewBox="0 0 78 78" aria-hidden="true" class="ff-map">
    <g stroke="currentColor" stroke-width="1.45" fill="none">
      <circle cx="39" cy="39" r="29" opacity=".75" stroke-dasharray="1.5 4"/>
      <circle cx="39" cy="39" r="17" opacity=".55"/>
      <ellipse cx="39" cy="39" rx="37" ry="14.5" transform="rotate(-37 39 39)"/>
    </g>
    <g fill="var(--fv-gold)"><circle cx="39" cy="39" r="7"/><circle cx="14" cy="62.5" r="4"/>
      <path d="M60 1Q60.5 10.2 68 11Q60.5 11.8 60 21Q59.4 11.8 52 11Q59.4 10.2 60 1Z"/>
      <path d="M9 15Q9.5 20 14 20.5Q9.5 21 9 26Q8.5 21 4 20.5Q8.5 20 9 15Z"/>
    </g><circle cx="52" cy="50" r="3.6" fill="currentColor"/>
  </svg>`;
  const motif=key=>art[key] || art[({trail:'weight',leaf:'flower',bowl:'cups',tools:'book',starburst:'lyre'})[key]] || art.book;
  const entry=(act,title,sub,graphic=smallMap)=>`<button type="button" class="ff-invite" data-fv="${act}">
     ${graphic}<span>${esc(title)}${sub?`<small>${esc(sub)}</small>`:''}</span>${art.arrow}</button>`;
  function start(ideas){
    fromIdeas=ideas;
    state.baseline=null;
    PLAN=null;
    go(S.loc?3:2);
  }
  function chart(){
    const b=isSample()?{}:(S.birth || {});
    const fixed=Number.isFinite(b.offset);
    const hasZone=fixed || !!b.tz && !CITIES.some(c=>c[0]===b.city && c[3]===b.tz);
    const city=CITIES.map((c,i)=>({c,i})).sort((a,b)=>a.c[0].localeCompare(b.c[0],'en'));
    const zones=Array.from(new Set([...(Intl.supportedValuesOf?.('timeZone') || []),...TZS,'UTC',b.tz].filter(Boolean))).sort();
    const example=isSample()?'Back to the sample':'Try a sample chart';
    const editing=!!natal()&&!isSample();
    const title=chartForIdeas?'What’s in focus this week?':editing?'Edit birth details':'Does my timing change?';
    const intro=chartForIdeas?'We’ll compare the planets this week with their positions when you were born to suggest up to three activities.':
      editing?'We’ll use these details for this preview only.':'We’ll check the planets linked to your activity against your birth chart and show you whether your first pick changes.';
    return head(chartForIdeas?'ideas':'result','Birth chart')+`<section class="fv-main ff-birth">
      ${!chartForIdeas&&S.goals[0]?forActivity():''}
      <h1>${title}</h1>
      <p class="fv-intro">${intro}</p>
      ${savedBirth && (S.birth!==savedBirth || S.chartPaused)?'<button class="fv-link" type="button" data-fv="saved-chart">Use my saved Astrowaves chart</button>':''}
      <button type="button" class="fv-link" data-fv="compass-chart">Use my Compass chart</button>
      <div id="fi-chart-status" role="status" class="small"></div>
      <form class="fv-birth" id="ff-birth">
        <div class="ff-fields">
          <label for="b-date">Birth date<input id="b-date" type="date" min="1000-01-01" max="${esc(WaveSearch.iso(new Date(),tz()))}" value="${esc(b.date||'')}" required></label>
          <label for="b-time">Time <span>if known</span><input id="b-time" type="time" value="${esc(b.time||'')}"></label>
        </div>
        <div class="field" id="ff-city" ${hasZone?'hidden':''}>
          <label for="b-city">City near your birthplace</label>
          <select id="b-city"><option value="">Choose a city</option>${city.map(({c,i})=>`<option value="${i}"${hasZone?'':pick(c[0],b.city)}>${esc(c[0])}</option>`).join('')}</select>
        </div>
        <div class="field" id="ff-zone" ${hasZone?'':'hidden'}>
          <label for="b-tz">Time zone where you were born</label>
          <select id="b-tz"><option value="">Choose a time zone</option>${fixed?`<option value="fixed" selected>${esc(offsetLabel(b.offset))} at birth</option>`:''}${zones.map(z=>`<option value="${esc(z)}"${hasZone&&!fixed?pick(z,b.tz):''}>${esc(z.replaceAll('_',' '))}</option>`).join('')}</select>
        </div>
        <button type="button" class="ff-text" data-fv="zone">${hasZone?'Choose a city instead':'Use a time zone instead'}</button>
        <p id="b-error" role="alert"></p>
        <p class="small">If you don’t know the time, we’ll use noon and skip the Moon’s birth position.</p>
        <button type="button" class="fv-cta" data-act="birth">${chartForIdeas?'Show my ideas':editing?'Update my wave':'Compare my times'} ${arrow}</button>
      </form>
      <button type="button" data-fv="sample" class="fv-link">${example}</button>
      <p class="small ff-privacy">Changes here last until you exit or refresh.</p>
    </section>`;
  }
  // Keep the shipped app’s UTC conversion and birth-time handling. Both
  // complete and partial forms must have a city or an explicit time zone.
  document.addEventListener('click',e=>{
    if(!e.target.closest('#ff-birth [data-act="birth"]'))return;
    const byZone=$('ff-city').hidden;
    const date=$('b-date'),time=$('b-time'),loc=byZone?$('b-tz'):$('b-city');
    const invalid=!date.value || !date.validity.valid?date:!time.validity.valid?time:!loc.value?loc:null;
    if(invalid){
      e.preventDefault();e.stopImmediatePropagation();
      for(const input of [date,time,loc]) input.removeAttribute('aria-invalid');
      invalid.setAttribute('aria-invalid','true');
      invalid.setAttribute('aria-describedby','b-error');
      $('b-error').textContent=invalid===date?'Enter a birth date no later than today.':invalid===time?
        'Enter a time or leave it blank.':byZone?'Choose the time zone where you were born.':'Choose a nearby city or switch to a time zone.';
      invalid.focus();
    }
  },true);
  document.addEventListener('submit',e=>{
    if(e.target.id!=='ff-birth')return;
    e.preventDefault();
    e.target.querySelector('[data-act="birth"]').click();
  });
  function afterBirth(){
    S.chartPaused=false;
    sampleUTC=''; resetIdeas();
    OB.step=chartForIdeas?6:3;
    chartForIdeas=false;
  }
  async function importBirth(button) {
    const message=$('fi-chart-status');
    button.disabled=true;
    message.textContent='Looking for your chart in Compass…';
    const response=await readCompassBirth(compassOwner()).catch(()=>({error:'offline'}));
    if (!button.isConnected || OB.step!==5 || S.onboarded) return;
    button.disabled=false;
    if(response.birth) {
      S.birth=response.birth; afterBirth(); save(); render();
      return;
    }
    message.textContent=({
      empty:'There’s no birth chart in this Compass account.',
      session:'Sign in to Compass in this browser to use your chart.',
      invalid:'Check the birth date and time zone in Compass or enter them below.',
      offline:'Your Compass chart couldn’t load. You can retry or enter the details below.'
    })[response.error];
    if (response.error==='session') message.insertAdjacentHTML('beforeend',' <a href="/" target="_blank" rel="noopener noreferrer">Open Compass</a>');
  }
  function resetIdeas(){
    selection.forgetReasons(); focusID=''; edits={};
  }
  function asGoal(idea){
    return {want:idea.profile.want,flavor:idea.act,label:edits[idea.id]?.trim()||idea.title,times:2,per:'any',show:'best'};
  }
  function ideasNow(){
    if(S.onboarded)return freshIdeas();
    const matches=allIdeas();
    return matches.length?matches:model.starters;
  }
  function reason(idea,folded=false){
    const x=idea.x;
    const link=WaveChart.connection(idea.act,x.planet);
    const names=x.body===x.planet ? x.body+(x.now?' at birth and now':' at birth and this week') :
      (x.body==='Sun'?'The Sun':x.body)+(isSample()?' and the birth position of ':' and your ')+x.planet;
    const aspect=isSample()?reading.aspectText(x)
      .replace('your '+x.planet,'the birth position of '+x.planet)
      .replace('when you were born','at birth in the sample chart'):reading.aspectText(x);
    const explanation=reading.why(asGoal(idea),x);
    const why=(isSample()?explanation.replace('your birth chart','the sample chart').replace('your birth position','the sample birth position'):explanation)
      .replace('Why this reading?','Why this idea?')
      .replace(esc(link)+' ',()=>folded?'':esc(aspect)+' ')
      .replace('This reading follows the same planet as it moves through the sky today.','')
      .replace('<p></p>','');
    const contact=`<div class="ff-contact">${reading.orbit(x)}<div><div class="ff-date">${esc(reading.range(x))}</div>
        <strong>${esc(names)}</strong>${folded?'':`<p>${esc(link)}</p>`}</div>
      </div>`;
    if(!folded)return `<div class="ff-reason">${contact}${why}</div>`;
    // Show the actual connection before asking anyone to open the diagram.
    return `<div class="ff-clue"><div class="ff-date">${esc(reading.range(x))}</div>
      <p>${esc(aspect)} ${esc(link)}</p>
      ${why.replace('</summary>',()=>'</summary>'+contact+reading.estimate())}</div>`;
  }
  function ideaToggle(q){
    if(S.onboarded)return '';
    const gl=selection.taken(q.profile.want), on=!!gl&&actOf(gl)===q.act;
    const unavailable=!on&&(selection.full()||!!gl);
    return `<button type="button" class="ff-toggle" data-fv="toggle-idea" data-key="${esc(q.id)}"
      aria-label="${esc(q.title)}" aria-pressed="${on}"${unavailable?' disabled':''}>${on?art.check:'<span aria-hidden="true">+</span>'}</button>`;
  }
  function rail(ideas,active){
    return ideas.map(q=>{
      const current=q.id===active.id;
      const title=`${motif(q.icon)}<span>${esc(q.title)}</span>${q.minutes?`<small>${q.minutes} min</small>`:''}`;
      const toggle=ideaToggle(q);
      const same=selection.taken(q.profile.want);
      const prior=!S.onboarded&&same&&actOf(same)===q.act&&same.label!==q.title?same.label:'';
      if(!current) return `<div class="ff-line"><button type="button" class="ff-row" data-fv="other" data-key="${esc(q.id)}" aria-expanded="false">${title}${art.down}</button>${toggle}</div>`;
      return `<article class="ff-idea">
        <div class="ff-line"><h2 class="ff-row" tabindex="-1" id="ff-idea">${title}</h2>${toggle}</div>
        <p class="ff-proposal">${esc(q.x?activityPrompt(q.act,q.x.angle):q.prompt)}</p>
        ${q.x?reason(q,!S.onboarded):''}
        ${!S.onboarded && same && actOf(same)!==q.act?`<button class="ff-text" type="button" data-fv="replace-idea" data-key="${esc(q.id)}">Use this instead of “${esc(goalName(same))}”</button>`:`<details class="ff-name" ${edits[q.id]?'open':''}><summary>Put it in my own words</summary>
          <label for="ff-word">I’ll use the timing for ${esc(q.profile.name.toLowerCase())}.</label>
          <input id="ff-word" maxlength="140" autocomplete="off" placeholder="${esc(q.title)}" value="${esc(edits[q.id]??prior)}">
        </details>`}
        ${S.onboarded || !S.goals.length?`<button type="button" class="fv-cta" data-fv="take" data-key="${esc(q.id)}">${S.onboarded?'Try this once':'Find a time for this'} ${arrow}</button>`:''}
        ${S.onboarded && canAdd(q)?`<button type="button" class="fv-link" data-fv="add-idea" data-key="${esc(q.id)}">Add to my activities</button>`:''}
      </article>`;
    }).join('');
  }
  function ideas(){
    const list=ideasNow(), active=list.find(i=>i.id===focusID)||list[0];
    focusID=active?.id||'';
    const personal=!!active?.x;
    const origin=personal?`<details class="ff-how"><summary>${isSample()?'From the sample chart':'From your birth chart'}</summary>
      <p>Over the next seven days, we look for a planet that comes close to a particular angle with a planet in the birth chart. Astrologers call that a transit.</p>
      <p>We give more weight to transits happening now, those that reach the exact angle this week and those involving slower planets. Each idea draws on a different planet in the birth chart.</p>
      <p>Your calendar comes in once you’ve chosen what to make time for.</p>
      <button type="button" class="ff-text" data-fv="ideas-chart">${isSample()?'Use my own chart':'Edit birth details'}</button>
      <button type="button" class="ff-text" data-fv="general">Show general ideas</button></details>` :
      `${natal()?'<p class="small">Your chart didn’t suggest a particular activity this week, so here are a few ideas to try.</p>':''}
        <button type="button" class="ff-chart-link" data-fv="ideas-chart">${smallMap}<span>${natal()?'Check my birth details':'See ideas from my birth chart'}</span>${art.arrow}</button>`;
    return head('opening',where('Help me choose'))+`<section class="fv-main ff-ideas">
      <h1>Ideas for this week</h1>
      ${origin}
      <div class="fv-pick-label"><span class="small">Choose 1 to 3 activities</span><span class="small" role="status">${S.goals.length?S.goals.length+' selected':''}</span></div>
      <div id="ff-list">${rail(list,active)}</div>
      ${S.goals.length?`<div id="fv-chosen">${selection.tray()}</div>
        <button type="button" class="fv-cta" data-fv="continue-ideas">${selection.nextLabel()} ${arrow}</button>`:''}
      <button type="button" class="fv-link" data-fv="own">Choose my own activity</button>
    </section>`;
  }
  function result({gl,w,chart,comparison}){
    const idea=selection.ideaFor(gl);
    const backToIdeas=`<button class="fv-link" type="button" data-fv="ideas">See the other ideas</button>`;
    const chartOptions=`${isSample()?'':'<button type="button" class="fv-link" data-fv="replace-chart">Edit birth details</button>'}
      <button type="button" class="fv-link" data-fv="pause-chart">Try without ${isSample()?'the sample':'my'} chart</button>`;
    let personal='';
    if(!natal()) personal=w?entry('chart','Would my first pick change?','Compare times with your birth chart.'):'';
    else if(idea?.x) personal=`<details class="ff-reminder"><summary>Why this activity this week? ${art.down}</summary>
      <p>${esc(activityPrompt(idea.act,idea.x.angle))}</p>${reason(idea)}
      <p class="small">This transit suggested the activity, while the timing also takes the sky over your city into account.</p>
      ${backToIdeas}${chartOptions}</details>`;
    else personal=`<details class="ff-reminder"><summary>${isSample()?'What’s in the sample chart?':'What’s happening in my chart?'} ${art.down}</summary>
      ${YouReading.first(gl) || '<p>There’s no clear reading for this activity with the details you gave us.</p>'}${chartOptions}</details>`;
    const label=S.goals.length>1?'Your waves':'Your first wave';
    return head(fromIdeas?'ideas':'activity',where(label))+`<section class="fv-main fv-final">
      ${selection.heading(gl,idea?motif(idea.icon):art[image(actOf(gl))])}
      ${chart}
      <div id="fv-compare">${comparison}</div>
      ${calendar.closed()?'':personal}
      ${calendar.panel()}
      ${week.conflicts()}
      ${calendar.closed()?personal:''}
      ${week.invitation()}
      <button class="fv-cta" type="button" data-act="ob-done">See my day ${arrow}</button>
      ${w?`<button class="fv-link" type="button" data-fv="calendar">Calendar options for <span id="fv-stamp">${esc(tm(w.offered || w.at || w.start))}</span></button>`:''}
      ${isSample()?'<button class="fv-link" type="button" data-fv="replace-chart">Use my own chart</button>':''}
    </section>`;
  }
  function handle(el){
    const a=el.dataset.fv;
    switch(a){
      case 'general':case 'pause-chart':
        if(isSample()){S.birth=savedBirth;sampleUTC=''}
        S.chartPaused=true;resetIdeas();state.baseline=null;
        save();go(a==='general'?6:3);break;
      case 'opening':case 'own':
        if(isSample() && a==='own'){S.birth=savedBirth;S.chartPaused=true;sampleUTC='';resetIdeas()}
        state.baseline=null;
        save();go(0);break;
      case 'show-wave':case 'early-week':{
        const i=$('ob-city').value;
        if(i==='')break;
        const [city,lat,lon,tz]=CITIES[+i] || [];
        useCity(i==='saved'||city===S.loc?.city?S.loc:{city,lat,lon,tz});
        if (a==='early-week') week.open(true);
        break;
      }
      case 'saved-chart':S.birth=savedBirth;afterBirth();save();render();break;
      case 'compass-chart':importBirth(el);break;
      case 'zone':{
        const byZone=!$('ff-city').hidden;
        $('ff-city').hidden=byZone;$('ff-zone').hidden=!byZone;
        $('b-city').value='';$('b-tz').value='';
        el.textContent=byZone?'Choose a city instead':'Use a time zone instead';
        $('b-error').textContent='';
        $(byZone?'b-tz':'b-city').focus();
        break;
      }
      case 'sample':{
        if(!isSample()){
          S.birth={...sample}; sampleUTC=sample.utc;
          resetIdeas(); S.chartPaused=false;
          save();
        }
        go(chartForIdeas?6:3);chartForIdeas=false;break;
      }
      case 'ideas-chart':chartForIdeas=true;state.baseline=null;go(5);break;
      case 'replace-chart':chartForIdeas=false;go(5);break;
      case 'ideas':chartForIdeas=false;go(6);break;
      case 'remove':
        selection.remove(el.dataset.key);render();
        ($('fv-chosen')?.querySelector('button')||$('ff-idea'))?.focus({preventScroll:true});
        break;
      case 'continue-ideas':
        if(S.goals.length)start(true);
        break;
      case 'other':{
        const list=ideasNow(),active=list.find(i=>i.id===el.dataset.key);
        if(!active){if(S.onboarded)revisit();else go(6);break}
        focusID=active.id;
        $('ff-list').innerHTML=rail(list,active);
        $('ff-idea').focus({preventScroll:true});
        if($('ff-idea').getBoundingClientRect().bottom>innerHeight*.55) $('ff-idea').scrollIntoView({block:'start'});
        break;
      }
      case 'toggle-idea':case 'replace-idea':case 'take':{
        const idea=ideasNow().find(i=>i.id===el.dataset.key);
        if(!idea){go(6);break}
        const other=selection.taken(idea.profile.want);
        if(a==='toggle-idea' && other && actOf(other)===idea.act)selection.remove(other.want);
        else {
          const issue=selection.put(asGoal(idea),idea,a==='replace-idea'&&!!other);
          if(issue){toast(issue);break}
        }
        if(a==='take'){start(true);break}
        render();
        app.querySelector(`[data-fv="toggle-idea"][data-key="${idea.id}"]`)?.focus({preventScroll:true});
        break;
      }
      default:return false;
    }
    return true;
  }
  document.addEventListener('input',e=>{
    if(e.target.id!=='ff-word')return;
    edits[focusID]=e.target.value;
    if(S.onboarded)return;
    const q=ideasNow().find(i=>i.id===focusID), gl=q&&selection.taken(q.profile.want);
    if(!gl || actOf(gl)!==q.act)return;
    selection.put(asGoal(q),q,true);
    $('fv-chosen').innerHTML=selection.tray();
  });
  function connected(){
    const gl=selection.active(), chosen=selection.ideaFor(gl);
    if(S.birth && !S.chartPaused && chosen?.x)reading.follow(gl,chosen.x);
  }
  const canAdd=q=>!S.goals.some(g=>g.want===q.profile.want) && (plusOn()||S.goals.length<2);
  function returnIdeas(){
    if(!natal()||!freshIdeas().length)return '';
    return `<button type="button" class="ff-return" data-ff-return>${art.star}<span>What else fits this week?</span>${art.arrow}</button>`;
  }
  function revisit(){
    const list=freshIdeas(),active=list[0];
    if(!active){closeSheet();render();return}
    focusID=active.id;
    sheet(`<section class="fv ff ff-ideas ff-revisit"><h2>Ideas for this week</h2>
      <p class="small">${isSample()?'You can try an idea from the sample chart without changing your activities.':'You can try an idea once without changing your activities.'}</p>
      <div id="ff-list">${rail(list,active)}</div>${reading.estimate()}</section>`);
  }
  document.addEventListener('click',e=>{
    if(!S.onboarded)return;
    if(e.target.closest('[data-ff-return]')){revisit();return}
    const el=e.target.closest('.ff-revisit [data-fv]');
    if(!el)return;
    if(el.dataset.fv==='other'){handle(el);return}
    const idea=freshIdeas().find(q=>q.id===el.dataset.key);
    if(!idea){revisit();return}
    const gl=asGoal(idea);
    if(el.dataset.fv==='add-idea' && canAdd(idea)){goalSheet(null,gl);return}
    if(el.dataset.fv==='take'){
      FIND={text:gl.label,want:gl.want,act:idea.act,label:gl.label,oneOff:true,when:idea.x.now?'week':'day',
        day:idea.x.now?null:WaveSearch.iso(new Date(idea.x.from),tz())};
      findSheet();
    }
  });
  function badge(){
    const label=isSample()?'Sample chart · '+esc(S.loc.city):'Setup preview';
    return `<div class="ff-badge">
      <div class="between"><strong>${label}</strong><button class="ff-text" data-fi="restart">Restart</button><a class="fi-exit" href="./">Exit</a></div>
      <span>Changes here last until you exit or refresh.</span>
      ${calendar.closed() || (calendar.status()!=='off' && !calendar.checked())?calendar.panel():calendar.checked()?`<details><summary>${calendar.summary()}</summary>${calendar.panel()}</details>`:''}
      ${week.conflicts()}
      </div>`;
  }
  return {start,current:week.current,preview:week.preview,prune:week.prune,chart,ideas,afterBirth,handle,result,where,badge,connected,returnIdeas,isSample,
    shortcut:()=>`<button type="button" class="fv-link" id="ff-available" data-fv="early-week" ${(state.city??S.loc?.city)?'':'disabled'}>Choose days for this week</button>`,
    backTo:()=>fromIdeas?'ideas':'activity',busyFor:week.busyFor,available:week.available,
    today:week.today,week:week.openWeek,summary:week.summary,project:week.project,hasWeek:week.hasWeek,updateWeek:week.update};
}
