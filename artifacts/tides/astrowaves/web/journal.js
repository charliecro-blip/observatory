// Always read from the current device, including after a sync. The local
// write completes before we schedule any optional network work.
function createJournal() {
  const A = createAlmanac(P,Sky), transfer = recordTransfer(P,A);
  const title = v => '<h2 class="journal-title">' + esc(v) + '</h2>';
  const count = (n,one,many) => n + ' ' + (n === 1 ? one : many);
  const dateOf = (t,zone=tz()) => new Date(t).toLocaleDateString('en-US', {timeZone:zone,month:'short',day:'numeric',
    ...(new Date(t).getUTCFullYear() !== new Date().getUTCFullYear() ? {year:'numeric'} : {})});
  const clock = (t,zone) => new Date(t).toLocaleTimeString('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'}).toLowerCase();
  const badge = d => d.how === 'skip' ? 'Skipped' : d.via === 'compass' ? 'Logged in Compass' :
    d.via === 'manual' ? 'Logged separately' : d.how === 'caught' ? 'Caught the wave' : 'Another time';
  const dateLabel = x => dateOf(A.stamp(x.d),x.zone) + (x.at ? ' · ' + clock(x.at,x.zone) : '');
  const journalButton = (action,v,label,cls='jr-link') =>
    `<button type="button" class="${cls}" data-act="jr-${action}" data-v="${esc(v)}">${esc(label)}</button>`;
  const entryOf = d => A.entry(d,tz(),Date.now());
  const current = d => S.goals.find(g => A.matches(g,d));
  const actual = w => A.local(A.start(w),tz());
  let active, limit = 12, edit, pending, request, receipt = '';
  const cache = new Map();
  function invalidate() { cache.clear(); }
  function reset() {
    active = edit = pending = request = null;
    receipt = ''; limit = 12; invalidate();
  }
  function historyFor(g) {
    if (!g || g.oneOff || !S.done.length) return [];
    const id = A.key(g), last = cache.get(id), minute = Math.floor(Date.now()/60000);
    if (last && last.minute === minute && last.done === S.done && last.zone === tz()) return last.rows;
    const rows = A.recent(S.done,g,tz(),Date.now());
    cache.set(id,{minute,done:S.done,zone:tz(),rows});
    return rows;
  }
  // Do not let an old sheet replace changes made in another tab. Read
  // fresh settings just before the one atomic write. On a failed write
  // keep both the original state and the draft in the editor.
  function version(s) {
    return JSON.stringify([s.v, s.onboardedAt, s.onboarded, s.goals, s.done, s.birth, !!s.chartPaused, s.loc]);
  }
  function commit(update, expected) {
    if (typeof firstVisit !== 'undefined' && firstVisit) return firstVisit.commit(update, expected, version);
    let next;
    try {
      const existing = JSON.parse(localStorage.getItem(KEY)) || (!S.onboarded && blank());
      if (!existing || existing.v !== S.v || (expected && expected !== version(S)) ||
          version(Object.assign(blank(),existing,{goals:existing.goals.map(g => ({...g,show:g.show || 'best'}))})) !== version(S))
        return 'The record changed in another tab. Reopen the entry before saving.';
      next = {...existing,goals:S.goals.slice(),done:S.done.slice()};
      update(next);
      localStorage.setItem(KEY,JSON.stringify(next));
    } catch (_) { return 'This browser couldn’t save the change. Check the available storage and try again.'; }
    S.goals = next.goals; S.done = next.done;
    if (next.birth !== undefined) S.birth = next.birth;
    S.chartPaused = !!next.chartPaused;
    if (!S.onboarded && next.onboarded) S = Object.assign(blank(),next);
    if (DeviceSync) DeviceSync.schedule();
    if (HOST && HOST.native) host('save',S);
    PLAN = null; FOUND = {}; MCACHE = {}; RARE = null; if (FIND) delete FIND.result;
    if (typeof longView === 'function') longView.c = {};
    invalidate();
    return '';
  }
  function protectedTime(w) {
    return S.saved.includes(w.id) || S.done.some(d => !d.journalOnly && d.wave === w.id) ||
      !!(S.seen || []).find(x => x.id === w.id && x.reserved);
  }
  function compare(xs,base) {
    const g = base?.goal?.mine;
    if (!g || g.oneOff || !xs.length || !S.done.length || calendarPaused()) return null;
    const rows = historyFor(g);
    if (rows.length < 2 || dayStatus(g,ymd(A.start(base))) || protectedTime(base)) return null;
    return A.compare(base,xs,rows,tz(),Date.now(),protectedTime);
  }
  function choose(xs,base) {
    if (!A.enabled(base?.goal?.mine)) return base;
    return compare(xs,base)?.pick || base;
  }
  function available(pg,key) {
    return pg.windows.filter(w => ymd(w.start) === key && !w.clash && !w.tooLate &&
      +new Date(w.end) > Date.now() && !S.done.some(d => !d.journalOnly && d.wave === w.id));
  }
  function difference(w) {
    if (!A.enabled(w?.goal?.mine)) return null;
    let xs, base;
    if (w.goal.windows) {
      xs = available(w.goal,ymd(w.start)); base = bestOf(xs);
    } else if (FIND?.result?.rows?.includes(w)) {
      xs = FIND.result.rows;
      base = bestOf(xs.filter(v => v.highlight)) || bestOf(xs);
    }
    const choice = compare(xs,base);
    return choice?.pick === w ? choice : null;
  }
  function explanation(c) {
    const yes = c.info.prefer, n = yes ? c.info.yes : c.initial.no;
    const start = tm(A.start(yes ? c.pick : c.base));
    return yes ? `You’d choose ${n} starts near ${start} again.` :
      `You wanted a different time on ${n} days you started near ${start}.`;
  }
  function traceRow(x) {
    const detail = x.answer ? ' · ' + A.answers[x.answer] : '';
    return journalButton('entry',S.done.indexOf(x.d),dateLabel(x) + detail,'jr-ref');
  }
  function trace(w,g,when,nowView=false) {
    const rows = historyFor(g);
    if (!w || !rows.length || g.oneOff) return '';
    const minute = A.local(when,tz()).minute;
    const info = A.evidence(rows,minute), note = A.reminder(rows,minute,w);
    const c = !nowView && difference(w);
    if (!note && !c && !info.nearby.length) return '';
    const shown = c ? (c.info.prefer ? c.info : c.initial).votes : info.nearby;
    const heading = c ? 'Picked from your Almanac' : note ? 'A note from ' + dateOf(note.at,note.zone) : 'From your Almanac';
    const intro = c ? explanation(c) + ' The other close match was ' + tm(A.start(c.base)) + '.' :
      info.nearby.length ? count(info.nearby.length,'start','starts') + ' within an hour of ' + tm(when) + ' in the last 90 days.' : '';
    const why = !note ? '' : note.f.recall === 'chart' ? note.f.contact.planet + ' in your chart is at the same angle.' :
      note.f.recall === 'sky' ? localSkyLabel(note.f.sky) : 'Around the same hour';
    return `<details class="jr-trace"><summary>${esc(heading)}</summary>
      ${note ? `<p class="small muted">${esc(why)}</p><blockquote>${esc(note.f.note)}</blockquote>${traceRow(note)}
        ${nowView ? nextNote(note.d,note) : ''}` : ''}
      ${intro ? `<p>${esc(intro)}</p>` : ''}
      ${shown.filter(x => x !== note).slice(0,4).map(traceRow).join('')}
      ${journalButton('goal',g.want,'See in Almanac')}</details>`;
  }

  function mode(g) {
    const on = A.enabled(g);
    return `<button class="jr-switch" data-act="jr-switch" data-v="${g.want}" role="switch" aria-checked="${on}">
      <span>Use my timing</span><span aria-hidden="true"><span></span></span></button>`;
  }
  function nextDays(g,allMatches=false) {
    const pg = plan()?.goals.find(x => x.want === g.want);
    if (!pg || calendarPaused()) return [];
    return weekDays().map(d => {
      const key = ymd(d);
      if (dayStatus(g,key)) return null;
      const all = available(pg,key);
      // Under “Only the best” the day's original peak may already be
      // over. Keep the same baseline as Today, even after that happens.
      const base = allMatches || showOf(g) === 'all' ? bestOf(all) :
        bestOf(pg.windows.filter(w => ymd(w.start) === key && !w.clash && !w.tooLate));
      if (!base || !all.includes(base)) return null;
      return {base,all,choice:compare(all,base)};
    }).filter(Boolean);
  }
  function miniChart(all,pick) {
    const points = all.map(w => ({w, start:A.start(w), score:w.score})).sort((a,b) => a.start-b.start);
    const from = Math.min(+atHour(points[0].start,S.wake),points[0].start);
    const until = Math.max(+atHour(points[0].start,S.sleep),points.at(-1).start);
    const x = v => 12 + 316*(v.start-from)/Math.max(1,until-from);
    const y = v => 72 - Math.max(10,48*v.score/Math.max(1,...points.map(p => p.score)));
    const focus = points.find(v => v.w === pick);
    const curve = k => {
      let path = 'M0 73';
      points.forEach((v,i) => {
        const left = i ? (x(points[i-1])+x(v))/2 : 0;
        const right = i+1 < points.length ? (x(v)+x(points[i+1]))/2 : 340;
        const top = 73 - (73-y(v))*k;
        path += ` C ${(left+x(v))/2} 73 ${(left+4*x(v))/5} ${top} ${x(v)} ${top}` +
          ` S ${(x(v)+right)/2} 73 ${right} 73`;
      });
      return path;
    };
    return `<svg class="jr-plot" viewBox="0 0 340 81" aria-hidden="true">
      <path d="${curve(1)} Z" fill="currentColor" opacity=".09"/>
      ${[.22,.41,.6,.8,1].map(k => `<path d="${curve(k)}" stroke="currentColor" stroke-width="${k===1?2.5:1.35}" opacity="${k}" fill="none"/>`).join('')}
      <path d="M${x(focus)} 5V75" stroke="currentColor" stroke-dasharray="3 4" opacity=".7"/>
      ${points.map(v => `<circle cx="${x(v)}" cy="${y(v)}" r="3.6" fill="var(--surface)" stroke="currentColor" stroke-width="1.8"/>`).join('')}
      <g transform="translate(${x(focus)} ${y(focus)})"><circle r="11" fill="var(--ink)"/><path d="M0-8Q0 0 7 0Q0 0 0 8Q0 0-7 0Q0 0 0-8" fill="var(--surface)"/></g>
      </svg><div class="jr-axis"><span>${tm(from)}</span><span>${tm(until)}</span></div>`;
  }
  function comparison(g) {
    const days = nextDays(g), day = days.find(v => v.choice) || days[0];
    const on = A.enabled(g), rows = historyFor(g), votes = rows.filter(x => ['yes','no'].includes(x.answer));
    let display = '';
    if (day) {
      const c = day.choice, w = on && c ? c.pick : day.base;
      const other = c && (on ? c.base : c.pick);
      const lead = c && on ? 'Picked from your Almanac' : 'Next wave';
      display = `<div class="jr-comparison">
        <div class="eyebrow">${esc(c && !on ? 'With timing off' : c ? lead : on ? 'Upcoming wave' : lead)}</div>
        <div class="jr-day"><button class="jr-start" data-act="wave" data-id="${esc(w.id)}">${esc(dayName(A.start(w)))} · ${tm(A.start(w))}</button>
        <button class="jr-link" data-act="wave" data-id="${esc(w.id)}">See wave</button></div>
        ${c ? miniChart(day.all,w) + `<p class="small">${esc(explanation(c))}</p>
          <button class="jr-link" data-act="wave" data-id="${esc(other.id)}">${on ? 'Original pick' : 'With my timing'} · ${tm(A.start(other))}</button>` : ''}
        </div>`;
    }
    const status = !rows.length ? 'Add a start time to a session from the last 90 days to compare times.' :
      !votes.length ? 'Mark the times you’d choose again below.' :
      new Set(votes.map(x => x.day)).size < 2 ? 'One more day around the same hour can help you compare starts.' :
      !day?.choice ? 'Your answers haven’t changed a pick in the next seven days.' : '';
    const proof = day?.choice && (day.choice.info.prefer ? day.choice.info : day.choice.initial);
    return `<div class="card jr-panel">
      ${display}
      ${proof ? `<details class="jr-proof"><summary>${count(proof.votes.length,'answer','answers')} near ${tm(A.start(proof.prefer ? day.choice.pick : day.choice.base))}</summary>
        ${proof.votes.map(traceRow).join('')}</details>` : ''}
      ${mode(g)}${status ? `<p class="small muted">${esc(status)}</p>` : ''}
      <details class="jr-how"><summary>How timing works</summary>
        <p>For ${esc(goalName(g))}, Astrowaves looks back 90 days for starts within an hour of a wave. Only your last Yes or No on each day counts.</p>
        <p>If at least two days and two thirds of your answers agree, the time you prefer can come first. Both waves must be close in strength, on the same day and clear of conflicts and cautions.</p>
        <p>You can switch this off at any time. The words in your notes never affect the order.</p></details>
      </div>`;
  }
  function buttons(choice,oneTap) {
    return `<div class="jr-answers" role="group" aria-label="Would you choose this time again?">${Object.keys(A.answers).map(k =>
      `<button type="button" data-act="jr-${oneTap == null ? 'answer' : 'quick'}" data-v="${k}" aria-pressed="${choice === k}"${oneTap == null ? '' : ' data-index="' + oneTap + '"'}>${A.answers[k]}</button>`
    ).join('')}</div>`;
  }
  function row(d,g,prompt) {
    const x = entryOf(d), index = S.done.indexOf(d), prefix = g ? '' : A.name(d) + ' · ';
    const label = x?.answer ? 'Choose again? ' + A.answers[x.answer] : badge(d);
    const when = x ? dateLabel(x) : dateOf(A.stamp(d));
    const content = `<span class="jr-copy"><strong>${esc(prefix + when)}</strong><span class="small muted">${esc(label)}
      ${x?.f.note ? ' · Note' : ''}${x?.zone && x.zone !== tz() ? ' · ' + esc(x.zone) : ''}</span></span>`;
    const call = x?.answer || x?.f.note ? 'Edit' : !x?.at ? 'Add time' : prompt ? 'Add note' : 'Review';
    return `<div class="jr-row">${x ? `<button class="jr-open" data-act="jr-entry" data-v="${index}">${content}<span>${call}</span></button>` : content}
      ${prompt && x?.at && !x.answer ? `<div class="jr-prompt">Would you choose this time again?${buttons('',index)}</div>` : ''}</div>`;
  }

  function almanac() {
    const logs = S.done.slice().sort((a,b) => +new Date(A.stamp(b)) - +new Date(A.stamp(a)));
    const logged = logs.filter(d => d.how !== 'skip');
    if (!active || active !== 'all' && !S.goals.some(g => g.want === active))
      active = current(logged[0] || {})?.want || (logs.length ? 'all' : S.goals[0]?.want);
    const g = S.goals.find(g => g.want === active);
    const visible = g ? logs.filter(d => A.matches(g,d)) : logs;
    const first = visible.find(d => { const x = entryOf(d); return x?.at && !x.answer; });
    const tabs = S.goals.map(gl => ({want:gl.want, name:goalName(gl)}));
    if (logs.length) tabs.push({want:'all', name:'All entries'});
    const caught = logged.filter(d => d.how === 'caught').length;
    const countFor = gl => logged.filter(d => A.matches(gl,d) && +new Date(A.stamp(d)) >= periodStart('week')).length;
    const label = g ? count(visible.filter(d => d.how !== 'skip').length,'session','sessions') + ' · ' + countFor(g) + ' this week' :
      count(logged.length,'session','sessions') + ' · ' + caught + ' caught on a wave';
    const transferButton = journalButton('import','','Bring in my record','btn soft wide');
    const switches = tabs.length > 3 || tabs.some(t => t.name.length > 24) ?
      `<select id="jr-filter" aria-label="Show entries for">${tabs.map(t => `<option value="${esc(t.want)}"${t.want===active?' selected':''}>${esc(t.name)}</option>`).join('')}</select>` :
      tabs.length > 1 ? `<div class="jr-tabs" role="group" aria-label="Show entries for">${tabs.map(t =>
      `<button class="chip${t.want===active?' on':''}" data-act="jr-filter" data-v="${t.want}" aria-pressed="${t.want===active}">${esc(t.name)}</button>`
    ).join('')}</div>` : '';
    const sync = DeviceSync && !VISIT ? DeviceSync.control() : '';
    const blank = !logs.length ? `<div class="card jr-empty"><h2>Have you logged waves elsewhere?</h2>
      ${sync ? `<p>${DeviceSync.linked() ? 'New entries will appear here as your devices sync.' : 'Connect your devices to keep your chart and entries together.'}</p>${sync}` : ''}
      <p>You can also bring in an older iPhone record once by file or by pasting a copy.</p>${transferButton}</div>` :
      !visible.length ? `<p>No entries for ${esc(goalName(g))} yet.</p>` : '';
    return `<div class="between"><h1>Your Almanac</h1><button class="chip" data-act="logsheet">Log a session</button></div>
      ${receipt ? `<p class="jr-receipt" role="status">${esc(receipt)}</p>` : ''}
      ${logs.length ? switches : ''}
      ${logs.length ? `<div class="jr-tally">${esc(label)}</div>` : ''}
      ${g && visible.some(d => d.how !== 'skip') ? comparison(g) : ''}
      ${blank}
      ${visible.length ? `<section class="jr-history"><h2>Entries</h2>${visible.slice(0,limit).map(d => row(d,g,d===first)).join('')}
        ${limit < visible.length ? journalButton('more','','Show older entries','btn soft wide') : ''}</section>` : ''}
      ${!S.birth?.utc ? journalButton('chart','','Add my birth chart','btn soft wide') : ''}
      ${logs.length ? `<details class="card jr-stats"><summary>All activities · ${count(logged.length,'session','sessions')}</summary>
        ${S.goals.map(gl => `<div class="jr-statline"><strong>${esc(goalName(gl))}</strong><span>${countFor(gl)} this week</span></div>`).join('')}
        <p>${caught} caught on a wave · ${logged.length-caught} at another time · ${logs.length-logged.length} skipped</p>
        ${plusOn() ? patterns(logs) : ''}</details>${flavorSuggestion()}${transferButton}` : ''}
      <div class="jr-transfer"><div class="jr-actions">${logs.length ? sync : ''}<button class="jr-link" data-act="export">Export my record</button></div>
        <p class="small muted">The export includes activities, entries and timing answers. It leaves out your birth details and private notes.</p></div>`;
  }
  function showActivity(want, top) {
    active = want; limit = 12; receipt = ''; TAB = 'almanac'; closeSheet(); render();
    if (top) scrollTo(0,0);
    app.querySelector('.jr-tabs button[aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function showChart() {
    closeSheet(); TAB = 'you'; render();
    const input = document.getElementById('b-date') || document.getElementById('jr-compass');
    const panel = document.getElementById('your-birth');
    if (panel) panel.open = true;
    input.closest('.card').scrollIntoView({block:'start'});
    if (!compassOwner()) input.focus({preventScroll:true});
  }
  function problem(message) {
    const p = document.getElementById('jr-error');
    if (p) { p.textContent = message; if (message) p.scrollIntoView({block:'nearest'}); }
    else if (message) toast(message);
  }
  function update(d,values,expected) {
    const index = S.done.indexOf(d);
    if (index < 0) return 'This entry changed in another tab. Reopen it before saving.';
    return commit(next => { next.done[index] = values; },expected);
  }
  function withAnswer(d,answer) {
    const f = {...d.reflection}, now = Date.now();
    if (A.hasAnswer(answer)) {
      if (answer !== f.answer) f.answeredAt = now;
      f.answer = answer;
    } else { delete f.answer; delete f.answeredAt; }
    f.updatedAt = now;
    const result = {...d,reflection:f};
    if (!f.answer && !f.note) delete result.reflection;
    if (result.reflection || result.actualAt) {
      result.recordedZone = entryOf(result).zone;
      if (!d.linkedTiming && current(d)) result.timingAct = actOf(current(d));
    }
    return result;
  }
  function quick(d,answer) {
    if (!entryOf(d)?.at || !A.hasAnswer(answer)) return;
    const error = update(d,withAnswer(d,answer));
    if (error) return problem(error);
    render();
    toast('Answer saved');
  }
  // Older records contain a start but no observation coordinates. Rebuild
  // the moment only on demand, naming the location used for the calculation.
  function context(d,x) {
    const g = current(d);
    if (!g || !x.at || !S.loc) return {};
    const r = momentAt(new Date(x.at)).ranked.find(v => v.want === d.want);
    if (!r) return {};
    const contact = r.chartHits?.[0];
    const signals = localReasons(r).filter(s => / (?:rising|setting|on the Midheaven|on the IC|hour)$/.test(s) &&
      Object.prototype.hasOwnProperty.call(P.WORD,planetOf(s)) && whyLine(s,g));
    return {g,r,contact,signals};
  }
  function nextNote(d,x) {
    if (!x.f.note || !x.f.recall || !x.at || !current(d) ||
        !historyFor(current(d)).some(v => v.d === d)) return '';
    for (const day of nextDays(current(d),true)) {
      const w = day.all.find(w => A.reminder([x],actual(w).minute,w));
      if (w) return `<button class="jr-link" data-act="wave" data-id="${esc(w.id)}">Next match · ${esc(dayName(A.start(w)))} at ${tm(A.start(w))}</button>`;
    }
    return '<p class="small muted">No open match in the next seven days.</p>';
  }

  function editor(d) {
    const x = entryOf(d);
    if (!x) return;
    const g = current(d);
    const candidate = (!g || d.linkedTiming) && S.goals.find(goal => goal.want === d.want);
    edit = {d,x,goal:g,when:x.at,answer:x.answer,version:version(S),candidate};
    sheet(`<div class="eyebrow">${esc(badge(d))}</div>${title(A.name(d))}
      <p class="jr-when">${esc(dateLabel(x))}<span class="small muted"> · ${esc(x.zone.replaceAll('_',' '))}</span></p>
      ${d.how === 'caught' && x.at && !d.actualAt ? '' :
        `<div class="field"><label for="jr-time">When did you start?</label>
        <input id="jr-time" type="time" value="${x.time || ''}" aria-describedby="jr-zone"></div>`}
      ${!x.at || d.actualAt ? '<p class="small muted" id="jr-zone">Leave the time blank if you’re unsure.</p>' : ''}
      ${candidate ? `<label class="jr-link-choice"><input type="checkbox" id="jr-link-entry"${g ? ' checked' : ''}>
        <span>Count this session toward “${esc(goalName(candidate))}” and use it for timing.</span></label>` : ''}
      <section id="jr-reply">
        <strong>Would you choose this time again?</strong>${buttons(x.answer)}
        ${journalButton('clear','','Clear answer')}
      </section>
      <div class="field"><label for="jr-note">Private note</label>
        <textarea id="jr-note" rows="3" maxlength="300" placeholder="What helped or got in the way?">${esc(x.f.note || '')}</textarea>
      </div>
      <div id="jr-matches"></div>
      <p role="alert" id="jr-error"></p>
      <div class="jr-save"><button class="btn wide" data-act="jr-save">Save entry</button></div>`);
    syncMatches();
  }
  function answer(value) {
    edit.answer = value;
    for (const btn of layer.querySelectorAll('[data-act="jr-answer"]'))
      btn.setAttribute('aria-pressed',String(btn.getAttribute('data-v') === value));
    layer.querySelector('[data-act="jr-clear"]').hidden = !value;
  }
  function syncMatches() {
    const {d,x,goal} = edit;
    const time = document.getElementById('jr-time');
    const same = !time || time.value === (x.time || '');
    const timestamp = same ? x.at : A.timeOn(d,x.zone,time.value,Date.now());
    const invalid = !same && !!time.value && !timestamp;
    edit.when = timestamp;
    edit.invalid = invalid;
    problem(invalid ? 'Choose a time that has already passed on this date.' : '');
    document.getElementById('jr-reply').hidden = !timestamp;
    answer(timestamp ? edit.answer : '');
    const area = document.getElementById('jr-matches');
    edit.matches = [{value:'', name:'Only in Almanac'}];
    const point = timestamp && A.local(timestamp,x.zone), today = A.local(Date.now(),tz()).day;
    if (!goal || !point || point.day < today-89 || point.day > today) {
      area.innerHTML = !goal ? '<p class="small muted">This entry belongs to an activity outside your current list.</p>' :
        point ? '<p class="small muted">Only starts from the last 90 days can affect future waves.</p>' : '';
      return;
    }
    const info = context(d,{...x,at:timestamp});
    edit.matches.push({value:'hour',name:'Around this hour'});
    const sky = info.signals?.[0];
    if (sky) edit.matches.push({value:'sky',name:localSkyLabel(sky),sky});
    if (info.contact) {
      const {planet,angle} = info.contact;
      edit.matches.push({value:'chart',name:planet + ' in my chart at this angle',contact:{planet,angle}});
    }
    let selected = 0;
    if (same && x.f.recall) {
      selected = edit.matches.findIndex(o => o.value === x.f.recall &&
        o.sky === x.f.sky && o.contact?.planet === x.f.contact?.planet && o.contact?.angle === x.f.contact?.angle);
      if (selected < 0) {
        selected = edit.matches.length;
        edit.matches.push({value:x.f.recall,sky:x.f.sky,contact:x.f.contact,
          name:x.f.recall === 'sky' ? localSkyLabel(x.f.sky) : x.f.contact.planet + ' in my chart' + (S.chartPaused ? ' (paused)' : '')});
      }
    }
    area.innerHTML = `<div id="jr-return"${document.getElementById('jr-note').value.trim() ? '' : ' hidden'}><div class="field"><label for="jr-recall">Show me this note</label>
      <select id="jr-recall">${edit.matches.map((m,i) => `<option value="${i}"${i===selected?' selected':''}>${esc(m.name)}</option>`).join('')}</select></div>
      <p class="small muted">${DeviceSync?.linked() ? 'Notes sync to your connected devices.' : 'Notes stay here unless you turn on sync.'} Tap the date in Now or on a matching wave to read yours.</p></div>
      ${sky || info.contact ? `<p class="small muted">Calculated for ${esc(S.loc.city || tz())} at ${tm(timestamp)}.</p>` : ''}
      ${sky ? `<details class="jr-how"><summary>${esc(localSkyLabel(sky))}</summary><p>${esc(whyLine(sky,goal))}</p></details>` : ''}
      ${info.contact ? chartDetails(info.r,actOf(goal),timestamp) : ''}
      ${same ? nextNote(d,x) : ''}`;
  }
  function saveEntry() {
    const {d,x,when,invalid} = edit;
    if (invalid) return problem('Choose a time that has already passed on this date.');
    const note = document.getElementById('jr-note').value.trim();
    const option = edit.matches[+(document.getElementById('jr-recall')?.value || 0)];
    const copy = {...d};
    if (document.getElementById('jr-time')) {
      if (when) copy.actualAt = when;
      else delete copy.actualAt;
    }
    const result = withAnswer(copy,when ? edit.answer : '');
    if (!result.reflection && note) result.reflection = {updatedAt:Date.now()};
    const f = result.reflection;
    if (f) {
      delete f.note; delete f.recall; delete f.sky; delete f.contact;
      if (note) {
        f.note = note.slice(0,300);
        result.recordedZone = x.zone;
        if (!d.linkedTiming && edit.goal) result.timingAct = actOf(edit.goal);
        if (when && option?.value) {
          f.recall = option.value;
          if (option.sky) f.sky = option.sky;
          if (option.contact) f.contact = option.contact;
        }
      }
      if (!f.answer && !f.note) delete result.reflection;
    }
    if (edit.candidate) {
      if (document.getElementById('jr-link-entry').checked) {
        delete result.journalOnly;
        result.linkedTiming = A.key(edit.candidate);
      } else {
        result.journalOnly = true;
        delete result.linkedTiming;
        if (f) { delete f.contact; delete f.recall; delete f.sky; }
      }
    }
    const error = update(d,result,edit.version);
    if (error) return problem(error);
    edit = null; closeSheet(); render(); toast('Entry saved');
  }
  function replaceChart(before,after,done) {
    if (!before || before === after) return;
    for (const d of done) {
      const f = d.reflection;
      if (f?.recall === 'chart') { delete f.recall; delete f.contact; }
    }
    invalidate();
  }
  function chartOptions(shortcut=false) {
    if (!COMPASS_WEB || !compassOwner() || !S.onboarded) return '';
    return `<div><button class="jr-link"${shortcut ? '' : ' id="jr-compass"'} type="button" data-act="jr-read">Review my Compass chart</button></div>`;
  }
  async function reviewChart() {
    const owner = compassOwner(), ticket = request = {owner,version:version(S)};
    sheet(title('Your Compass chart') + '<p role="status">Checking the chart saved in Compass…</p>');
    let result;
    try { result = await readCompassBirth(owner); }
    catch (_) { result = {error:'offline'}; }
    if (ticket !== request || !layer.innerHTML) return;
    const errors = {
      session:'Sign in to Compass in this browser to copy your chart.',
      empty:'This Compass account has no saved birth chart.',
      offline:'Compass couldn’t load the chart. Try again when you’re connected.',
      invalid:'Check the date, time and time zone in Compass before copying this chart.'
    };
    if (result.error) {
      sheet(title('Your Compass chart') + '<p>' + errors[result.error] + '</p>' +
        journalButton('read','','Try again','btn soft wide'));
      return;
    }
    const b = ticket.birth = result.birth;
    const same = S.birth?.utc === b.utc && !!S.birth.time === !!b.time;
    const date = new Date(b.date + 'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
    sheet(`${title('Your Compass chart')}
      <div class="card"><strong>${esc(date)}</strong><br>${esc(b.time || 'Noon estimate')} · ${offsetLabel(b.offset)}
      ${b.city ? '<br>' + esc(b.city) : ''}</div>
      ${same ? '<p>Astrowaves already uses this chart.</p>' : `<p>Astrowaves will keep a copy in this browser${DeviceSync?.linked() ? ' and sync it to your connected devices' : ''}. Anyone using this browser profile can see it. Changes in Astrowaves won’t replace your Compass chart.</p>
      ${S.birth?.utc ? '<p>Replacing your chart keeps your entries and changes chart reminders to Only in Almanac.</p>' : ''}
      <p role="alert" id="jr-error"></p>
      ${journalButton('copy','',S.birth?.utc ? 'Replace my Astrowaves chart' : 'Use this chart in Astrowaves','btn wide')}`}
      ${journalButton('close','',same ? 'Done' : 'Cancel','btn soft wide')}`);
  }
  function saveChart(birth,before) {
    return commit(next => {
      // Keep the old note bindings intact if the storage write fails.
      next.done = next.done.map(d => d.reflection?.recall === 'chart' ? {...d,reflection:{...d.reflection}} : d);
      replaceChart(S.birth?.utc,birth.utc,next.done);
      next.birth = birth;
    },before);
  }
  function copyChart() {
    if (!request?.birth || !request.owner || request.owner !== compassOwner())
      return problem('The Compass account changed. Review the chart again before copying it.');
    const error = saveChart(request.birth,request.version);
    if (error) return problem(error);
    closeSheet(); render();
    toast(S.chartPaused ? 'Chart copied with timing paused.' : 'Chart copied to Astrowaves');
  }

  function importSheet(text='') {
    pending = null;
    const cityPicker = !S.loc ? `<div class="field"><label for="jr-city">Where will you be?</label>
      <select id="jr-city"><option value="">Choose a city</option>
      ${CITIES.map((c,i) => `<option value="${i}">${esc(c[0])}</option>`).join('')}</select></div>` : '';
    sheet(`${title('Bring in my record')}
      <p>In the other copy of Astrowaves, open Almanac and choose <strong>Export my record</strong>. Copy the text here or choose a file.</p>
      ${cityPicker}
      <div class="field"><label for="jr-paste">Paste your record</label>
        <textarea id="jr-paste" rows="4" autocomplete="off" autocorrect="off" spellcheck="false">${esc(text)}</textarea></div>
      <div class="field"><label for="jr-file">Or choose a text or JSON file</label>
        <input id="jr-file" type="file" accept=".json,.txt,text/plain,application/json"></div>
      <p class="small muted">You’ll review the entries before adding them to this browser. The iPhone export leaves out birth details.</p>
      <p role="alert" id="jr-error"></p><button class="btn wide" data-act="jr-preview">Review record</button>`);
  }
  async function preview() {
    const field = document.getElementById('jr-paste');
    const file = document.getElementById('jr-file').files[0];
    let where = S.loc, text = field.value;
    if (!where) {
      const i = document.getElementById('jr-city').value;
      if (i === '') return problem('Choose a city to set the time zone for your entries.');
      const [city,lat,lon,tz] = CITIES[+i]; where = {city,lat,lon,tz};
    }
    if (file && text.trim()) return problem('Clear the text or remove the file to review one record at a time.');
    if (file && file.size <= transfer.maxLength) {
      try { text = await file.text(); }
      catch (_) { return problem('The file couldn’t be read. Try pasting the text.'); }
    }
    if (!field.isConnected) return;
    const zone = where.tz || tz();
    const r = transfer.review(text,S,zone,Date.now(),plusOn() ? 12 : 2);
    if (r.error === 'size' || file?.size > transfer.maxLength) return problem('Choose a record under 4 MB with up to 10,000 entries.');
    if (r.error) return problem('Use the whole record from Almanac → Export my record.');
    const available = !!(r.added.length || r.logs.length);
    pending = {where,text,r,version:version(S)};
    const line = (n,one,many) => n ? `<li>${count(n,one,many)}</li>` : '';
    const name = gl => esc(goalName(gl));
    const currentNames = r.kept.map(v => `<li>Your settings for “${name(v.mine)}” will stay as they are.</li>`).join('');
    const conflicts = r.conflicts.map((v,i) => `<label class="jr-link-choice"><input type="checkbox" id="jr-link-${i}">
      <span>Count “${esc(v.name)}” (${count(v.logs.length,'entry','entries')}) toward “${name(v.g)}” here.</span></label>`).join('');
    sheet(`${title('Review your record')}
      <div class="jr-review">
        <h3>${count(r.logs.length,'new entry','new entries')}</h3>
        <p>${count(r.added.length,'new activity','new activities')}${r.added.length ? ' · ' + r.added.map(name).join(', ') : ''}</p>
        <ul>${line(r.duplicate,'duplicate left out','duplicates left out')}
          ${line(r.invalid,'entry couldn’t be read','entries couldn’t be read')}
          ${line(r.invalidGoals,'activity couldn’t be read','activities couldn’t be read')}
          ${currentNames}
          ${r.unavailable.map(gl => `<li>There’s no room for “${name(gl)}” in the planner. Its entries will still appear in All entries.</li>`).join('')}</ul>
        ${conflicts ? `<h3>Same activity?</h3><p>Leave these unchecked to keep them in All entries without changing your goals or timing.</p>${conflicts}` : ''}
        ${r.logs.length ? `<details><summary>Check the entries</summary><div class="jr-reviewlist">${r.logs.map(d => {
          const x = A.entry(d,zone,Date.now());
          return `<p>${esc(A.name(d))} · ${esc(x ? dateLabel(x) : dateOf(A.stamp(d),d.recordedZone))} · ${esc(badge(d))}</p>`;
        }).join('')}</div></details>` : ''}
      </div>
      <p class="small muted">Older entries without a time zone use ${esc(zone.replaceAll('_',' '))}. Your current activities and birth chart stay as they are.</p>
      <p role="alert" id="jr-error"></p>
      ${available ? '<button class="btn wide" data-act="jr-accept">Add to my Almanac</button>' : '<p>There’s nothing new to add.</p>'}
      ${journalButton('revise','','Back','btn soft wide')}`);
  }
  function accept() {
    if (!pending) return;
    const {r,where,version:before} = pending;
    const links = new Map();
    r.conflicts.forEach((v,i) => {
      if (document.getElementById('jr-link-'+i).checked) v.logs.forEach(d => links.set(d,A.key(v.g)));
    });
    const logs = r.logs.map(d => {
      if (!links.has(d)) return d;
      const copy = {...d,linkedTiming:links.get(d)};
      delete copy.journalOnly;
      return copy;
    });
    const error = commit(next => {
      next.goals = next.goals.concat(r.added);
      next.done = next.done.concat(logs);
      if (!next.loc) next.loc = where;
      if (!next.onboarded) {
        next.onboarded = true; next.onboardedAt = Date.now(); next.newsSeen = NEWS[0].id;
      }
    },before);
    if (error) return problem(error);
    pending = null;
    const d = logs.find(x => x.how !== 'skip' && current(x));
    active = d ? d.want : 'all';
    limit = 12; TAB = 'almanac'; closeSheet();
    receipt = 'Added ' + count(r.logs.length,'entry','entries') + ' and ' +
      count(r.added.length,'activity','activities') + ' to this browser.';
    render(); scrollTo(0,0);
  }
  function handle(action,v,el) {
    switch (action) {
      case 'filter': showActivity(v,false); break;
      case 'goal': showActivity(v,true); break;
      case 'chart': showChart(); break;
      case 'read': return reviewChart();
      case 'copy': copyChart(); break;
      case 'close': closeSheet(); break;
      case 'switch': {
        const i = S.goals.findIndex(g => g.want === v);
        if (i < 0) return;
        const g = {...S.goals[i]};
        if (A.enabled(g)) delete g.useTiming; else g.useTiming = A.key(g);
        const error = commit(next => { next.goals[i] = g; });
        if (error) return problem(error);
        render();
        app.querySelector('.jr-switch')?.focus({preventScroll:true});
        break;
      }
      case 'more': limit += 30; render(); break;
      case 'entry': editor(S.done[+v]); break;
      case 'answer': answer(v); break;
      case 'clear': answer(''); break;
      case 'quick': quick(S.done[+el.getAttribute('data-index')],v); break;
      case 'save': saveEntry(); break;
      case 'import': importSheet(); break;
      case 'preview': return preview();
      case 'revise': importSheet(pending?.text); break;
      case 'accept': accept(); break;
    }
  }
  document.addEventListener('change',ev => {
    if (ev.target.id === 'jr-time' && edit) syncMatches();
    if (ev.target.id === 'jr-filter') showActivity(ev.target.value,false);
  });
  document.addEventListener('input',ev => {
    if (ev.target.id === 'jr-note') {
      const box = document.getElementById('jr-return');
      if (box) box.hidden = !ev.target.value.trim();
    }
  });
  return {choose,trace,difference,almanac,saveChart,handle,reset,invalidate,importSheet,showChart,
    chartOptions, offsetLabel,
    pauseChart(paused) { return commit(next => { next.chartPaused = paused; }); },
    dismiss() { pending = edit = request = null; },
    record: () => transfer.record(S,Date.now()),
    signed(d,g) { d.recordedZone = tz(); if (g?.want) d.timingAct = actOf(g); },
    activity(g) { active = g.want; limit = 12; receipt = ''; }
  };
}
