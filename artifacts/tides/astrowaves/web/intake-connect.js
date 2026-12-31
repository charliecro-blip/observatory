// This modal sits above the current wave or week sheet. Canceling never
// replaces the underlying draft, and a new check starts only on a tap.
function openIntakeCalendar(calendar,art,refresh,{repeat=false,fromCity=false}={}) {
  if(document.getElementById('fi-window') || !S.loc)return;
  const owner=calendar.owner(),zone=tz(),previous=calendar.source();
  const modal=document.createElement('dialog');
  modal.id='fi-window';
  modal.setAttribute('aria-labelledby','fi-title');
  document.body.appendChild(modal);
  const row=(action,name,hint)=>`<button class="fi-source" type="button" data-connect="${action}">
    <span>${name}<small>${hint}</small></span>${art.arrow}</button>`;
  modal.innerHTML=`<div class="fv ff fi-connect">
    <div class="fi-head"><h2 id="fi-title">Check my calendar</h2>
      <button type="button" class="fv-link" data-connect="close">Close</button></div>
    <p>We’ll look for openings over the next seven days without adding anything to your calendar.</p>
    <div id="fi-sources">
      ${owner ? row('compass','My Compass schedule','Plans and linked Google calendars'):''}
      ${row('google','Google Calendar','Choose a Google account')}
      ${row('apple','Apple Calendar','Calendar link or .ics file')}
      ${row('outlook','Outlook','Calendar link or .ics file')}
    </div>
    <div id="fi-file" hidden></div>
    ${calendar.optIn()}
    <label id="fi-extra" class="fi-check"><input type="checkbox" id="fi-other" ${previous?.mode==='busy'?'checked':''}>
      <span>Include other calendars I’ve checked in Google</span></label>
    <p class="fi-private">Busy times stay in this tab for up to 10 minutes.</p>
    <div role="status" id="fi-message"></div>
    <button type="button" class="fv-link" id="fi-stop" data-connect="stop" hidden>Cancel check</button>
  </div>`;
  const get=id=>modal.querySelector('#'+id);
  const message=get('fi-message'),sources=get('fi-sources'),form=get('fi-file');
  const skip=()=>!get('fi-include').checked;
  let provider='',pending=null,finished=false;
  function stop(){
    const task=pending;
    pending=null;
    task?.abort();
  }
  function close(applied=false){
    if(finished)return;
    finished=true;stop();
    window.removeEventListener('pagehide',cancel);
    modal.close();
    modal.remove();
    if(applied || fromCity){
      refresh();
      const target=layer.querySelector('.fw h2') || app.querySelector('.fv-when') || app.querySelector('.fi-calendar');
      if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'})}
    }
  }
  function cancel(){close()}
  modal.addEventListener('cancel',e=>{e.preventDefault();cancel()});
  modal.addEventListener('click',e=>{if(e.target===modal)cancel()});
  window.addEventListener('pagehide',cancel,{once:true});
  function show(which){
    provider=which;
    sources.hidden=get('fi-extra').hidden=!!which;
    form.hidden=!which;
    message.textContent='';
    form.innerHTML=which?`<button type="button" class="fv-back" data-connect="back">${art.back} Other calendars</button>
      <h3>${calendar.names[which]}</h3>
      <button type="button" class="fv-cta" data-connect="file">Choose a calendar file</button>
      <input type="file" id="fi-upload" accept=".ics,text/calendar" hidden>
      <p class="fi-private">An .ics file stays on this device.</p>
      <form id="fi-link">
        <label for="fi-url">Or use an existing subscription link</label>
        <input type="url" id="fi-url" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" required placeholder="https:// or webcal://" aria-describedby="fi-help">
        <p class="fi-private" id="fi-help">Compass will read the full calendar at this link once. To keep a private calendar on your device, choose a file.</p>
        <button type="submit" class="fv-link">Check this link</button>
      </form>`:'';
    if(which){
      form.querySelector('form').addEventListener('submit',e=>{
        e.preventDefault();
        run({provider,mode:'link',address:get('fi-url').value.trim()});
      });
      get('fi-upload').addEventListener('change',e=>{
        const file=e.target.files?.[0];
        e.target.value='';
        if(file)run({provider,mode:'file'},file);
      });
      form.querySelector('[data-connect="file"]').focus({preventScroll:true});
    }else sources.querySelector('button').focus({preventScroll:true});
  }
  function busy(on){
    modal.querySelectorAll('button:not([data-connect="close"],[data-connect="stop"]),input').forEach(el=>el.disabled=on);
    get('fi-stop').hidden=!on;
  }
  const errors={
    blocked:'Allow pop-ups for compass.day to choose a Google account.',
    cancelled:'You canceled the calendar check.',
    link:'Use a subscription link from this calendar provider, or choose an .ics file.',
    file:'We couldn’t read the whole calendar. Try a different .ics file.',
    large:'Choose an .ics file smaller than 5 MB.',
    expired:'This check expired. Choose your calendar again.',
    failed:'We couldn’t check your whole calendar. Try again or close this window to see your waves.'
  };
  async function run(source,file){
    if(pending || finished)return;
    const request=pending=new AbortController();
    const {signal}=request;
    const ignore=skip();
    // Avoid stranding the chooser on a stalled network. Google gets
    // its own consent window after the short connection request.
    const timeout=setTimeout(()=>request.abort(),20000);
    const connected=()=>clearTimeout(timeout);
    busy(true);
    message.textContent='Checking the next seven days…';
    try {
      if(source.provider==='compass'){
        if(!await calendar.check(ignore,signal))throw Error('failed');
        if(!signal.aborted)close(true);
        return;
      }
      let data;
      if(source.provider==='google'){
        message.textContent='Choose an account in the Google window.';
        data=await oneTimeGoogle(zone,source.mode,signal,connected);
      }else data=await checkCalendarFile(source,file,zone,signal);
      if(signal.aborted || !modal.open)return;
      if(data?.outcome==='cancelled')throw Error('cancelled');
      if(!calendar.receive(data,zone,ignore,source,owner))throw Error('failed');
      close(true);
    }catch(err){
      if(pending!==request || finished)return;
      stop();busy(false);
      message.textContent=Object.hasOwn(errors,err.message)?errors[err.message]:errors.failed;
      message.scrollIntoView({block:'nearest'});
    }finally{clearTimeout(timeout)}
  }
  modal.addEventListener('click',e=>{
    const action=e.target.closest('[data-connect]')?.dataset.connect;
    if(action==='close')return cancel();
    if(action==='stop'){
      stop();busy(false);
      message.textContent='';
      show('');
      return;
    }
    if(pending)return;
    if(action==='google')run({provider:'google',mode:get('fi-other').checked?'busy':'primary'});
    if(action==='compass')run({provider:'compass'});
    if(action==='apple'||action==='outlook')show(action);
    if(action==='file')get('fi-upload').click();
    if(action==='back')show('');
  });
  modal.showModal();
  if(repeat && previous?.mode==='link')run(previous);
}

