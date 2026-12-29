// Accept the JSON produced by the existing web, iPhone and Scriptable
// "Export my record" buttons. Never merge a settings object into the app.
function recordTransfer(P, A) {
  const maxLength = 4 * 1024 * 1024;
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  function check(ok) { if (!ok) throw Error('invalid'); }
  function text(v, max) {
    if (v == null) return '';
    check(typeof v === 'string' && v.length <= max && !/[\u0000-\u0008\u000b-\u001f]/.test(v));
    return v;
  }
  function instant(v,now) {
    check(typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(v));
    const t = Date.parse(v);
    check(Number.isFinite(t) && t >= 0 && t <= now + 60000);
    const iso = new Date(t).toISOString();
    check(iso.slice(0,19) === v.slice(0,19));
    return iso;
  }
  function wantOf(o) {
    check(o && typeof o.want === 'string' && own(P.GOALS,o.want));
    return o.want;
  }
  function validAct(want,act) {
    return typeof act === 'string' && /^[a-z][a-z0-9-]{0,64}$/.test(act) &&
      (!!P.FLAVORS[want]?.some(x => x[0] === act) || P.actFor(want,act) === act);
  }
  function activity(g) {
    const want = wantOf(g);
    const label = text(g.label,500).trim() || P.GOALS[want].name;
    const goal = {want,label,flavor: validAct(want,g.flavor) ? g.flavor : null,
      per: ['day','week','month'].includes(g.per) ? g.per : 'any',
      times: Number.isInteger(g.times) && g.times > 0 && g.times <= 31 ? g.times : 1,
      show: g.show === 'all' ? 'all' : 'best'};
    if (['hours','day','moment'].includes(g.precision)) goal.precision = g.precision;
    return goal;
  }
  function log(raw,source,now,zone) {
    const want = wantOf(raw), at = instant(raw.at,now);
    const how = raw.how || (typeof raw.onWave === 'boolean' && (raw.onWave ? 'caught' : 'other'));
    check(['caught','skip','other'].includes(how));
    const wave = text(raw.wave,200) || null;
    const label = text(raw.label,500) || source?.label || P.GOALS[want].name;
    const d = {want,label,at,how,wave,planet: typeof raw.planet === 'string' && own(P.WORD,raw.planet) ? raw.planet : null,
      word: text(raw.word,500) || null};
    if (['compass','manual'].includes(raw.via)) d.via = raw.via;
    if (['yes','no','unsure'].includes(raw.anyway)) d.anyway = raw.anyway;
    if (raw.forWaveAt && how !== 'caught') d.forWaveAt = instant(raw.forWaveAt,now);
    if (validAct(want,raw.timingAct)) d.timingAct = P.actFor(want,raw.timingAct);
    else if (source && A.name(d) === A.name(source)) d.timingAct = P.actFor(want,source.flavor);
    d.recordedZone = A.clock(raw.recordedZone) ? raw.recordedZone : zone;
    if (how !== 'skip' && raw.actualAt) {
      d.actualAt = instant(raw.actualAt,now);
      check(A.local(d.actualAt,d.recordedZone).day === A.local(A.stamp(d),d.recordedZone).day);
    }
    if (A.hasAnswer(raw.wouldRepeat) && A.entry(d,zone,now)?.at) {
      const t = raw.answeredAt ? +new Date(instant(raw.answeredAt,now)) : +new Date(at);
      d.reflection = {answer:raw.wouldRepeat, answeredAt:t, updatedAt:t};
    }
    return d;
  }
  // The same wave can have a different reply timestamp on the other
  // device. A manual session is identified by its precise log instant.
  function id(d) {
    return JSON.stringify([d.want, d.wave || null, d.wave ? null : +new Date(d.at)]);
  }
  function review(input,state,zone,now,limit) {
    if (typeof input !== 'string' || input.length > maxLength) return {error:'size'};
    let raw;
    try { raw = JSON.parse(input.trim()); } catch (_) { return {error:'format'}; }
    if (!raw || !Array.isArray(raw.goals) || !Array.isArray(raw.done) || !raw.exported) return {error:'format'};
    if (raw.done.length > 10000 || raw.goals.length > 100) return {error:'size'};
    const added = [], logs = [], kept = [], unavailable = [], sources = new Map(), conflicts = new Map();
    const seen = new Set(state.done.map(id));
    let duplicate = 0, invalid = 0, invalidGoals = 0;
    for (const v of raw.goals) {
      try {
        const g = activity(v);
        if (sources.has(g.want)) continue;
        sources.set(g.want,g);
        const mine = state.goals.find(old => old.want === g.want);
        if (mine) {
          if (A.key(g) !== A.key(mine)) kept.push({incoming:g,mine});
        } else if (state.goals.length + added.length < limit) added.push(g);
        else unavailable.push(g);
      } catch (_) { invalidGoals++; }
    }
    for (const item of raw.done) {
      try {
        const d = log(item,sources.get(item?.want),now,zone);
        const k = id(d);
        if (seen.has(k)) { duplicate++; continue; }
        seen.add(k);
        const g = state.goals.find(x => x.want === d.want) || added.find(x => x.want === d.want);
        if (!g || !A.matches(g,d)) {
          // An old project with a familiar category does not complete
          // today's goal. Keep the original label even after linking.
          d.journalOnly = true;
          if (g) {
            const key = JSON.stringify([d.want,A.name(d),d.timingAct]);
            if (!conflicts.has(key)) conflicts.set(key,{g,name:A.name(d),logs:[]});
            conflicts.get(key).logs.push(d);
          }
        }
        logs.push(d);
      } catch (_) { invalid++; }
    }
    return {added,logs,kept,conflicts:[...conflicts.values()],unavailable,duplicate,invalid,invalidGoals};
  }
  function record(state,now) {
    const goals = state.goals.map(({useTiming,...goal}) => goal);
    const done = state.done.map(({reflection,linkedTiming,journalOnly,...entry}) => {
      if (A.hasAnswer(reflection?.answer)) {
        entry.wouldRepeat = reflection.answer;
        entry.answeredAt = new Date(reflection.answeredAt).toISOString();
      }
      return entry;
    });
    return {exported:new Date(now).toISOString(),goals,done};
  }
  return {review,record,maxLength};
}
