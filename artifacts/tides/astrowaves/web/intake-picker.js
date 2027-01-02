// Picking, describing an activity and asking for ideas are alternate routes.
// A checkbox always toggles a choice, even after an unfinished custom draft.
function createIntakePicker({art,reminders,head,go,image,arrow,$,selection,journey,calendar,thumbnail,ready}){
  const examples=[
    ['first-draft','Write','pen'],['train-hard','Train','weight'],['deep-rest','Rest','flower']
  ];
  const shortcuts=examples.map(([act])=>WaveSearch.profile(act));
  const favorites=['creative-practice','gentle-movement','deep-work','call-family','meditate'];
  let expanded=false,matched='',explicit='',lastMinute=0,lastRevision=-1;
  const words=()=>$('fv-words').value.trim();
  const profile=()=>WaveSearch.profile(explicit||matched);
  const goal=(a,label=a.name)=>({want:a.want,flavor:a.act,label,times:2,per:'any',show:'best'});
  const normal=s=>s.trim().toLowerCase();
  function options(list,chosen='',groups=false){
    const row=x=>`<option value="${esc(x.act)}"${x.act===chosen?' selected':''}>${esc(x.name)}</option>`;
    if(!groups)return list.map(row).join('');
    return [...new Set(list.map(x=>x.group))].map(group=>
      `<optgroup label="${esc(group)}">${list.filter(x=>x.group===group).map(row).join('')}</optgroup>`).join('');
  }
  function menu(){
    const other=x=>!shortcuts.some(a=>a.act===x.act) && !selection.taken(x.want);
    const list=expanded?WaveSearch.activities:favorites.map(id=>WaveSearch.profile(id));
    return '<option value="" selected disabled>More activities</option>'+options(list.filter(other),'',expanded)+
      (expanded?'':'<option value="+">All activities…</option>');
  }
  function row(a,title,motif,chosen){
    const want=esc(a.want), selected=!!chosen, reply='fv-reply-'+want;
    const name=chosen && (chosen.label!==a.name || actOf(chosen)!==a.act) ? goalName(chosen) : title;
    const picture=chosen?image(actOf(chosen)):motif;
    const preview=selected&&S.loc;
    return `<label class="fv-row" data-picture="${picture}">
      ${art[picture]}<span class="fv-name">${esc(name)}</span>
      ${preview?`<span class="fv-reply" id="${reply}" aria-live="polite" aria-atomic="true">Finding a time…</span>`:''}
      <input type="checkbox" id="fv-pick-${want}" name="fv-pick" aria-label="${esc(name)}"
        data-fv="${selected?'remove':'example'}" data-key="${selected?want:esc(a.act)}"
        ${selected?'checked':''}${preview?` aria-describedby="${reply}"`:''}>
    </label>`;
  }
  function rows(){
    const fixed=examples.map(([,title,motif],i)=>{
      const a=shortcuts[i];
      return row(a,title,motif,selection.taken(a.want));
    });
    const added=S.goals.filter(g=>!shortcuts.some(x=>x.want===g.want));
    return fixed.concat(added.map(gl=>row(WaveSearch.profile(actOf(gl)),goalName(gl),image(actOf(gl)),gl))).join('');
  }
  function context(){
    const notes=[];
    if(journey.isSample())notes.push('These times use the sample chart.');
    if(calendar.checked())notes.push(calendar.summary()+'.');
    else if(calendar.automatic() && !S.goals.length)notes.push('We’ll check your Compass schedule when you choose an activity.');
    return notes.join(' ');
  }
  function previews(){
    if(S.onboarded||OB.step!==0)return;
    journey.prune();
    if(S.loc && S.goals.length)calendar.prepare(ready);
    const note=$('fv-context');
    if(note)note.textContent=context();
    const revision=calendar.revision(),city=S.loc;
    const changed=revision!==lastRevision;
    lastRevision=revision;
    const waiting=calendar.paused() && S.loc && S.goals.length;
    const feedback=$('fv-check');
    if(feedback)feedback.innerHTML=waiting?calendar.panel():'';
    const next=$('fv-next');
    if(next)next.hidden=!!waiting;
    if(!S.loc || !S.goals.length)return;
    lastMinute=Math.ceil(Date.now()/60000);
    for(const gl of S.goals){
      const target=$('fv-reply-'+gl.want);
      if(!target)continue;
      if(waiting){target.textContent='';continue}
      if(changed)target.textContent='Finding a time…';
      journey.preview(gl,pg=>{
        if(!target.isConnected || OB.step!==0 || S.onboarded || !S.goals.includes(gl) ||
           S.loc!==city || calendar.revision()!==revision)return;
        const html=pg?thumbnail(pg):'Open wave for details';
        if(target.innerHTML!==html)target.innerHTML=html;
      });
    }
  }
  function refresh(){
    if(document.hidden||S.onboarded||OB.step!==0||!S.loc)return;
    if(calendar.revision()!==lastRevision||(S.goals.length&&lastMinute!==Math.ceil(Date.now()/60000)))previews();
  }
  function actions(){
    const full=selection.full();
    return `<div class="fv-extras" ${full?'hidden':''}>
        <label class="fv-more"><span aria-hidden="true">More activities</span>${art.down}
          <select id="fv-choice" aria-label="More activities">${menu()}</select></label>
        <button type="button" data-fv="custom" id="fv-custom"><span aria-hidden="true">+</span> Add your own</button>
      </div>
      <p id="fv-problem" class="small" role="alert"></p>
      <div id="fv-check"></div>
      ${S.goals.length?`<button type="button" data-fv="continue" id="fv-next" class="fv-cta">${selection.nextLabel()} ${arrow}</button>`:''}
      ${full?'':'<button type="button" class="fv-link fv-help" data-fv="ideas">Help me choose</button>'}`;
  }
  function opening(){
    requestAnimationFrame(()=>previews());
    return head()+`<section class="fv-main fv-open">
      <h1>What would you like to make time for?</h1>
      <p id="fv-hint">Choose 1 to 3 activities to see suggested times.</p>
      <fieldset id="fv-rows" aria-label="Activities" aria-describedby="fv-hint">${rows()}</fieldset>
      <div id="fv-actions">${actions()}</div>
      <p id="fv-context" class="small ff-privacy" role="status">${esc(context())}</p>
      <p class="small ff-privacy">Your choices last until you exit or refresh.</p>
      ${reminders()}
    </section>`;
  }
  function update(focus,added=false){
    $('fv-rows').innerHTML=rows();
    $('fv-actions').innerHTML=actions();
    previews();
    const input=$(focus)||$('fv-choice');
    if(added)input?.closest('label')?.classList.add('fv-picked');
    input?.focus({preventScroll:true});
  }
  function add(act){
    const a=WaveSearch.profile(act);
    if(!a)return;
    const problem=selection.put(goal(a));
    if(problem){
      const box=$('fv-pick-'+a.want);
      if(box)box.checked=!!selection.taken(a.want);
      $('fv-problem').textContent=problem;
      return;
    }
    expanded=false;
    update('fv-pick-'+a.want,true);
  }
  function editor(){
    return head('cancel-custom')+`<section class="fv-main fv-custom">
      <h1><label for="fv-words">What would you like to do?</label></h1>
      <input id="fv-words" maxlength="140" placeholder="Finish a song" autocomplete="off" enterkeyhint="done">
      <div id="fv-map" hidden>
        <label for="fv-profile" id="fv-prompt"></label>
        <span class="fv-editor-select"><select id="fv-profile"><option value="">Choose an activity</option>${options(WaveSearch.activities,'',true)}</select>${art.down}</span>
      </div>
      <div id="fv-match" class="fv-match" role="status"></div>
      <button type="button" id="fv-add" class="fv-cta" data-fv="add" disabled>Add activity ${arrow}</button>
    </section>`;
  }
  function duplicate(){
    const text=normal(words());
    return S.goals.some(gl=>normal(goalName(gl))===text ||
      examples.some(([act,name])=>actOf(gl)===act && gl.label===WaveSearch.profile(act).name && normal(name)===text));
  }
  function describe(){
    const a=profile(),same=duplicate(),old=a&&selection.taken(a.want);
    $('fv-map').hidden=!words()||same;
    $('fv-map').dataset.suggested=String(!!a);
    $('fv-prompt').textContent=a?'Using times for':'Which activity is closest?';
    $('fv-profile').value=a?.act||'';
    $('fv-add').disabled=!words()||(!a&&!same);
    $('fv-match').textContent=same?'You already chose this activity.':'';
    $('fv-add').textContent=same?'Back to activities':old?'Use instead of “'+goalName(old)+'”':'Add activity';
  }
  function closeEditor(focus='fv-custom'){
    explicit=matched='';
    go(0);
    requestAnimationFrame(()=>$(focus)?.focus({preventScroll:true}));
  }
  function keep(){
    if(!words())return;
    if(duplicate()){closeEditor();return}
    const a=profile();
    if(!a){$('fv-profile').focus();return}
    const problem=selection.put(goal(a,words()),null,!!selection.taken(a.want));
    if(problem){$('fv-match').textContent=problem;return}
    closeEditor('fv-pick-'+a.want);
  }
  function type(e){
    if(e.isComposing||OB.step!==1||e.target.id!=='fv-words')return;
    const match=WaveSearch.match(words())?.act||'';
    if(!words() || (match&&match!==matched))explicit='';
    matched=match;
    describe();
  }
  document.addEventListener('input',type);
  document.addEventListener('compositionend',type);
  document.addEventListener('keydown',e=>{
    if(e.target.id!=='fv-words'||OB.step!==1||e.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();closeEditor()}
    if(e.key==='Enter'){
      e.preventDefault();
      // A keyboard shortcut must never silently replace an existing activity.
      if(profile()&&selection.taken(profile().want)&&!duplicate())$('fv-add').focus();
      else keep();
    }
  });
  document.addEventListener('change',e=>{
    const t=e.target;
    if(t.id==='fv-profile'&&OB.step===1){
      explicit=t.value;
      describe();
    }
    if(t.id!=='fv-choice'||OB.step!==0)return;
    if(t.value!=='+'){add(t.value);return}
    expanded=true;
    t.innerHTML=menu();
    t.focus({preventScroll:true});
    try{t.showPicker?.()}catch{}
  });
  function handle({dataset:{fv,key}}){
    if(OB.step===1){
      if(fv==='cancel-custom')closeEditor();
      else if(fv==='add')keep();
      else return false;
      return true;
    }
    if(OB.step!==0)return false;
    switch(fv){
      case 'example':add(key);break;
      case 'remove':
        selection.remove(key);
        update(shortcuts.some(a=>a.want===key)?'fv-pick-'+key:'fv-choice');
        break;
      case 'custom':
        if(selection.full())break;
        explicit=matched='';
        go(1);
        $('fv-words')?.focus({preventScroll:true});
        break;
      case 'continue':
        if(S.goals.length&&!calendar.paused())journey.start(false);
        break;
      default:return false;
    }
    return true;
  }
  return {opening,editor,handle,refresh};
}
