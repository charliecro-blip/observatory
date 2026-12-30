// Only the hosted setup uses this endpoint. The profile, chart and selected
// activity never go with the request. The server returns merged intervals
// and a count of dates covered by all-day events, without event details.
function createIntakeCalendar() {
  const lifetime = 10 * 60000;
  let requested = false, status = 'off', active = null, revision = 0;
  // Keep the choice for retries and the week picker, even when the last
  // check expired or there were no all-day entries in its date range.
  let skipAllDay = true;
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
  function refresh() {
    if (!active) return false;
    if (credentials()?.owner !== active.owner) reset('session');
    else if (active.zone !== tz() || Date.now() >= active.expires || Date.now() < active.started) reset('expired');
    else return false;
    return true;
  }
  async function check(skip = skipAllDay) {
    requested = true;
    skipAllDay = skip;
    reset('loading');
    const id = counter, session = credentials(), zone = tz(), started = Date.now();
    if (!session) { status = 'session'; return; }
    controller = new AbortController();
    timeout = setTimeout(() => controller?.abort(), 10000);
    try {
      const query = encodeURIComponent(zone) + (skip ? '&allDay=skip' : '');
      const response = await fetch('/api/integrations/google-cal/waves-availability?tz=' + query, {
        method:'GET', mode:'same-origin', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer',
        signal:controller.signal, headers:{'x-tester-id':session.owner, 'x-session-token':session.token}
      });
      const data = response.ok ? await response.json() : null;
      if (id !== counter) return;
      const current = credentials();
      if (current?.owner !== session.owner || current.token !== session.token ||
          response.status === 401 || response.status === 403) { status = 'session'; return; }
      if (tz() !== zone || !S.loc) { status = 'expired'; return; }
      if (!valid(data,zone,new Date(),skip)) { status = 'offline'; return; }
      BUSY = data.busy.map(b => ({title:'Busy',start:new Date(b.start),end:new Date(b.end),free:false}));
      active = {owner:session.owner, zone, started, from:data.from, until:data.until, checkedAt:data.checkedAt, allDay:data.allDay,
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
      <span>Check my calendar<small>Find openings around my Compass plans and Google Calendar events over the next seven days.</small></span></label>
      <label class="fi-check fi-include" ${requested?'':'hidden'}><input type="checkbox" id="fi-include" ${skipAllDay?'':'checked'}>
        <span>Include all-day events</span></label>`;
  }
  const closed = () => !!active && BUSY.some(b => +b.start <= Date.now() && +b.end >= active.until);
  function summary() {
    if (status==='compass') return 'Using Compass plans only';
    return skipAllDay ? 'Using Compass plans and timed Google events' : 'Using Compass and Google Calendar';
  }
  function panel() {
    const allDay = active?.allDay;
    const full = allDay?.days===7 && !allDay.ignored;
    const days = allDay?.days;
    const message = !allDay || allDay.ignored ? ''
      : full ? 'All-day events in Google Calendar cover all seven days.'
      : days ? 'All-day events in Google Calendar cover '+days+' full '+(days===1?'day.':'days.')
      : 'An all-day event overlaps part of this week.';
    const label = {
      off:'', loading:'Checking the next seven days…',
      session:'Sign in to Compass in this browser, then come back and check again.',
      offline:'We couldn’t check your whole calendar. You can try again or look at times without it.',
      expired:'Your calendar needs a fresh check.',
      compass:'We checked your Compass plans. Google Calendar isn’t connected.',
      ready:active ? (skipAllDay?'Checked Compass plans and timed Google events at ':'Checked Compass and Google Calendar at ') + tm(new Date(active.checkedAt)) + '.' : ''
    }[status];
    const button = (id,txt) => `<button type="button" data-fi="${id}">${txt}</button>`;
    const link = (status==='session'||status==='compass'||status==='offline')
      ? '<a href="/#day-calendar" target="_blank" rel="noopener noreferrer">Open Compass</a>' : '';
    return `<div class="fi-calendar" role="status">
      ${closed()&&!full?'<p>Your calendar has no openings left in the next seven days.</p>':''}
      ${message?`<div class="fi-holds"><p>${esc(message)}</p></div>`:''}
      ${label?`<p>${esc(label)}</p>`:''}
      ${status==='ready'?button(skipAllDay?'include':'skip',skipAllDay?'Include all-day events':'Skip all-day events'):''}
      ${link}${status==='loading'?'':button('check',status==='off'?'Check my calendar':'Check again')}
      ${status==='off'?'':button('off',active?'Ignore busy times':'Continue without my calendar')}
      ${status==='off'?'<small>We’ll skip all-day events.</small>':''}
    </div>`;
  }
  function want(on) {
    requested = on;
    if (!on) { skipAllDay=true; reset('off'); }
  }
  function includeAllDay(on) {
    if (skipAllDay===!on) return;
    skipAllDay=!on;
    if (active || status==='loading') reset('expired');
  }
  return {check, refresh, panel, optIn, want, includeAllDay, closed, summary, requested:()=>requested,
    status:()=>status, revision:()=>revision, checked:()=>!!active,
    covers:(start,end)=>!active || (+start>=active.from && +end<=active.until),
    pending:()=>requested && !active && status!=='off',
    invalidate:()=>{ if (active || status==='loading') reset('expired'); }};
}
