// A single preview can use the signed-in Compass schedule or a one-time
// calendar check. Neither path sends an activity or a chart.
function createIntakeCalendar() {
  const lifetime = 10 * 60000;
  const names={apple:'Apple Calendar',outlook:'Outlook',google:'Google Calendar'};
  let status = 'off', active = null, revision = 0;
  // Keep the choice for retries and the week picker, even when the last
  // check expired or there were no all-day entries in its date range.
  let skipAllDay = true, automatic = true;
  let pendingZone = '', draftRevision = null;
  let counter = 0, controller;

  function credentials() {
    try {
      const owner = compassOwner(), token = localStorage.getItem('obs_session_token');
      if (owner && token) return {owner, token};
    } catch (_) {}
    return null;
  }
  function reset(next) {
    controller?.abort();
    controller = null;
    pendingZone = '';
    draftRevision = null;
    counter++;
    active = null;
    status = next;
    BUSY = [];
    PLAN = null; FOUND = {}; MCACHE = {};
    if (FIND) delete FIND.result;
    OB.firstSuggestion = null;
    revision++;
  }
  function valid(check, zone, now, skip) {
    const allDay = check?.allDay;
    if (allDay !== undefined && (!allDay || !check.connected || !Number.isInteger(allDay.days) ||
        allDay.days < 0 || allDay.days > 7 || allDay.ignored !== skip)) return false;
    if (skip && check?.connected && !allDay) return false;
    return check && typeof check.connected === 'boolean' && Number.isFinite(check.checkedAt) &&
      check.checkedAt <= +now + 60000 && +now - check.checkedAt < lifetime &&
      check.from === +Sky.localAt(now, zone, 0) && check.until === +Sky.localAt(now, zone, 168) &&
      Array.isArray(check.busy) && check.busy.every(b => b && Number.isFinite(b.start) &&
        Number.isFinite(b.end) && b.start >= check.from && b.end <= check.until && b.end > b.start);
  }
  // Returning from a draft is not proof that it was saved. Refresh only
  // the linked Google schedule, once, and let its busy times decide.
  function openedDraft(){
    if(active && !active.direct && status==='ready')draftRevision=revision;
  }
  function refresh(returning=false) {
    if (pendingZone && pendingZone!==tz()) { reset('expired'); return true; }
    if (!active) return false;
    if (credentials()?.owner !== active.owner) reset('session');
    else if (returning && draftRevision===revision) reset('expired');
    else if (active.zone !== tz() || Date.now() >= active.expires || Date.now() < active.started) reset('expired');
    else return false;
    return true;
  }
  function accept(data,owner,zone,started,skip,direct=null) {
    reset(data.connected?'ready':'compass');
    skipAllDay=skip;
    // A one-time grant or file never turns into a different source on expiry.
    automatic=!direct;
    BUSY=data.busy.map(b=>({title:'Busy',start:new Date(b.start),end:new Date(b.end),free:false}));
    active={owner,zone,started,from:data.from,until:data.until,checkedAt:data.checkedAt,allDay:data.allDay,direct,
      expires:Math.min(+Sky.localAt(new Date(),zone,24),Math.min(started,data.checkedAt)+lifetime)};
  }
  function receive(data,zone,skip,source,owner) {
    if (data?.outcome!=='checked' || !S.loc || zone!==tz() || credentials()?.owner!==owner ||
        !Object.hasOwn(names,source?.provider) ||
        !(source.provider==='google'?['primary','busy']:['file','link']).includes(source.mode))return false;
    const {from,until,checkedAt,days}=data;
    const snapshot=ignored=>({from,until,checkedAt,connected:true,allDay:{days,ignored},
      busy:ignored?data.timed:data.including});
    const timed=snapshot(true), including=snapshot(false);
    const now=new Date();
    if(!valid(timed,zone,now,true) || !valid(including,zone,now,false))return false;
    // Both lists are ordered unions. A timed appointment must still be
    // covered when all-day events are included, even in a very large file.
    let i=0;
    for(const t of timed.busy){
      while(i<including.busy.length && including.busy[i].end<=t.start)i++;
      const b=including.busy[i];
      if(!b || b.start>t.start || b.end<t.end)return false;
    }
    // Zero full dates can mean a partial hold across time zones, or
    // simply no holds. Only mention an overlap when one changes the week.
    if(!days && timed.busy.length===including.busy.length && timed.busy.every((b,j)=>
        b.start===including.busy[j].start && b.end===including.busy[j].end))delete including.allDay;
    accept(skip?timed:including,owner,zone,+now,skip,{timed,including,source});
    return true;
  }
  async function check(skip = skipAllDay, modalSignal) {
    if(active?.direct && !modalSignal){
      if(refresh())return false;
      const {owner,zone,started,direct}=active;
      accept(skip?direct.timed:direct.including,owner,zone,started,skip,direct);
      return true;
    }
    // Changing providers in the dialog is tentative until the entire
    // response is valid. Canceling leaves the original selection intact.
    if(!modalSignal){
      skipAllDay = skip;
      reset('loading');
      pendingZone=tz();
    }
    const id=counter, session=credentials(), zone=tz(), started=Date.now();
    const abort=new AbortController();
    const cancel=()=>abort.abort();
    const fail=next=>{
      if(!modalSignal && id===counter){
        status=next;
        pendingZone='';
        revision++;
      }
      return false;
    };
    if(modalSignal?.aborted)return false;
    if(!session)return fail('session');
    if(modalSignal)modalSignal.addEventListener('abort',cancel,{once:true});
    else controller=abort;
    const timer=setTimeout(cancel,10000);
    try {
      const query = encodeURIComponent(zone) + (skip ? '&allDay=skip' : '');
      const response = await fetch('/api/integrations/google-cal/waves-availability?tz=' + query, {
        method:'GET', mode:'same-origin', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer',
        signal:abort.signal, headers:{'x-tester-id':session.owner, 'x-session-token':session.token}
      });
      const data = response.ok ? await response.json() : null;
      if (id !== counter || abort.signal.aborted) return fail('offline');
      const current = credentials();
      if (current?.owner !== session.owner || current.token !== session.token ||
          response.status === 401 || response.status === 403) return fail('session');
      if (tz() !== zone || !S.loc) return fail('expired');
      if (!valid(data,zone,new Date(),skip)) return fail('offline');
      accept(data,session.owner,zone,started,skip);
      return true;
    } catch (_) {
      return fail('offline');
    } finally {
      clearTimeout(timer);
      modalSignal?.removeEventListener('abort',cancel);
      if(controller===abort)controller=null;
    }
  }
  // One shared request for all the picks. A missed or canceled check
  // must not let a provisional time slip onto the screen.
  function prepare(ready){
    refresh();
    if(!S.loc || !S.goals.length || !automatic || !credentials() ||
       (status!=='off' && status!=='expired'))return;
    const request=check();
    const pending=counter;
    request.then(ok=>{
      if(ok || pending===counter)ready();
    });
  }
  function paused(){
    return status==='loading'||status==='expired'||status==='offline'||status==='session';
  }
  function optIn() {
    return `<label class="fi-check"><input type="checkbox" id="fi-include" ${skipAllDay?'':'checked'}>
      <span>Include all-day events</span></label>`;
  }
  const closed = () => !!active && BUSY.some(b => +b.start <= Date.now() && +b.end >= active.until);
  function summary() {
    if (active?.direct) return 'Using '+names[active.direct.source.provider];
    if (status==='compass') return 'Using Compass plans only';
    return skipAllDay ? 'Using Compass plans and timed Google events' : 'Using Compass and Google Calendar';
  }
  const expiredMessage='It’s time to check your calendar again.';
  function shortLabel(){
    if(!active)return 'Check my calendar';
    if(active.direct)return names[active.direct.source.provider]+' checked';
    return status==='compass'?'Compass plans checked':'Calendar checked';
  }
  function waiting(){
    const message={
      loading:'Checking your calendar…',
      session:'We couldn’t access your Compass schedule.',
      expired:expiredMessage,
      offline:'We couldn’t check your calendar.'
    }[status];
    return `<div class="fi-wait" role="status"><p>${esc(message)}</p>
      ${status==='loading'?'':`${credentials()&&automatic?'<button type="button" data-fi="check">Try again</button>':''}
        <button type="button" data-fi="open" aria-haspopup="dialog">Choose a calendar</button>`}
      <button type="button" data-fi="off">Show times without checking</button></div>`;
  }
  function panel() {
    if(paused())return waiting();
    const allDay = active?.allDay;
    const source=active?.direct?.source;
    const name=names[source?.provider] || 'Google Calendar';
    const full = allDay?.days===7 && !allDay.ignored;
    const days = allDay?.days;
    const message = !allDay || allDay.ignored ? ''
      : full ? 'All-day events in '+name+' cover all seven days.'
      : days ? 'All-day events in '+name+' cover '+days+' full '+(days===1?'day.':'days.')
      : 'An all-day event overlaps part of this week.';
    const label = {
      off:'',
      compass:'We checked your Compass plans. Google Calendar isn’t connected.',
      ready:active ? (source ? 'Checked '+name+(source.mode==='file'?' file':source.mode==='link'?' link':'')+' at ' :
        (skipAllDay?'Checked Compass plans and timed Google events at ':'Checked Compass and Google Calendar at ')) + tm(new Date(active.checkedAt)) + '.' : ''
    }[status];
    const button = (id,txt) => `<button type="button" data-fi="${id}"${id==='open'||id==='reread'?' aria-haspopup="dialog"':''}>${txt}</button>`;
    return `<div class="fi-calendar" role="status">
      ${closed()&&!full?'<p>Your calendar has no openings left in the next seven days.</p>':''}
      ${message?`<div class="fi-holds"><p>${esc(message)}</p></div>`:''}
      ${label?`<p>${esc(label)}</p>`:''}
      ${status==='ready'?button(skipAllDay?'include':'skip',skipAllDay?'Include all-day events':'Skip all-day events'):''}
      ${button('open',active?'Change calendar':'Check my calendar')}
      ${source?.mode==='link'?button('reread','Check again'):active&&!source?button('check','Check again'):''}
      ${active?button('off','Ignore busy times'):''}
      ${status==='off'?'<small>We’ll skip all-day events.</small>':''}
    </div>`;
  }
  function want(on) {
    automatic=on;
    if (!on) { skipAllDay=true; reset('off'); }
  }
  function includeAllDay(on) {
    if (skipAllDay===!on) return;
    skipAllDay=!on;
    if (active || status==='loading') reset('expired');
  }
  return {check, prepare, paused, shortLabel, openedDraft, receive, refresh, panel, optIn, want, includeAllDay, closed, summary, names, expiredMessage,
    credentials, owner:()=>credentials()?.owner,
    automatic:()=>automatic && !!credentials(), source:()=>active?.direct?.source,
    status:()=>status, revision:()=>revision, checked:()=>!!active,
    covers:(start,end)=>!active || (+start>=active.from && +end<=active.until),
    pending:()=>status==='loading',
    invalidate:()=>{ if (active || status==='loading') reset('expired'); }};
}
