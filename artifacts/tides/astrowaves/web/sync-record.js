// A small allowlist keeps device settings, credentials, calendar contents
// and analytics out of every sync snapshot, including the first upload.
function waveSyncRecord(P,A) {
  const check = b => { if (!b) throw Error('format'); };
  const obj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const string = (x,n=1000) => typeof x === 'string' && x.length <= n;
  const validTime = t => string(t,40) && Number.isFinite(Date.parse(t));
  const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const has = (o,k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o,k);
  const select = (o,names) => {
    const copy = {};
    for (const k of names.split(' ')) {
      if (!has(o,k) || o[k] === undefined) continue;
      const v = o[k];
      check(v === null || typeof v === 'boolean' || Number.isFinite(v) || string(v,4096));
      copy[k] = v;
    }
    return copy;
  };
  function birth(b) {
    if (b == null) return null;
    check(obj(b) && validTime(b.utc) && string(b.date,10) && /^\d{4}-\d\d-\d\d$/.test(b.date));
    check(!b.time || (string(b.time,5) && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(b.time)));
    check(!b.tz || A.clock(b.tz));
    check(b.offset == null || Number.isFinite(b.offset) && Math.abs(b.offset) <= 14);
    check(b.city == null || string(b.city));
    return select(b,'date time tz offset city utc');
  }
  function goal(g) {
    check(obj(g) && has(P.GOALS,g.want) && (g.label == null || string(g.label,4096)));
    check(!g.flavor || (string(g.flavor,128) && /^[a-z][a-z0-9-]+$/.test(g.flavor) &&
      (P.FLAVORS[g.want]?.some(row=>row[0]===g.flavor) || Object.keys(P.ACTS_PLANETS(g.flavor)).length>0)));
    check(!g.per || ['week','month','day','any'].includes(g.per));
    check(g.times == null || Number.isInteger(g.times) && g.times >= 0 && g.times <= 366);
    check(!g.precision || ['moment','hours','day'].includes(g.precision));
    const out = select(g,'want label flavor times per precision');
    if (A.enabled(g)) out.useTiming = A.key(g);
    return out;
  }
  function entry(d) {
    check(obj(d) && has(P.GOALS,d.want) && validTime(d.at) && ['caught','other','skip'].includes(d.how));
    const out = select(d,'want label at how wave planet word via anyway forWaveAt actualAt timingAct recordedZone journalOnly linkedTiming');
    for (const key of ['label','word','wave','timingAct','linkedTiming']) check(out[key] == null || string(out[key],4096));
    check(!out.planet || has(P.WORD,out.planet));
    check(!out.timingAct || Object.keys(P.ACTS_PLANETS(out.timingAct)).length>0);
    check(!out.recordedZone || A.clock(out.recordedZone));
    check(!out.actualAt || validTime(out.actualAt));
    check(!out.forWaveAt || validTime(out.forWaveAt));
    if (d.reflection) {
      const f = d.reflection;
      check(obj(f) && (!f.answer || A.hasAnswer(f.answer)) && (!f.recall || ['hour','chart','sky'].includes(f.recall)));
      check(f.note == null || string(f.note,300));
      check(f.sky == null || string(f.sky,200));
      check(f.updatedAt == null || Number.isFinite(f.updatedAt));
      check(!f.answer || Number.isFinite(f.answeredAt));
      out.reflection = select(f,'answer answeredAt note recall sky updatedAt');
      if (f.contact) {
        check(has(P.WORD,f.contact.planet) && ['rise','set','ic','mc'].includes(f.contact.angle));
        out.reflection.contact = select(f.contact,'planet angle');
      }
      check(f.recall !== 'chart' || !!f.contact);
      check(f.recall !== 'sky' || !!f.sky);
    }
    return out;
  }
  const key = d => JSON.stringify([d.want,d.wave || null,d.wave ? null : Date.parse(d.at)]);
  function project(s) {
    check(obj(s) && Array.isArray(s.goals) && Array.isArray(s.done));
    const goals = s.goals.map(goal), done = s.done.map(entry);
    check(new Set(goals.map(g=>g.want)).size === goals.length);
    check(new Set(done.map(key)).size === done.length);
    return {v:1,birth:birth(s.birth),chartPaused:!!s.chartPaused,goals,done};
  }
  const empty = () => project({goals:[],done:[]});
  function receive(s) { check(s?.v === 1); return project(s); }

  // A three-way merge compares the last acknowledged version with each
  // device. Absence only means deletion if that item existed in the base.
  // Concurrent edits to one item stay pending until a person chooses.
  function merge(base,left,right,choices={}) {
    const conflicts = [];
    const resolve = (kind,ref,a,b,c,same) => {
      if (equal(b,c)) return b;
      if (equal(a,b)) return c;
      if (equal(a,c)) return b;
      if (same && same(b,c)) return c;
      const token = kind + '/' + ref;
      if (choices[token] === 'remote') return c;
      if (choices[token] !== 'local') conflicts.push({token,kind,local:b,remote:c});
      return b;
    };
    function combine(kind,identify) {
      const asMap = record => new Map(record[kind].map(x=>[identify(x),x]));
      const a = asMap(base), b = asMap(left), c = asMap(right);
      const result = [];
      for (const k of new Set([...c.keys(), ...b.keys()])) {
        const l = b.get(k), r = c.get(k);
        let item;
        if (kind === 'done' && l && r) {
          // Editing a note on one device and supplying a rating on another
          // are independent. Never infer a rating or concatenate notes.
          const sections = v => {
            if (!v) return {};
            const {reflection,...checkin} = v;
            const f = reflection || {};
            return {checkin, answer:f.answer || undefined,
              memo:f.note ? select(f,'note recall sky') : undefined, contact:f.contact};
          };
          const prior = sections(a.get(k)), first = sections(l), second = sections(r);
          // A legacy phone export can already be present in the browser.
          // Keep metadata added on import or by a later Almanac edit. Do
          // this only on first contact, so an intentional later removal
          // is never silently undone. A binding to a different activity
          // is a real difference and still needs an explicit choice.
          if (!a.has(k) && !!l.journalOnly===!!r.journalOnly && l.linkedTiming===r.linkedTiming) {
            const merged = {...first.checkin};
            const compatible = Object.entries(second.checkin).every(([field,value])=>{
              if (merged[field]!=null && value!=null && !equal(merged[field],value)) return false;
              if (value!=null) merged[field]=value;
              return true;
            });
            if (compatible) first.checkin = second.checkin = merged;
          }
          const clashes = ['checkin','answer','memo','contact'].some(field =>
            !equal(first[field],second[field]) && !equal(first[field],prior[field]) && !equal(second[field],prior[field]));
          if (!clashes) {
            const take = field => equal(first[field],prior[field]) ? second[field] : first[field];
            item = {...take('checkin')};
            const answer = take('answer'), memo = take('memo'), contact = take('contact');
            if (answer || memo) {
              const date = x => x.reflection?.updatedAt || 0;
              const f = {updatedAt:Math.max(date(l),date(r))};
              if (answer) {
                f.answer = answer;
                f.answeredAt = Math.max(...[l,r].filter(x=>x.reflection?.answer===answer).map(x=>x.reflection.answeredAt));
              }
              if (memo) Object.assign(f,memo);
              if (contact && memo?.recall==='chart') f.contact = contact;
              item.reflection = f;
            }
            item = entry(item);
          }
        }
        if (!item) item = resolve(kind,k,a.get(k),l,r);
        if (item) result.push(item);
      }
      return result;
    }
    const differentChart = (b,c) => !!b && !!c && b.utc === c.utc && !!b.time === !!c.time;
    const chosen = resolve('birth','chart',base.birth,left.birth,right.birth,differentChart);
    const data = {v:1,birth:chosen,chartPaused:resolve('paused','chart',base.chartPaused,left.chartPaused,right.chartPaused),
      goals:combine('goals',x=>x.want),done:combine('done',key)};
    data.done.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at) || key(a).localeCompare(key(b)));
    // A chart reminder belongs to the original birth instant. Preserve
    // the note, but never attach a reminder to a replacement chart.
    if (!chosen || left.birth?.utc !== right.birth?.utc) {
      const retained = new Map();
      for (const side of [left,right]) if (chosen && side.birth?.utc === chosen.utc)
        for (const d of side.done) if (d.reflection?.recall==='chart') retained.set(key(d),d.reflection);
      data.done = data.done.map(d => {
        if (d.reflection?.recall !== 'chart' || equal(retained.get(key(d)),d.reflection)) return d;
        const {recall,contact,...f} = d.reflection;
        return {...d,reflection:f};
      });
    }
    return {data:receive(data),conflicts};
  }
  function apply(s,data) {
    const safe = receive(data);
    const goals = safe.goals.map(g=>{
      const old = s.goals.find(x=>x.want===g.want);
      const local = old ? select(old,'show lead') : {show:'best'};
      if (old?.words) local.words = old.words;
      return {...local,...g};
    });
    return {...s,birth:safe.birth,chartPaused:safe.chartPaused,goals,done:safe.done};
  }
  return {project,receive,apply,merge,empty,equal,key};
}
