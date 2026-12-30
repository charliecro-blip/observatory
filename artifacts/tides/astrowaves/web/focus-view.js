// Follow a transit to an everyday activity, or start with an activity.
// Either way the usual finder chooses the time over the user's city.
function createFocusJourney({state,art,head,go,image,forActivity,arrow,pick,$,currentWave,calendar}){
  const reading=YouReading.intake;
  const model=weeklyFocusModel({P,Sky,Search:WaveSearch,read:reading.read});
  const week=createFocusWeek({model,art,currentWave,calendar});
  const savedBirth=S.birth;
  const sample={date:'1990-02-14',time:'09:30',city:'Austin',lat:30.2672,lon:-97.7431,
    tz:'America/Chicago',utc:'1990-02-14T15:30:00.000Z'};
  let source='opening', chartBack='opening', sampleUTC='', chosen=null, focusID='', edits={};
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
     ${graphic}<span>${esc(title)}<small>${esc(sub)}</small></span>${art.arrow}</button>`;
  function invite(){
    const readChart=!!natal();
    return entry(readChart?'ideas':'discover','Help me choose',
      readChart?where(S.birth===savedBirth?'See what my saved chart suggests for this week.':'See what my chart suggests for this week.'):'Get ideas for this week from my birth chart.')+
      (readChart?`<button class="fv-link" type="button" data-fv="remove-chart">Continue without ${isSample()?'the sample':'my'} chart</button>`:'')+
      `<div class="ff-divider">Or pick an activity</div>`;
  }
  function chart(){
    const early=source==='opening', b=isSample()?{}:(S.birth || {});
    const fixed=Number.isFinite(b.offset);
    const hasZone=fixed || !!b.tz && !CITIES.some(c=>c[0]===b.city && c[3]===b.tz);
    const city=CITIES.map((c,i)=>({c,i})).sort((a,b)=>a.c[0].localeCompare(b.c[0],'en'));
    const zones=Array.from(new Set([...(Intl.supportedValuesOf?.('timeZone') || []),...TZS,'UTC',b.tz].filter(Boolean))).sort();
    const example=isSample()?'Back to the sample':'Try a sample chart';
    const lead=early ? 'We’ll compare the planets this week with where they were when you were born and suggest a few activities to try.' :
      'We’ll check the planets linked to your activity against your birth chart and show you whether your first pick changes.';
    return head(chartBack,'Birth chart')+`<section class="fv-main ff-birth">
      ${early?'':forActivity()}
      <h1>${early?'What’s in focus this week?':'Does my timing change?'}</h1>
      <p class="fv-intro">${lead}</p>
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
        <button type="button" class="fv-cta" data-act="birth">${early?'Show me some ideas':'Compare my times'} ${arrow}</button>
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
    OB.step=source==='opening'?6:3;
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
    chosen=null; focusID=''; edits={};
  }
  function asGoal(idea){
    return {want:idea.profile.want,flavor:idea.act,label:edits[idea.id]?.trim()||idea.title,times:2,per:'any',show:'best'};
  }
  function ideasNow(){
    return S.onboarded?freshIdeas():allIdeas();
  }
  function reason(idea){
    const x=idea.x;
    const link=WaveChart.connection(idea.act,x.planet);
    const names=x.body===x.planet ? x.body+(x.now?' at birth and now':' at birth and this week') :
      (x.body==='Sun'?'The Sun':x.body)+' and your '+x.planet;
    const why=reading.why(asGoal(idea),x)
      .replace('Why this reading?','Why this idea?')
      .replace(esc(link)+' ',esc(reading.aspectText(x))+' ')
      .replace('This reading follows the same planet as it moves through the sky today.','');
    return `<div class="ff-reason">
      <div class="ff-contact">${reading.orbit(x)}<div><div class="ff-date">${esc(reading.range(x))}</div>
        <strong>${esc(names)}</strong><p>${esc(link)}</p></div>
      </div>${why}</div>`;
  }
  function rail(ideas,active){
    return ideas.map(q=>{
      const current=q.id===active.id;
      const title=`${motif(q.icon)}<span>${esc(q.title)}</span>`;
      if(!current) return `<button type="button" class="ff-row" data-fv="other" data-key="${esc(q.id)}" aria-expanded="false">${title}${art.down}</button>`;
      return `<article class="ff-idea">
        <h2 class="ff-row" tabindex="-1" id="ff-idea">${title}</h2>
        <p class="ff-proposal">${esc(activityPrompt(q.act,q.x.angle))}</p>
        ${reason(q)}
        <details class="ff-name" ${edits[q.id]?'open':''}><summary>Put it in my own words</summary>
          <label for="ff-word">I’ll use the timing for ${esc(q.profile.name.toLowerCase())}.</label>
          <input id="ff-word" maxlength="140" autocomplete="off" placeholder="${esc(q.title)}" value="${esc(edits[q.id]||'')}">
        </details>
        <button type="button" class="fv-cta" data-fv="take" data-key="${esc(q.id)}">${S.onboarded?'Try this once':'Find a time for this'} ${arrow}</button>
        ${S.onboarded && canAdd(q)?`<button type="button" class="fv-link" data-fv="add-idea" data-key="${esc(q.id)}">Add to my activities</button>`:''}
      </article>`;
    }).join('');
  }
  function ideas(){
    const list=ideasNow(), active=list.find(i=>i.id===focusID)||list[0];
    focusID=active?.id||'';
    return head('opening',where('Your birth chart'))+`<section class="fv-main ff-ideas">
      <h1>Ideas for this week</h1>
      ${isSample()?`<div class="ff-sample"><span>Feb 14, 1990 · Austin</span>
        <button class="ff-text" type="button" data-fv="replace-chart">Use my chart</button></div>`:''}
      ${active?`<div id="ff-list">${rail(list,active)}</div>`:
        '<p>We didn’t find a close link between the sky this week and the parts of your chart we use for these activities.</p>'}
      <button type="button" class="fv-link" data-fv="own">Choose my own activity</button>
      ${reading.estimate()}
      <details class="ff-how"><summary>How did you choose?</summary><p>We look for a moving planet that comes close to a particular angle with a planet in your birth chart. Astrologers call that a transit. We look at the next seven days and give more weight to close angles and slower planets.</p>
      <p>Each idea uses a different part of your chart. Once you choose one, the sky over your city and your birth chart help us find a time for it.</p></details>
      ${isSample()?'':'<button type="button" class="fv-link" data-fv="replace-chart">Edit birth details</button>'}
    </section>`;
  }
  function result({gl,w,chart,comparison}){
    const idea=chosen && chosen.act===actOf(gl)?chosen:null;
    const backToIdeas=`<button class="fv-link" type="button" data-fv="ideas">See the other ideas</button>`;
    let personal='';
    if(!natal()) personal=entry('chart','Would my first pick change?','Compare times with your birth chart.');
    else if(idea) personal=`<details class="ff-reminder"><summary>Why this activity this week? ${art.down}</summary>
      <p>${esc(activityPrompt(idea.act,idea.x.angle))}</p>${reason(idea)}
      <p class="small">This transit suggested the activity, while the timing also takes the sky over your city into account.</p>
      ${backToIdeas}</details>`;
    else personal=`<details class="ff-reminder"><summary>What’s happening in my chart? ${art.down}</summary>
      ${YouReading.first(gl) || '<p>There’s no clear reading for this activity with the details you gave us.</p>'}</details>`;
    return head('city',where('Your first wave'))+`<section class="fv-main fv-final">
      <h1 class="fv-title">${idea?motif(idea.icon):art[image(state.activity)]} <span>${esc(goalName(gl))}</span></h1>
      ${chart}
      <div id="fv-compare">${comparison}</div>
      ${calendar.closed()?'':personal}
      ${calendar.panel()}
      ${calendar.closed()?personal:''}
      ${week.invitation(gl,w)}
      <button class="fv-cta" type="button" data-act="ob-done">See my day ${arrow}</button>
      ${w?`<button class="fv-link" type="button" data-fv="calendar">Calendar options for <span id="fv-stamp">${esc(tm(w.offered || w.at || w.start))}</span></button>`:''}
      ${isSample()?'<button class="fv-link" type="button" data-fv="replace-chart">Use my own chart</button>':''}
    </section>`;
  }
  function handle(el){
    const a=el.dataset.fv;
    switch(a){
      case 'remove-chart':
        delete S.birth;sampleUTC='';resetIdeas();state.baseline=null;
        save();go(0);break;
      case 'opening':case 'own':
        if(isSample() && a==='own'){delete S.birth;sampleUTC='';resetIdeas()}
        S.goals=[];chosen=null;state.baseline=null;
        state.activity=state.text.trim()?(WaveSearch.match(state.text)?.act||state.explicit):state.explicit;
        save();go(0);break;
      case 'show-wave':case 'early-week':{
        const i=$('ob-city').value;
        if(i==='')break;
        const [city,lat,lon,tz]=CITIES[+i] || [];
        useCity(i==='saved'?S.loc:{city,lat,lon,tz});
        if (a==='early-week') week.open(true);
        break;
      }
      case 'saved-chart':S.birth=savedBirth;afterBirth();save();render();break;
      case 'compass-chart':importBirth(el);break;
      case 'discover':
        source='opening';chartBack='opening'; go(5);break;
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
        go(source==='opening'?6:3);break;
      }
      case 'replace-chart':
        source=OB.step===3?'result':'opening';
        chartBack=source==='result'?'result':'ideas';
        go(5);break;
      case 'ideas':
        source='opening';go(6);break;
      case 'other':{
        const list=ideasNow(),active=list.find(i=>i.id===el.dataset.key);
        if(!active){if(S.onboarded)revisit();else go(6);break}
        focusID=active.id;
        $('ff-list').innerHTML=rail(list,active);
        $('ff-idea').focus({preventScroll:true});
        if($('ff-idea').getBoundingClientRect().bottom>innerHeight*.55) $('ff-idea').scrollIntoView({block:'start'});
        break;
      }
      case 'take':{
        const idea=ideasNow().find(i=>i.id===el.dataset.key);
        if(!idea){go(6);break}
        chosen=idea;
        const gl=asGoal(chosen);
        S.goals=[gl];state.activity=gl.flavor;
        state.baseline=null;
        save();go(2);break;
      }
      default:return false;
    }
    return true;
  }
  document.addEventListener('input',e=>{
    if(e.target.id==='ff-word') edits[focusID]=e.target.value;
  });
  function connected(){
    if(S.birth && chosen && S.goals[0] && actOf(S.goals[0])===chosen.act)reading.follow(S.goals[0],chosen.x);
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
    const label=isSample()?'Sample chart · Austin':'Setup preview';
    return `<div class="ff-badge">
      <div class="between"><strong>${label}</strong><button class="ff-text" data-fi="restart">Restart</button><a class="fi-exit" href="./">Exit</a></div>
      <span>Changes here last until you exit or refresh.</span>
      ${calendar.pending()||calendar.closed()?calendar.panel():calendar.checked()?`<details><summary>${calendar.summary()}</summary>${calendar.panel()}</details>`:''}
      </div>`;
  }
  return {invite,chart,ideas,afterBirth,handle,result,where,badge,connected,returnIdeas,
    shortcut:()=>`<button type="button" class="fv-link" id="ff-available" data-fv="early-week" ${(state.city??S.loc?.city)?'':'disabled'}>Choose days for this week</button>`,
    manual(){chosen=null},backTo:()=>chosen?'ideas':'activity',
    later(){source='result';chartBack='result'},
    today:week.today,week:week.openWeek,summary:week.summary,project:week.project,hasWeek:week.hasWeek,updateWeek:week.update};
}