// Open the provider from the gesture itself. The callback communicates
// over a unique same-origin channel even if Google severs window.opener.
async function oneTimeGoogle(zone,mode,signal,connected) {
  const popup=window.open('about:blank','_blank','popup,width=520,height=680');
  if(!popup)throw Error('blocked');
  let channel,timeout;
  const cleanup=()=>{
    clearTimeout(timeout);
    channel?.close();
    try {popup.close()}catch{}
  };
  signal.addEventListener('abort',cleanup,{once:true});
  try{
    popup.opener=null;
    popup.document.title='Astrowaves';
    popup.document.body.textContent='Opening Google Calendar…';
    const response=await fetch('/api/integrations/google-cal/waves-connect',{
      method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',signal,
      headers:{'Content-Type':'application/json'},body:JSON.stringify({tz:zone,mode})
    });
    if(!response.ok)throw Error('failed');
    const config=await response.json(),url=new URL(config.url);
    if(signal.aborted || popup.closed)throw Error('cancelled');
    if(url.origin!=='https://accounts.google.com' || url.pathname!=='/o/oauth2/v2/auth' ||
        !/^[A-Za-z0-9_-]{43}$/.test(config.channel))throw Error('failed');
    channel=new BroadcastChannel('astrowaves-'+config.channel);
    connected();
    return await new Promise((resolve,reject)=>{
      channel.onmessage=e=>resolve(e.data);
      timeout=setTimeout(()=>reject(Error('expired')),600000);
      signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true});
      popup.location.replace(url.href);
    });
  }finally{cleanup()}
}

async function checkCalendarFile(source,file,zone,signal) {
  const max=5*1024*1024;
  if(source.mode==='link'){
    const reply=await fetch('/api/waves/calendar-feed',{
      method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',signal,
      headers:{'Content-Type':'application/json'},body:JSON.stringify({source:source.provider,address:source.address})
    });
    if(!reply.ok)throw Error('link');
    file=await reply.blob();
  }
  if(!file?.size)throw Error('file');
  if(file.size>max)throw Error('large');
  const bytes=await file.arrayBuffer();
  if(signal.aborted)throw Error('cancelled');
  const date=new Date(),bounds=Array.from({length:8},(_,i)=>+Sky.localAt(date,zone,i*24));
  const reader=new Worker('./calendar-reader.js',{type:'module'});
  let timer;
  try{
    return await new Promise((resolve,reject)=>{
      const fail=()=>reject(Error('file'));
      timer=setTimeout(fail,8000);
      reader.onmessage=e=>e.data?.outcome==='checked'?resolve(e.data):fail();
      reader.onerror=fail;
      signal.addEventListener('abort',fail,{once:true});
      reader.postMessage({file:bytes,zone,bounds,checkedAt:+date},[bytes]);
    });
  }finally{
    clearTimeout(timer);
    reader.terminate();
  }
}
