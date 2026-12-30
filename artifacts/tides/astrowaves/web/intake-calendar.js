// Only the hosted setup uses this endpoint. The profile, chart and selected
// activity never go with the request. Only occupied intervals come back.
function createIntakeCalendar() {
  const lifetime = 10 * 60000;
  let requested = false, status = 'off', active = null, revision = 0;
  let counter = 0, timeout, controller;

  function credentials() {
    try {
      const owner = compassOwner(), token = localStorage.getItem('obs_session_token');
      if (owner && token) return {owner, token};
    } catch (_) {}
    return null;
  }
  function reset(next) {
    clearTimeout(timeout);
    controller?.abort();
    controller = null;
    counter++;
    active = null;
    status = next;
    BUSY = [];
    PLAN = null; FOUND = {}; MCACHE = {};
    if (FIND) delete FIND.result;
    OB.firstSuggestion = null;
    revision++;
  }
  function valid(check, zone, now) {
    return check && typeof check.connected === 'boolean' && Number.isFinite(check.checkedAt) &&
      check.checkedAt <= +now + 60000 && +now - check.checkedAt < lifetime &&
      check.from === +Sky.localAt(now, zone, 0) && check.until === +Sky.localAt(now, zone, 168) &&
      Array.isArray(check.busy) && check.busy.every(b => b && Number.isFinite(b.start) &&
        Number.isFinite(b.end) && b.start >= check.from && b.end <= check.until && b.end > b.start);
  }
  function refresh() {
    if (!active) return false;
    if (credentials()?.owner !== active.owner) reset('session');
    else if (active.zone !== tz() || Date.now() >= active.expires || Date.now() < active.started) reset('expired');
    else return false;
    return true;
  }
  async function check() {
    requested = true;
    reset('loading');
    const id = counter, session = credentials(), zone = tz(), started = Date.now();
    if (!session) { status = 'session'; return; }
    controller = new AbortController();
    timeout = setTimeout(() => controller?.abort(), 10000);
    try {
      const response = await fetch('/api/integrations/google-cal/waves-availability?tz=' + encodeURIComponent(zone), {
        method:'GET', mode:'same-origin', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer',
        signal:controller.signal, headers:{'x-tester-id':session.owner, 'x-session-token':session.token}
      });
      const data = response.ok ? await response.json() : null;
      if (id !== counter) return;
      const current = credentials();
      if (current?.owner !== session.owner || current.token !== session.token ||
          response.status === 401 || response.status === 403) { status = 'session'; return; }
      if (tz() !== zone || !S.loc) { status = 'expired'; return; }
      if (!valid(data,zone,new Date())) { status = 'offline'; return; }
      BUSY = data.busy.map(b => ({title:'Busy',start:new Date(b.start),end:new Date(b.end),free:false}));
      active = {owner:session.owner, zone, started, from:data.from, until:data.until, checkedAt:data.checkedAt,
        expires:Math.min(+Sky.localAt(new Date(),zone,24), Math.min(started,data.checkedAt) + lifetime)};
      status = data.connected ? 'ready' : 'compass';
      revision++;
    } catch (_) {
      if (id === counter) status = 'offline';
    } finally {
      if (id === counter) { clearTimeout(timeout); controller = null; }
    }
  }
  function optIn() {
    return `<label class="fi-check"><input type="checkbox" id="fi-use" ${requested?'checked':''}>
      <span>Check my calendar<small>Find openings over the next seven days using busy times from Compass and Google Calendar.</small></span></label>`;
  }
  function panel() {
    const label = {
      off:'', loading:'Checking the next seven days…',
      session:'Sign in to Compass in this browser, then come back and check again.',
      offline:'We couldn’t check your whole calendar. You can try again or look at times without it.',
      expired:'Your calendar needs a fresh check.',
      compass:'We checked your Compass plans. Google Calendar isn’t connected.',
      ready:active ? 'Compass and Google Calendar checked at ' + tm(new Date(active.checkedAt)) + '.' : ''
    }[status];
    const button = (id,txt) => `<button type="button" data-fi="${id}">${txt}</button>`;
    const link = (status==='session'||status==='compass'||status==='offline')
      ? '<a href="/#day-calendar" target="_blank" rel="noopener noreferrer">Open Compass</a>' : '';
    return `<div class="fi-calendar" role="status">
      ${label?`<p>${esc(label)}</p>`:''}
      ${link}${status==='loading'?'':button('check',status==='off'?'Check my calendar':'Check again')}
      ${status==='off'?'':button('off',active?'Ignore busy times':'Continue without my calendar')}
      ${status==='off'?'<small>Skip busy times in Compass.</small>':''}
    </div>`;
  }
  function want(on) {
    requested = on;
    if (!on) reset('off');
  }
  return {check, refresh, panel, optIn, want, requested:()=>requested,
    status:()=>status, revision:()=>revision, checked:()=>!!active,
    covers:(start,end)=>!active || (+start>=active.from && +end<=active.until),
    pending:()=>requested && !active && status!=='off',
    invalidate:()=>{ if (active || status==='loading') reset('expired'); }};
}
