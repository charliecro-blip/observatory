// Browser-only. These helpers never modify a log, a score, or a calendar.
// A log describes an activity. Only a separate answer describes its timing.
function createAlmanac(P, Sky) {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const answers = {yes: 'Yes', maybe: 'Not sure', no: 'No'};
  const hasAnswer = a => typeof a === 'string' && own(answers, a);
  const stamp = d => d.forWaveAt || d.at;
  const start = w => +(new Date(w.offered || w.at || w.start));
  const name = d => String(d.label || P.GOALS[d.want]?.name || d.want).trim().normalize('NFC');
  const key = g => JSON.stringify([g.want, P.actFor(g.want, g.flavor), name(g)]);
  const enabled = g => !!g && !g.oneOff && g.useTiming === key(g);
  const matches = (g,d) => !!g && !!d && !d.journalOnly && !g.oneOff && d.want === g.want &&
    (d.linkedTiming ? d.linkedTiming === key(g) :
      name(d) === name(g) && (!d.timingAct || d.timingAct === P.actFor(g.want, g.flavor)));
  const clocks = new Map();
  function clock(zone) {
    if (!zone || typeof zone !== 'string' || zone.length > 80) return null;
    if (!clocks.has(zone)) {
      try {
        const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit',
          day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
        if (clocks.size >= 40) clocks.clear();
        clocks.set(zone, fmt);
      } catch (_) { return null; }
    }
    return clocks.get(zone);
  }
  function local(t, zone) {
    const at = +new Date(t), fmt = clock(zone);
    if (!fmt || !Number.isFinite(at)) return null;
    const p = {};
    for (const v of fmt.formatToParts(at)) p[v.type] = v.value;
    return {day: Date.UTC(+p.year,+p.month-1,+p.day) / 864e5, minute: +p.hour*60 + +p.minute, time: p.hour + ':' + p.minute};
  }
  function timeOn(d, zone, hhmm, now) {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hhmm) || !clock(zone)) return null;
    const date = new Date(stamp(d)), day = local(date,zone)?.day;
    if (!Number.isFinite(day)) return null;
    const [h,m] = hhmm.split(':').map(Number);
    const t = +Sky.localAt(date, zone, h + m/60), got = local(t,zone);
    if (!got || got.time !== hhmm || day !== got.day || t > now) return null;
    return new Date(t).toISOString();
  }
  function entry(d, zone, now) {
    if (!d || d.how === 'skip' || !['caught','other'].includes(d.how)) return null;
    const f = d.reflection || {};
    if (clock(d.recordedZone)) zone = d.recordedZone;
    // The time of a manual check-in (including Compass) or the time a
    // missed wave was offered is never evidence of when the person began.
    const at = d.actualAt || (d.how === 'caught' && d.wave && !d.forWaveAt ? d.at : null);
    const actual = at && +new Date(at) <= now ? local(at,zone) : null;
    return {d, f, zone, at: actual ? at : null, ...actual, answer: actual && hasAnswer(f.answer) ? f.answer : ''};
  }
  function recent(done,g,zone,now) {
    if (!g || g.oneOff) return [];
    const today = local(now,zone).day;
    return done.filter(d => matches(g,d)).map(d => entry(d,zone,now))
      .filter(x => x?.at && x.day >= today-89 && x.day <= today);
  }
  const near = (a,b) => Math.min(Math.abs(a-b),1440-Math.abs(a-b)) <= 60;
  function evidence(rows,minute) {
    const days = new Map(), nearby = [];
    for (const x of rows) {
      if (!near(x.minute,minute)) continue;
      nearby.push(x);
      if (!['yes','no'].includes(x.answer)) continue;
      const last = days.get(x.day);
      if (!last || x.f.answeredAt > last.f.answeredAt ||
          (x.f.answeredAt === last.f.answeredAt && x.minute >= last.minute)) days.set(x.day,x);
    }
    const votes = [...days.values()].sort((a,b) => b.day-a.day);
    const yes = votes.filter(x => x.answer === 'yes').length, no = votes.length - yes;
    const repeats = n => n >= 2 && 3*n >= 2*votes.length;
    return {minute, nearby, votes, yes, no, prefer: repeats(yes), avoid: repeats(no)};
  }
  function reminder(rows,minute,w) {
    const sky = new Set([w.reason, ...(w.why || [])].filter(Boolean));
    return rows.filter(({minute:m,f}) => f.note && (
      (f.recall === 'hour' && near(m,minute)) ||
      (f.recall === 'sky' && f.sky && sky.has(f.sky)) ||
      (f.recall === 'chart' && f.contact && w.chartHits?.some(hit =>
        hit.planet === f.contact.planet && hit.angle === f.contact.angle))
    )).sort((a,b) => b.f.updatedAt-a.f.updatedAt)[0] || null;
  }
  // The planner has already applied its waking hours, activity and
  // calendar rules. Only two comparable starts on one day can trade places.
  function compare(base,options,rows,zone,now,held) {
    const eligible = w => w && start(w) >= Math.floor(now / 60000)*60000 && !w.clash && !w.tooLate &&
      !w.oneOff && !w.planId && !w.warn?.length && !w.conditions?.some(c => ['mixed','caution'].includes(c.effect)) &&
      ['strong','supportive'].includes(w.tier) && Number.isFinite(w.score) && !held(w);
    if (!eligible(base) || rows.length < 2) return null;
    const when = local(start(base),zone), initial = evidence(rows,when.minute);
    if (initial.prefer) return null;
    let positive = null, other = null;
    for (const w of options) {
      if (w === base || start(w) === start(base) || w.tier !== base.tier || !eligible(w) ||
          Math.abs(w.score-base.score) > 1.00000001 || w.goal?.want !== base.goal?.want ||
          (w.goal?.mine && base.goal?.mine && key(w.goal.mine) !== key(base.goal.mine))) continue;
      const point = local(start(w),zone);
      if (point.day !== when.day) continue;
      const info = evidence(rows,point.minute);
      const choice = {base, pick:w, info, initial};
      if (info.prefer && (!positive || w.score > positive.pick.score)) positive = choice;
      if (initial.avoid && !info.no && !near(initial.minute,point.minute) && (!other || w.score > other.pick.score)) other = choice;
    }
    return positive || other;
  }
  return {hasAnswer, answers, stamp, name, start, key, enabled, matches, clock, local, timeOn, entry,
    recent, near, evidence, reminder, compare};
}
