// Device credentials live outside the app state. They never enter a
// Compass handoff, feedback, an analytics event, or the transfer file.
function createDeviceSync() {
  const storage = 'aw-sync-v1', native = !!HOST?.native;
  const kind = native ? 'iphone' : /iPad|Tablet/.test(navigator.userAgent) ? 'tablet' :
    /iPhone|Android|Mobile/.test(navigator.userAgent) ? 'phone' : 'browser';
  const names = {browser:'Web browser',phone:'Phone browser',tablet:'Tablet browser',iphone:'iPhone app'};
  const owner = () => COMPASS_WEB ? compassOwner() || null : null;
  const signed = () => { try { return !!owner() && !!localStorage.getItem('obs_session_token'); } catch (_) { return false; } };
  const model = waveSyncRecord(P,createAlmanac(P,Sky));
  let pending, poll, timer, current, conflict, working, issue, last, remoteId, knownDevices;
  let dirty = false;
  const link = () => {
    try { return JSON.parse(localStorage.getItem(storage)); }
    catch (_) { return null; }
  };
  const linked = () => !!link();
  function saveLink(meta) {
    try { localStorage.setItem(storage,JSON.stringify(meta)); }
    catch (_) { throw Error('storage'); }
  }
  function forget() {
    localStorage.removeItem(storage);
    conflict = remoteId = knownDevices = last = issue = null;
    dirty = false;
    clearTimeout(timer);
  }
  async function api(path,data,token,withAccount) {
    const who = owner(), headers = {'content-type':'application/json'};
    if (token) headers.authorization = 'Bearer ' + token;
    if (withAccount) {
      if (!signed()) throw Error('sign_in');
      headers['x-tester-id'] = who;
      headers['x-session-token'] = localStorage.getItem('obs_session_token');
    }
    const abort = new AbortController(), limit = setTimeout(()=>abort.abort(),18000);
    try {
      const url = (native ? 'https://compass.day' : '') + '/api/waves/sync/' + path;
      const res = await fetch(url,{method:'POST',headers,body:JSON.stringify(data),redirect:'error',
        mode:native ? 'cors' : 'same-origin',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal});
      if (owner()!==who) throw Error('account_changed');
      let reply;
      try { reply = await res.json(); }
      catch (_) { throw Error(res.status===413 ? 'too_large' : 'unavailable'); }
      if (!res.ok) {
        if (res.status===401 && withAccount && reply?.error!=='unlinked') throw Error('sign_in');
        throw Error(reply?.error || 'unavailable');
      }
      return reply;
    } finally { clearTimeout(limit); }
  }
  function busy() {
    if (quickSearch() || document.hidden || (!S.onboarded && OB.step!==0)) return true;
    if (!current && (layer.innerHTML || app.querySelector('#your-birth[open]') ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName))) return true;
    try {
      const persisted = JSON.parse(localStorage.getItem(KEY));
      return persisted ? persisted.v!==S.v || persisted.onboardedAt !== S.onboardedAt ||
        !model.equal(model.project(persisted),model.project(S)) : !!S.onboarded;
    } catch (e) { return e.message!=='format'; }
  }
  function apply(data,joining) {
    const persisted = JSON.parse(localStorage.getItem(KEY));
    const next = model.apply(Object.assign({},S,persisted || {}),data);
    if (joining && !next.onboarded) {
      if (!next.loc && joining.tz) next.loc = joining;
      if (!next.loc) throw Error('place');
      next.onboarded = true;
      next.onboardedAt = Date.now();
      next.newsSeen = NEWS[0].id;
    }
    try { localStorage.setItem(KEY,JSON.stringify(next)); }
    catch (_) { throw Error('storage'); }
    S = next;
    if (native) host('save',S);
    if (joining) TAB = 'you';
    Journal.invalidate();
    PLAN = RARE = null; FOUND = {}; MCACHE = {};
    if (FIND) delete FIND.result;
    if (typeof longView === 'function') longView.c = {};
    render();
  }
  const protocol = waveSyncProtocol(model,waveDeviceKeys(window.crypto),api,
    {state:()=>S,owner,kind,busy,link,saveLink,forget,apply});

  const messages = {
    already_exists:'To open the record already on this account, enter a code from a connected browser.',
    sign_in:'Sign in to Compass in this browser, then come back to You.',
    account_changed:'To resume syncing, switch back to the Compass account you used here.',
    wrong_account:'To connect this browser, switch to the Compass account where you started sync.',
    too_large:'Your entries stay on this device because the record is too large to sync.',
    format:'Astrowaves couldn’t read every item in your record, so it left both copies alone.',
    device_limit:'Disconnect an old device before adding another one.',
    slow_down:'Please wait ten minutes before requesting another code.',
    invalid:'Check the code and try again.',
    unlinked:'This device is no longer connected. You still have your local copy.',
    storage:'Free up some space on this device so Astrowaves can finish syncing.',
    expired:'Get a new code from the connected device because this one has expired or was already used.',
    unreadable:'Astrowaves left your local copy alone because it couldn’t open the synced record.',
    version:'Reopen Astrowaves to check for an update that can read this record.',
    changed:'Your record changed during sync, so save your edits and try again.',
    place:'Choose the city where you are now.'
  };
  const explain = code => messages[code] || 'Your changes stay here until Astrowaves can reconnect.';
  const button = (action,label,cls='btn wide',v='') =>
    `<button type="button" class="${cls}" data-act="sync-${action}" data-v="${esc(v)}">${esc(label)}</button>`;
  const at = () => last?.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).toLowerCase();
  function status() {
    if (!linked()) return issue==='unlinked' ? 'Sync disconnected' : 'Sync devices';
    if (conflict) return 'Review changes';
    if (issue) return 'Sync paused';
    if (working || dirty) return 'Syncing…';
    return last ? 'Synced at ' + at() : 'Checking sync…';
  }
  const label = () => linked() && !conflict && !issue ? 'Sync devices' : status();
  const control = () => button('open',label(),'jr-link ds-button');
  function update() {
    const btn = app.querySelector('.ds-button');
    if (btn) { btn.textContent = label(); btn.title = status(); }
    const s = document.getElementById('ds-last');
    if (s) s.textContent = status();
  }
  function run(start,force=false) {
    if (working) return working;
    if (!force && (current || conflict || !linked() || busy())) return;
    dirty = false;
    working = Promise.resolve().then(start).then(result => {
      issue = null;
      conflict = result?.conflicts ? result : null;
      if (!conflict) last = new Date();
      return result;
    }).catch(e => {
      if (e.message==='unlinked') forget();
      if (e.message==='changed' || e.message==='busy') schedule();
      else issue = e.message || 'offline';
      if (force) throw e;
    }).finally(()=>{
      working = null;
      update();
      if (dirty && !current && !conflict) schedule();
    });
    update();
    return working;
  }
  function schedule(delay=700) {
    if (!linked()) return;
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(()=>run(()=>protocol.sync()),delay);
  }
  function dismiss() {
    if (!current) { if (dirty && linked()) schedule(); return; }
    current = null; clearTimeout(poll);
    if (pending?.offer && !pending.accepted) protocol.cancel(pending.offer).catch(()=>{});
    pending = null;
    if (dirty && linked()) schedule();
  }
  // During a multi-step exchange, late responses can't reopen a closed
  // sheet, approve a new request, or replace a different profile.
  function page(title,body) {
    sheet(`<h2>${esc(title)}</h2><div class="ds-page">${body}</div>`);
  }
  function problem(id,code) {
    if (id !== current) return;
    const more = code==='sign_in' && COMPASS_WEB ? '<a class="compass-entry" href="/" target="_blank" rel="noopener">Open Compass</a>' : '';
    page('Sync devices',`<p role="alert">${esc(explain(code))}</p>${more}${button('open','Back to sync','btn soft wide')}`);
  }
  const consent = '<p>Sync includes your birth chart, activities and Almanac, including private notes and timing answers. Anyone who can open Astrowaves on either device can read them.</p>' +
    '<p class="small muted">Your devices encrypt the copy stored on the server. Each keeps its own city, calendar and reminders.</p>';
  function home(message='') {
    const meta = link();
    let html = message ? `<p role="status">${esc(message)}</p>` : '';
    if (!meta) {
      if (!message && issue==='unlinked') html += `<p>${messages.unlinked}</p>`;
      if (S.onboarded && signed()) {
        html += consent + button('start','Start syncing') + button('enter','I have a code','btn soft wide') +
          '<details class="jr-how"><summary>Already set up sync?</summary><p>On a connected browser, go to You and choose Add a device. You’ll need a code from that browser to read the encrypted copy.</p>' +
          button('locate','Check this account','jr-link') + '</details>';
      } else {
        html += '<p>In the browser you already use, open Astrowaves and choose You → Sync devices → Add a device.</p>' +
          button('enter','Enter a code');
        if (COMPASS_WEB && S.onboarded) html += '<p>To start a new synced record here, sign in to Compass first.</p><a class="compass-entry" href="/" target="_blank" rel="noopener">Open Compass</a>';
        else html += '<p class="small muted">To start syncing, open compass.day/waves in a browser where you’re signed in to Compass.</p>';
      }
    } else if (meta.owner !== owner()) {
      if (!meta.owner && signed()) html += '<p>You’ve signed in to Compass since connecting this device. Check that this account owns the same synced record before continuing.</p>' +
        button('reconnect','Check account and resume');
      else html += '<p>' + messages.account_changed + '</p>';
    } else {
      const ready = !meta.starting && !meta.joining;
      if (issue && !message) html += `<p role="alert">${esc(explain(issue))}</p>`;
      if (conflict) html += '<p>Two devices changed the same item. Choose which version to keep so sync can continue.</p>' + button('review','Review changes');
      else if (ready) html += `<p><strong id="ds-last">${esc(status())}</strong></p><p>Astrowaves checks for changes when you open it, after you save and about once a minute while it’s open.</p>`;
      if (ready && meta.primary && !conflict) html += button('add','Add a device');
      if (!conflict) html += button('now','Sync now','btn soft wide');
      if (ready) html += button('devices','Connected devices','jr-link') +
        '<details class="jr-how"><summary>What syncs?</summary>' + consent + '</details>';
      html += button('leave','Disconnect this device','jr-link');
      if (meta.primary && !meta.starting) html += button('erase','Turn off sync everywhere','jr-link');
    }
    page('Sync devices',html);
    update();
  }
  function open() {
    if (VISIT) { toast('Open Astrowaves directly to manage your devices.'); return; }
    dismiss();
    current = {};
    home();
  }
  function enter() {
    const place = S.loc ? '' : `<div class="field"><label for="ds-city">Where are you now?</label>
      <select id="ds-city"><option value="">Choose a city nearby</option>${CITIES.map((c,i)=>`<option value="${i}">${esc(c[0])}</option>`).join('')}</select></div>`;
    page('Connect this device',`<div class="field"><label for="ds-code">8-digit code</label>
      <input id="ds-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="12" placeholder="0000 0000"></div>${place}
      ${consent}${S.done.length || S.goals.length || S.birth ? '<p>Your existing entries will be combined. You’ll review any conflicting changes.</p>' : ''}
      <p role="alert" id="ds-error"></p>${button('claim','Connect this device')}`);
  }
  const digits = n => `<p class="ds-code num" dir="ltr">${esc(n.slice(0,n.length/2)+' '+n.slice(n.length/2))}</p>`;
  function watch(id,ticket,check) {
    const tick = async () => {
      if (id!==current || ticket!==pending) return;
      try {
        if (Date.parse(ticket.expiresAt) < Date.now()-60000) throw Error('expired');
        if (!document.hidden && await check()) return;
      } catch (e) {
        if (e.message==='expired' || e.message==='unlinked' || e.message==='changed' || e.message==='account_changed') {
          problem(id,e.message); return;
        }
        const hint = document.getElementById('ds-wait');
        if (hint && id===current) hint.textContent = 'Waiting for a connection…';
      }
      if (current===id && pending===ticket) poll = setTimeout(tick,1800);
    };
    poll = setTimeout(tick,1400);
  }
  async function add(id) {
    const offer = await protocol.invite();
    if (id!==current) { protocol.cancel(offer).catch(()=>{}); return; }
    const ticket = pending = {offer,expiresAt:offer.expiresAt};
    page('Add a device',`<p>On the other device, open <strong>compass.day/waves/#sync</strong> and enter this code within ten minutes.</p>
      ${digits(offer.code)}<p id="ds-wait" role="status">Keep this screen open until both devices show the same six digits.</p>${button('open','Cancel','btn soft wide')}`);
    watch(id,ticket,async ()=>{
      const peer = await protocol.checkInvite(offer);
      if (id!==current || ticket!==pending) return true;
      if (!peer) return false;
      ticket.peer = peer;
      page('Do the numbers match?',`<p>Approve the connection only if your other device shows these same six digits.</p>
        ${digits(peer.handshake.match)}<p class="small muted">${esc(names[peer.kind])} will be able to read and change your chart, activities and Almanac.</p>
        ${button('approve','Approve this device')}${button('open','Cancel','btn soft wide')}`);
      return true;
    });
  }
  async function claim(id) {
    const code = document.getElementById('ds-code').value.replace(/\s/g,'');
    const select = document.getElementById('ds-city'), city = select && select.value!=='' && CITIES[Number(select.value)];
    if (!/^\d{8}$/.test(code) || (!S.loc && !city)) {
      document.getElementById('ds-error').textContent = !/^\d{8}$/.test(code) ? 'Enter all eight digits.' : messages.place;
      return;
    }
    const where = city ? {city:city[0],lat:city[1],lon:city[2],tz:city[3]} : null;
    const request = await protocol.claim(code,where);
    if (id!==current) return;
    const ticket = pending = {expiresAt:request.expiresAt};
    page('Check both devices',`${digits(request.handshake.match)}<p id="ds-wait" role="status">If these six digits also appear on the other device, approve the connection there.</p>${button('open','Cancel','btn soft wide')}`);
    watch(id,ticket,async ()=>{
      const incoming = await protocol.wait(request);
      if (!incoming) return false;
      if (id!==current || ticket!==pending) return true;
      try {
        await run(()=>protocol.accept(incoming),true);
        if (current===id) home(conflict ? '' : 'This device is connected.');
      } catch (e) { problem(id,e.message); }
      return true;
    });
  }

  function describe(type,x) {
    if (x==null) return 'Remove';
    if (type==='birth') return [x.date,x.time || 'Time unknown',x.city || x.tz || offsetLabel(x.offset)].join(' · ');
    if (type==='paused') return x ? 'Chart paused' : 'Chart in use';
    const name = goalName(x);
    if (type==='goals') return [name,feelOf(x),oftenWord(x),x.precision,
      x.useTiming ? 'Use my timing' : 'Standard timing'].filter(Boolean).join(' · ');
    const answer = {yes:'Yes', no:'No', maybe:'Not sure'}[x.reflection?.answer];
    return [name,new Date(x.actualAt || x.at).toLocaleString('en-US',{timeZone:tz()}),
      {caught:'Caught',other:'Logged',skip:'Skipped'}[x.how],answer,x.reflection?.note,x.reflection?.recall].filter(Boolean).join(' · ');
  }
  function review() {
    if (!conflict) return home();
    const rows = conflict.conflicts.map(({kind,local,remote},i)=>{
      const title = {birth:'Birth chart',goals:'Activity',done:'Almanac entry',paused:'Chart timing'}[kind];
      const option = (v,label,value)=>`<label><input type="radio" name="ds-${i}" value="${v}"><span><strong>${label}</strong><br>${esc(describe(kind,value))}</span></label>`;
      return `<fieldset><legend>${title}</legend>${option('local','This device',local)}${option('remote','Other device',remote)}</fieldset>`;
    }).join('');
    page('Review changes',`<p>Choose the version to keep on both devices for each item.</p>${rows}<p id="ds-error" role="alert"></p>${button('resolve','Save my choices')}`);
  }
  function reset() {
    const meta = link();
    dismiss();
    if (meta && meta.owner===owner()) api('leave',{},meta.token).catch(()=>{});
    forget();
  }
  const deviceLabel = d => names[d.kind] + ' · ' + new Date(d.createdAt).toLocaleDateString('en-US',{day:'numeric',month:'short',year:'numeric'});
  async function list(id) {
    const meta = link(), {self,devices} = await protocol.send(meta,'devices');
    if (id!==current) return;
    knownDevices = devices;
    const rows = devices.map((d,i)=>`<div class="between"><span>${esc(deviceLabel(d))}${self===d.id ? ' (here)' : ''}</span>
      ${meta.primary && self!==d.id ? button('remove','Remove','jr-link',i) : ''}</div>`).join('');
    page('Connected devices',`<p class="small muted">Dates show when you connected each device.</p>${rows}${button('open','Back to sync','btn soft wide')}`);
  }
  async function handle(action,v,el) {
    if (action==='open') { open(); return; }
    const id = current;
    if (!id || id.waiting) return;
    id.waiting = true;
    el.disabled = true;
    try {
      if (working) await working.catch(()=>{});
      if (id!==current) return;
      const meta = link();
      switch (action) {
        case 'reconnect':
          await run(()=>protocol.reconnect(),true);
          if (id===current) home();
          break;
        case 'start':
        case 'now':
        case 'resolve': {
          let resolution;
          if (action==='start' && (!S.onboarded || !signed())) throw Error('sign_in');
          if (action==='resolve') {
            if (!conflict) return home();
            const choices = {};
            for (const [i,item] of conflict.conflicts.entries()) {
              const picked = layer.querySelector('input[name="ds-'+i+'"]:checked');
              if (!picked) {
                document.getElementById('ds-error').textContent = 'Choose a version for each item.';
                return;
              }
              choices[item.token] = picked.value;
            }
            resolution = {...conflict,choices};
          }
          await run(()=>action==='start' ? protocol.create() : protocol.sync(resolution),true);
          if (id===current) home(action==='start' ? 'You can now add your other device.' : '');
          break;
        }
        case 'add': await add(id); break;
        case 'enter': enter(); break;
        case 'claim': await claim(id); break;
        case 'approve': {
          const ticket = pending;
          if (!ticket?.peer) throw Error('expired');
          await protocol.approve(ticket.offer,ticket.peer);
          ticket.accepted = true;
          if (id===current) { pending = null; home('Keep Astrowaves open on your other device while it connects.'); }
          break;
        }
        case 'review': review(); break;
        case 'devices': await list(id); break;
        case 'remove': {
          const device = knownDevices?.[Number(v)];
          if (!device || !meta?.primary) throw Error('changed');
          page('Remove this device?',`<p>${esc(deviceLabel(device))} will keep its local copy and stop receiving changes.</p>
            ${button('revoke','Remove device','btn wide',v)}${button('devices','Cancel','btn soft wide')}`);
          break;
        }
        case 'revoke': {
          const device = knownDevices?.[Number(v)];
          if (!device || !meta?.primary) throw Error('changed');
          await protocol.send(meta,'revoke',{id:device.id},true);
          if (id===current) await list(id);
          break;
        }
        case 'leave':
          page('Disconnect this device?',`<p>Astrowaves will keep your local chart and Almanac. Changes here will stay on this device.</p>
            ${meta?.primary ? '<p>If this is your only connected Compass browser, you’ll lose the ability to add devices to this copy.</p>' : ''}
            ${button('disconnect','Disconnect')}${button('open','Cancel','btn soft wide')}`);
          break;
        case 'disconnect':
          if (meta) {
            try { await protocol.send(meta,'leave'); }
            catch (e) { if (e.message!=='unlinked') throw e; }
            if (link()?.token===meta.token) forget();
          }
          if (current===id) home('This device is disconnected.');
          break;
        case 'locate':
        case 'erase': {
          const {id:record} = await protocol.account();
          if (id!==current) return;
          if (!record) return home('This Compass account has no synced record yet.');
          if (meta && record!==meta.id) throw Error('wrong_account');
          remoteId = record;
          page('Turn off sync everywhere?',`${meta ? '' : '<p>This account already has a record. If a connected browser is still available, use a code from that browser to join it.</p>'}
            <p>Turning off sync deletes the encrypted copy from the server and disconnects every device. Each device keeps its own local data. You can’t undo this.</p>
            ${button('open','Keep syncing')}${button('delete','Delete synced copy','btn soft wide')}`);
          break;
        }
        case 'delete': {
          const record = remoteId;
          if (!record || (meta && meta.id!==record)) throw Error('changed');
          await protocol.erase(record);
          if (link()?.id===record) forget();
          if (id===current) home('Sync is off on all devices.');
          break;
        }
      }
    } catch (e) {
      if (e.message==='already_exists' && current===id) home(messages.already_exists);
      else problem(id,e.message);
    } finally {
      id.waiting = false;
      el.disabled = false;
      update();
    }
  }
  function boot() {
    const resume = () => { if (!document.hidden && linked() && !working) schedule(200); };
    const afterEdit = () => { if (dirty && !current && !working && linked()) schedule(); };
    document.addEventListener('toggle',afterEdit,true);
    document.addEventListener('focusout',afterEdit);
    window.addEventListener('online',resume);
    window.addEventListener('focus',resume);
    window.addEventListener('pageshow',resume);
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('storage',event=>{
      if (event.key===storage || event.key==='obs_tester_id' || !event.key) {
        let changedGrant = true;
        if (event.key===storage && event.newValue && event.oldValue) {
          try { changedGrant = JSON.parse(event.newValue).token!==JSON.parse(event.oldValue).token; } catch (_) {}
        }
        if (changedGrant) {
          dismiss();
          if (layer.querySelector('.ds-page')) closeSheet();
          conflict = last = issue = null;
        }
        update();
      }
      if (event.key===KEY || event.key==='obs_tester_id' || event.key===storage) resume();
    });
    setInterval(()=>{ if (!document.hidden && linked() && !working) run(()=>protocol.sync()); },45000);
    resume();
  }
  return {control,linked,schedule,open,dismiss,handle,reset,boot};
}
