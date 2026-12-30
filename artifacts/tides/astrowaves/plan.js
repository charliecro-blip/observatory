// Starswell plan: the person names one or two things they want to make room for, and how often
// (per day, week or month). We score every waking hour over the next eight days for each one and
// pick the windows to remind them about. No weather lines, no poems: a time, and one reason if asked.
var StarswellPlan = (function () {
  var DAY = 864e5, HORIZON = 8, HIGHLIGHT_MIN = 3;
  var CHART_BOOST = 1.5, CHART_JOIN_MIN = 20;
  // name: shown in lists. short: in notifications. dfor: "a good day for ___".
  // What someone means by an intention. "Working out" can be fire, endurance or loosening up, and each one
  // asks for different planets. Every option points at an activity already in the shared table (rules.json,
  // which matches Compass's activityCorrespondences), so no new correspondences are invented here.
  // The first option is the default, and matches the intention's own act.
  var FLAVORS = {
    move: [['fire', 'Hard and fiery', 'train-hard'], ['steady', 'Long and steady', 'endurance'], ['easy', 'Loose and easy', 'gentle-movement']],
    meditate: [['soft', 'Soft and open', 'meditate'], ['still', 'Still and solitary', 'retreat'], ['feel', 'Feeling it through', 'journal'], ['release', 'Letting something go', 'release']],
    partner: [['tender', 'Close and tender', 'romantic-time'], ['heat', 'Heat', 'intimacy']],
    focus: [['heads-down', 'Heads-down work', 'deep-work'], ['learning', 'Learning', 'deep-study'], ['big-picture', 'Big-picture thinking', 'strategize']],
    rest: [['soften', 'Sleep and soften', 'deep-rest'], ['alone', 'Alone and quiet', 'retreat']],
    create: [['play', 'Free and playful', 'creative-practice'], ['finish', 'Finishing something', 'finish-polish']],
    connect: [['home', 'Close to home', 'call-family'], ['new', 'Meeting people', 'network'], ['host', 'Having people over', 'host']]
  };
  function actFor(want, flavorOrAct) {
    var G = GOALS[want]; if (!G) return null;
    if (flavorOrAct && ACTS[flavorOrAct]) return flavorOrAct;
    var f = (FLAVORS[want] || []).filter(function (x) { return x[0] === flavorOrAct; })[0];
    return f && ACTS[f[2]] ? f[2] : G.act;
  }
  // step: the smallest first move toward each activity (BJ Fogg: make the behavior easy at the moment of the prompt).
  var GOALS = {
    meditate:  { act: 'meditate',          name: 'Meditation / quiet time', short: 'Meditation', dfor: 'meditation', lead: 10, dur: 20, step: 'sit down and take five slow breaths' },
    move:      { act: 'train-hard',        name: 'Move / exercise',  short: 'Movement',   dfor: 'moving', lead: 45, dur: 60, step: 'put on your gym clothes' },
    walk:      { act: 'gentle-movement',   name: 'Walking or yoga',  short: 'Walking or yoga', dfor: 'walking or yoga', lead: 20, dur: 40, step: 'put your shoes on and step outside' },
    run:       { act: 'endurance',         name: 'Long run or ride', short: 'Long session', dfor: 'going long', lead: 45, dur: 90, step: 'lace up and head to the end of the block' },
    focus:     { act: 'deep-work',         name: 'Deep work',        short: 'Deep work',  dfor: 'deep work', lead: 15, dur: 120, step: 'close every tab but the one you need' },
    write:     { act: 'first-draft',       name: 'Writing',          short: 'Writing',    dfor: 'writing', lead: 15, dur: 90, step: 'write one sentence' },
    create:    { act: 'creative-practice', name: 'Making art',       short: 'Making art', dfor: 'making art', lead: 20, dur: 120, step: 'set out your materials' },
    admin:     { act: 'admin-errands',     name: 'Admin and errands', short: 'Admin',     dfor: 'admin and errands', lead: 10, dur: 60, step: 'open the oldest thing waiting on you' },
    connect:   { act: 'call-family',       name: 'Calling someone',  short: 'Calling someone', dfor: 'calling someone', lead: 10, dur: 30, step: 'send one message' },
    partner:   { act: 'romantic-time',     name: 'Romance',          short: 'Romance',    dfor: 'romance', lead: 60, dur: 120, step: 'put your phone in another room' },
    rest:      { act: 'deep-rest',         name: 'Downtime',         short: 'Downtime',   dfor: 'downtime', lead: 10, dur: 60, step: 'lie down for ten minutes' },
    journal:   { act: 'journal',           name: 'Journaling',       short: 'Journaling', dfor: 'journaling', lead: 10, dur: 20, step: 'write today\'s date and one line' },
    cook:      { act: 'cook',              name: 'Cooking',          short: 'Cooking',    dfor: 'cooking', lead: 30, dur: 60, step: 'pick the recipe' },
    friends:   { act: 'see-friends',       name: 'Time with friends', short: 'Friends',   dfor: 'time with friends', lead: 30, dur: 90, step: 'text one friend and pick a day' }
  };
  function ymd(d, tz) { return d.toLocaleDateString('en-US', { timeZone: tz }); }
  // Waking hours may cross midnight (sleep 25.5 = 1:30 am). Compass's waking.ts rule: take a night owl at their word.
  function awake(lh, wake, sleep) { return sleep > 24 ? (lh >= wake || lh < sleep - 24) : (lh >= wake && lh < sleep); }
  // Compass's approach.ts rule: the last two hours before sleep are wind-down, whatever the planet says.
  // Nothing high-arousal or newly begun lands there.
  var WIND = { move: 1, run: 1, focus: 1, admin: 1 };
  var PUSH = { move: 1, run: 1 };
  function windDown(lh, sleep) { var left = (((sleep - lh) % 24) + 24) % 24; return left > 0 && left <= 2; }
  // The end is exclusive. Sleeping at 23:00 permits a session ending
  // at 23:00. Check inside long sessions too, including clock changes.
  function fitsSession(want, start, end, tz, wake, sleep) {
    var stop = sleep - (WIND[want] ? 2 : 0);
    if (stop <= wake || end <= start) return false;
    for (var at = start; at < end; at += 15 * 60000) {
      if (!awake(localHour(new Date(at), tz), wake, stop)) return false;
    }
    return awake(localHour(new Date(end - 1), tz), wake, stop);
  }
  function localHour(d, tz) { var m = ((d.getUTCHours() * 60 + d.getUTCMinutes() + Sky.offsetMin(d, tz)) % 1440 + 1440) % 1440; return m / 60; }

  // Waking hours with their evidence, for HORIZON days. Scans overlap; keep each hour once.
  function moments(o, cache) {
    var now = o.now, tz = o.tz, wake = o.wake == null ? 6.5 : o.wake, sleep = o.sleep == null ? 22.5 : o.sleep;
    var tl = null, bucket = Math.floor(+now / (6 * 3600e3));
    if (cache) { try { var c = JSON.parse(cache.read() || 'null'); if (c && c.bucket === bucket && c.lat === o.lat && c.lon === o.lon) tl = c.tl; } catch (e) {} }
    var revive = function (x) { if (Array.isArray(x)) return x.map(revive); if (x && typeof x === 'object') { var r = {}; Object.keys(x).forEach(function (k) { var v = x[k]; r[k] = (k === 't' || k === 'start' || k === 'end') && typeof v === 'string' ? new Date(v) : revive(v); }); return r; } return x; };
    if (tl) tl = revive(tl); else {
      tl = Sky.lunarTimeline(new Date(+now - 2.7 * DAY), new Date(+now + (HORIZON + 0.5) * DAY), 60);  // hour-level planning: a 60-minute step is plenty
      if (cache) { try { cache.write(JSON.stringify({ bucket: bucket, lat: o.lat, lon: o.lon, tl: tl })); } catch (e) {} }
    }
    var seen = {}, out = [], end = +now + HORIZON * DAY, scansKept = [];
    for (var k = 0; k < HORIZON; k += 2) {
      // Each scan ends on the following civil date. Resume at local
      // midnight so starting late today cannot skip later mornings.
      var at = k ? Sky.localAt(now, tz, 24 * k) : now, sky = Sky.scan(o.lat, o.lon, tz, at); scansKept.push(sky);
      var ctx = { clock: String, dayClock: String, zangles: sky.angles.map(function (a) { return { planet: a.planet, kind: a.kind, at: a.start, sky: a.start, approx: true }; }), standing: Sky.skyAspects(at), timeline: tl, mercRx: Sky.mercuryRx(at) };
      sky.hours.forEach(function (h) {
        if (seen[+h.start] || +h.end <= +now || +h.start > end) return;
        var mid = new Date((+h.start + +h.end) / 2), lh = localHour(mid, tz);
        if (!awake(lh, wake, sleep)) return;
        seen[+h.start] = 1;
        out.push({ h: h, ev: Engine.evidence(h, mid, ctx), out: null });
      });
    }
    out.sort(function (a, b) { return a.h.start - b.h.start; });
    out.tl = tl; out.scans = scansKept;
    return out;
  }

  // How many reminders fit in the next 8 days for "N per day / week / month".
  function quota(g) { var n = Math.max(1, g.times || 1); return g.per === 'day' ? n * HORIZON : g.per === 'month' ? Math.max(1, Math.round(n * HORIZON / 30)) : Math.max(1, Math.round(n * HORIZON / 7)); }

  // One word per planet, for people who want almost no language. The astrology is one tap away.
  var WORD = { Sun: 'Brighten', Moon: 'Feel', Mercury: 'Think', Venus: 'Enjoy', Mars: 'Push', Jupiter: 'Expand', Saturn: 'Focus', Uranus: 'Spark', Neptune: 'Dream', Pluto: 'Deepen' };
  var ANGLE = { rise: { w: 3, say: 'rising' }, mc: { w: 3, say: 'on the Midheaven' }, set: { w: 2.2, say: 'setting' }, ic: { w: 2, say: 'on the IC' } };
  // The planet gives the quality, the angle gives it a direction. Rising: the body, beginning.
  // MC: work in the world, being seen. Setting: meeting someone. IC: home, roots, rest.
  // A draft for Charlie to correct: multipliers on the crossing's weight, per intention.
  var ANGLE_MEANS = { rise: 'the body, beginning', mc: 'work in the world, being seen', set: 'meeting someone', ic: 'home, roots, rest' };
  var FIT = {
    meditate: { rise: 1.0, mc: 0.8, set: 0.9, ic: 1.3 }, move: { rise: 1.25, mc: 1.0, set: 0.8, ic: 0.7 },
    walk: { rise: 1.15, mc: 0.9, set: 1.0, ic: 0.9 }, run: { rise: 1.2, mc: 1.1, set: 0.8, ic: 0.7 },
    focus: { rise: 1.0, mc: 1.3, set: 0.8, ic: 0.8 }, write: { rise: 1.15, mc: 1.15, set: 0.8, ic: 1.0 },
    create: { rise: 1.2, mc: 1.1, set: 0.9, ic: 1.0 }, admin: { rise: 0.9, mc: 1.25, set: 0.9, ic: 0.9 },
    connect: { rise: 0.9, mc: 1.0, set: 1.3, ic: 1.0 }, partner: { rise: 0.9, mc: 0.7, set: 1.35, ic: 1.1 },
    rest: { rise: 0.8, mc: 0.7, set: 1.0, ic: 1.35 }, journal: { rise: 1.0, mc: 0.8, set: 0.9, ic: 1.2 },
    cook: { rise: 0.9, mc: 0.8, set: 1.1, ic: 1.3 }, friends: { rise: 0.9, mc: 1.0, set: 1.3, ic: 1.0 }
  };
  function flavorOf(want, act) { var f = (FLAVORS[want] || []).filter(function (x) { return x[2] === act; })[0]; return f ? { key: f[0], feel: f[1] } : null; }
  // What leads an activity, strongest first: for saying back "for you, quiet time is soft and open, so Neptune and the Moon lead".
  function leadsOf(act) { var P = (ACTS[act] || {}).planets || {}; return Object.keys(P).sort(function (a, b) { return P[b] - P[a]; }).slice(0, 2); }
  function wantOf(act) { var k = Object.keys(GOALS).filter(function (x) { return GOALS[x].act === act; })[0]; return k; }
  var SOFT = { trine: 1, sextile: 1 }, HARD = { square: 1, opposition: 1 };
  var ACTS = {}; RULES.acts.forEach(function (x) { ACTS[x.key] = x; });

  // Crossings first: a planet the activity needs, crossing an angle, is the sharpest marker of a
  // short stretch of time. Lunar aspects, the planetary hour and the rising sign then rank them.
  function crossings(o, act, scans, tl, want) {
    want = want || wantOf(act);
    var A = ACTS[act], P = A.planets || {}, out = [], seen = {}, wake = o.wake == null ? 6.5 : o.wake, sleep = o.sleep == null ? 22.5 : o.sleep;
    scans.forEach(function (sky) {
      sky.angles.forEach(function (an) {
        if (!P[an.planet] || !ANGLE[an.kind]) return;
        var t = Sky.zodiacal(an.planet, an.kind, an.start, o.lat, o.lon) || an.start, id = an.planet + an.kind + Math.round(+t / 6e5);
        if (seen[id] || +t < +o.now + 10 * 60000 || +t > +o.now + HORIZON * DAY) return; seen[id] = 1;
        var lh = localHour(t, o.tz); if (!awake(lh, wake, sleep - 0.25)) return;
        if (WIND[want] && windDown(lh, sleep)) return;
        var fit = (FIT[want] || {})[an.kind] || 1;
        var why = [an.planet + ' ' + ANGLE[an.kind].say], score = P[an.planet] * ANGLE[an.kind].w * fit, warn = [];
        // Lunar aspects to the activity's planets within two hours.
        tl.perfections.forEach(function (p) {
          if (!P[p.planet] || Math.abs(p.t - t) > 2 * 3600e3) return;
          var fit = p.aspect === 'conjunction' ? 1 : SOFT[p.aspect] ? (A.aspects === 'effort' ? 0.6 : 1.5) : HARD[p.aspect] ? (A.aspects === 'effort' ? 1.4 : -1) : 0;
          if (!fit) return; score += fit * P[p.planet];
          (fit > 0 ? why : warn).push('Moon ' + ({ conjunction: 'conjunct', opposition: 'opposite' }[p.aspect] || p.aspect) + ' ' + p.planet);
        });
        var h = sky.hours.filter(function (x) { return t >= x.start && t < x.end; })[0];
        // The hour, the rising sign and the Moon's sign back a crossing in proportion to how much its planet leads
        // the activity, so a secondary planet (the Sun for a gym goal) can't outrank the primary one (Mars) on support alone.
        var lead = P[an.planet];
        if (h && (A.hourRulers || []).indexOf(h.planet) >= 0) { score += 1.2 * lead; why.push(h.planet + ' hour'); }
        var asc = Sky.SIGNS[Math.floor(Sky.chartAngles(t, o.lat, o.lon).asc / 30)];
        if (A.signs && A.signs[asc]) { score += 1.2 * lead; why.push(asc + ' rising'); }
        else if (RB.weather.signElement[asc] === A.element) { score += 0.5 * lead; why.push(asc + ' rising'); }
        var moon = Sky.signOf(Sky.positions(t).Moon);
        if (A.signs && A.signs[moon]) { score += 0.8 * lead; why.push('Moon in ' + moon); }
        var v = tl.voids.filter(function (x) { return t >= x.start && t < x.end; })[0];
        if (v) { if (A.voc === 'avoid') { score -= 3; warn.push('void Moon'); } else if (A.voc === 'favor') { score += 0.8; why.push('void Moon'); } }
        out.push({ start: new Date(+t - 5 * 60000), end: new Date(+t + 10 * 60000), at: t, score: score, word: WORD[an.planet], planet: an.planet, angle: an.kind, why: why, warn: warn, kind: 'crossing' });
      });
    });
    return out;
  }

  function plan(o) {
    var tz = o.tz, ms = moments(o, o.cache), goals = (o.goals || []).filter(function (g) { return GOALS[g.want]; }).slice(0, o.max || 2);
    var scans = [], tl = ms.tl;
    for (var k = 0; k < HORIZON; k += 2) scans.push(ms.scans[k / 2]);
    var busy = (o.busy || []).filter(function (b) { return !b.free; }).map(function (b) { return { s: +new Date(b.start), e: +new Date(b.end), title: b.title || 'Busy' }; }).filter(function (b) { return b.e > b.s; });
    return {
      goals: goals.map(function (g) {
        var G = GOALS[g.want], perDay = 3, used = {}, picked = [], act = actFor(g.want, g.act || g.flavor);
        var wk = o.wake == null ? 6.5 : o.wake, sl = o.sleep == null ? 22.5 : o.sleep;
        // What the calendar already holds, for this intention's usual length from the wave's peak. A calendar
        // that wasn't read (no busy list) is not a conflict: nothing clashes.
        var clashOf = function (w) {
          if (w.kind === 'day' || !busy.length) return null;
          var a = +new Date(w.at || w.start), b = a + (G.dur || 30) * 60000;
          return busy.filter(function (e) { return e.s < b && e.e > a; })[0] || null;
        };
        var all = crossings(o, act, scans, tl, g.want), LP = (ACTS[act] || {}).planets || {};
        var extra = o.search ? all.filter(function (c) { return c.score > 0 && c.score < HIGHLIGHT_MIN; }) : null;
        var cands = all.filter(function (c) { return c.score >= HIGHLIGHT_MIN; });
        // The rest of the lead planets' crossings: too weak to suggest, but the day chart shows them faintly so a
        // Mars crossing doesn't look forgotten when the angle simply suits the activity less.
        var minor = all.filter(function (c) { return c.score < HIGHLIGHT_MIN && (LP[c.planet] || 0) >= 0.8; });
        // Your chart: a natal crossing within twenty minutes of a sky wave makes that wave yours (it climbs and says why);
        // one on its own is a wave of its own.
        if (o.natal) natalCrossings(o, g.want, o.natal, act).forEach(function (nc) {
          var near = cands.filter(function (c) { return Math.abs(+(c.at || c.start) - +nc.at) <= CHART_JOIN_MIN * 60000; }).sort(function (x, y) { return y.score - x.score; })[0];
          if (near) cands[cands.indexOf(near)] = Object.assign({}, near, {
            score: near.score + CHART_BOOST, natal: true, why: near.why.concat(nc.why[0]),
            chartHits: (near.chartHits || []).concat(chartHit(nc, 'near'))
          });
          // A chart contact can still explain an upcoming wave after
          // its own start is too close to offer (or just passed).
          else if (+nc.at < +o.now + 10 * 60000) return;
          else if (nc.score >= HIGHLIGHT_MIN) cands.push(nc);
          else if (extra && nc.score > 0) extra.push(nc);
        });
        // The Moon meeting one of the activity's own planets is a wave in its own right: a plain, strong few hours
        // of that flavor. Peak at the exact meeting, an hour either side, inside waking hours and outside wind-down.
        (function () {
          var AP = (ACTS[act] || {}).planets || {}, wk = o.wake == null ? 6.5 : o.wake, sl = o.sleep == null ? 22.5 : o.sleep;
          tl.perfections.forEach(function (pf) {
            if (pf.aspect !== 'conjunction' || (AP[pf.planet] || 0) < 0.8) return;
            // The dark of the Moon is no time to push the body, so the New Moon is not a training wave.
            if (pf.planet === 'Sun' && PUSH[g.want]) return;
            var t = new Date(pf.t), lh = localHour(t, tz);
            if (+t < +o.now || !awake(lh, wk, sl) || (WIND[g.want] && windDown(lh, sl))) return;
            cands.push({ start: new Date(+t - 60 * 60000), end: new Date(+t + 60 * 60000), at: t, score: 3.5 + 2 * AP[pf.planet], word: WORD[pf.planet], planet: pf.planet,
              why: ['Moon meets ' + (pf.planet === 'Sun' ? 'the Sun' : pf.planet)], warn: [], kind: 'crossing' });
          });
        })();
        // Fall back to the best planetary hours when crossings are too few.
        function hourWave(w) {
          var hs = w.hours || [], bi = 0; hs.forEach(function (x, i) { if (x.score > hs[bi].score) bi = i; });
          var hr = ms.filter(function (m) { return hs[bi] && +m.h.start === +hs[bi].start; })[0];
          var why = w.why.map(function (r) { return r.replace(/^(an?|the) /, '').replace(/, which.*$/, ''); }).filter(function (r) { return !/window$|^(waxing|waning) Moon$/.test(r); });
          var hourR = why.map(function (r) { return (r.match(/^(\w+) hour$/) || [])[1]; }).filter(Boolean)[0];
          // The wave wears a planet the activity actually uses. The hour's own ruler only counts when it is one of
          // them (the engine names it "Mars hour" then); otherwise a gym wave in a Mercury hour would show Mercury.
          var AP = (ACTS[act] || {}).planets || {}, own = function (p) { return p && AP[p] ? p : null; };
          var named = why.map(function (r) { return own((r.match(/^(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)\b(?! hour)/) || [])[1]); }).filter(Boolean)[0];
          var top = Object.keys(AP).sort(function (a, b) { return AP[b] - AP[a]; })[0];
          var pl = hourR || named || own(hr && hr.h.planet) || top;
          // One name per event: "on the Midheaven" everywhere (Charlie, 2026-12-06), not also "on the MC".
          why = why.map(function (r) { return r.replace(/ on the MC$/, ' on the Midheaven').replace(/ on the Descendant$/, ' setting').replace(/ on the Ascendant$/, ' rising').replace(/^Moon conjunction /, 'Moon conjunct '); });
          // The window behind an hour wave can run several hours, so its reasons can name a crossing from another
          // part of it ("Sun setting" on a 6:40 pm wave, an hour after sunset). Keep a planet's angle only when
          // that crossing falls in or beside the hour the wave shows.
          var hS = +(hs[bi] ? hs[bi].start : w.start) - 20 * 60000, hE = +(hs[bi] ? hs[bi].end : w.end) + 20 * 60000;
          why = why.filter(function (r) {
            var m = r.match(/^(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto) (rising|setting|on the Midheaven|on the IC)$/);
            return !m || all.some(function (c) { var t = +new Date(c.at || c.start); return c.planet === m[1] && t >= hS && t <= hE; });
          });
          return { start: hs[bi] ? hs[bi].start : w.start, end: hs[bi] ? hs[bi].end : w.end, score: w.score - 1.5, word: pl ? WORD[pl] : '', planet: pl, why: why, warn: w.warn || [], kind: 'hour' };
        }
        var hrs = Engine.findTimes(ms, act, { limit: 999, min: HIGHLIGHT_MIN, eachHour: extra && function (x) {
          if (x.score <= 0) return;
          var h = x.m.h;
          // Keep the evidence for this hour alone. A merged run can name
          // a planet or an angle several hours away from the chosen start.
          var wave = hourWave({ start: h.start, end: h.end, hours: [h], score: x.score, why: x.why, warn: x.warn });
          if (PUSH[g.want] && wave.why.indexOf('Moon conjunct Sun') >= 0) return;
          wave.score = x.score;
          wave.sun = h.n === 1 ? 'sunrise' : h.n === 13 ? 'sunset' : null;
          extra.push(wave);
        } }).windows.map(hourWave).map(function (w) {
          // An hour is kept when its middle is waking time, so it can begin before the person is up. Start it
          // at wake instead, and drop it when less than 20 minutes of the hour is left.
          var lhS = localHour(new Date(w.start), tz);
          if (awake(lhS, wk, sl)) return w;
          var s = new Date(+w.start + ((((wk - lhS) % 24) + 24) % 24) * 3600e3);
          return +w.end - +s < 20 * 60000 ? null : Object.assign({}, w, { start: s });
        }).filter(Boolean);
        if (WIND[g.want]) hrs = hrs.filter(function (w) { return !windDown(localHour(new Date((+w.start + +w.end) / 2), tz), sl); });
        if (PUSH[g.want]) hrs = hrs.filter(function (w) { return w.why.indexOf('Moon conjunct Sun') < 0; });
        var prec = g.precision || 'moment', pool = prec === 'hours' ? hrs : cands.concat(hrs);
        // Every good wave, not a quota: up to three a day, at least three hours apart. The target count
        // becomes progress in the app; the top ones are flagged so the app can favor them.
        // Open time first (Compass's election report: calendar-confirmed open, then strength), so a wave the
        // calendar holds can't take the slot of an open one nearby. Held waves still show, labeled.
        var take = function (list) {
          list.slice().sort(function (a, b) { return (clashOf(a) ? 1 : 0) - (clashOf(b) ? 1 : 0) || b.score - a.score || a.start - b.start; }).forEach(function (w) {
            if (picked.length >= 40) return;
            var d = ymd(w.start, tz); if ((used[d] || 0) >= perDay) return;
            if (picked.some(function (p) { return Math.abs(p.start - w.start) < 3 * 3600e3; })) return;
            used[d] = (used[d] || 0) + 1; picked.push(w);
          });
        };
        if (prec === 'day') {
          // A good day: rank days by their best moment plus a little for the runner-up; keep the peak time.
          var byDay = {};
          cands.concat(hrs).forEach(function (w) { var d = ymd(w.start, tz); (byDay[d] = byDay[d] || []).push(w); });
          var days = Object.keys(byDay).map(function (d) {
            var ws = byDay[d].sort(function (a, b) { return b.score - a.score; }), top = ws[0];
            return Object.assign({}, top, { kind: 'day', score: top.score + (ws[1] ? 0.3 * ws[1].score : 0), peak: { start: top.start, end: top.end } });
          });
          perDay = 1; take(days);
        } else take(pool);
        // The strongest few, at most one a day, so "strong" spreads across the week.
        var topIds = [], topDays = {};
        // A planetary hour is present on almost every day (Compass census: 99%), so on its own it can only reinforce.
        // An hour wave is strong only when a lunar contact backs it.
        var establishes = function (w) { return w.kind !== 'hour' || w.why.some(function (r) { return /^Moon (trine|sextile|conjunct|square|opposite)/.test(r); }); };
        // A planet crosses each angle once a day at nearly the same clock time, so one crossing would otherwise be
        // "strong" every day of the week. Two a week per planet and angle; the rest stay as good waves.
        var sameAs = function (w) { return (w.natal ? 'natal ' : '') + w.planet + ' ' + (w.angle || w.kind) + (w.kind === 'hour' ? ' ' + (w.why[0] || '') : ''); }, perSame = {};
        // Strong only where the calendar is open: a strong time the calendar already holds is listed, not promised.
        picked.slice().sort(function (a, b) { return b.score - a.score; }).forEach(function (w) {
          var d = ymd(w.start, tz), k = sameAs(w);
          if (topIds.length < quota(g) && !topDays[d] && establishes(w) && !clashOf(w) && (perSame[k] || 0) < 2) { topDays[d] = 1; perSame[k] = (perSame[k] || 0) + 1; topIds.push(+w.start); }
        });
        picked.sort(function (a, b) { return a.start - b.start; });
        var out = picked.map(function (w) {
          var at = w.at || w.start, sign = w.planet ? Sky.signOf(Sky.positions(new Date(at))[w.planet]) : '';
          var top = topIds.indexOf(+w.start) >= 0, held = clashOf(w);
          var result = { clash: held ? held.title : null, start: w.start, end: w.end, at: at, kind: w.kind, word: w.word, planet: w.planet, angle: w.angle || null, natal: !!w.natal, sign: sign, top: top, score: Math.round(w.score * 10) / 10, tier: top ? 'strong' : 'supportive', strength: w.score >= 6 ? 'strong' : 'good', reason: (w.natal && w.why[0]) || (w.planet && w.why.filter(function (r) { return r.indexOf(w.planet) === 0; })[0]) || w.why[0] || '', why: w.why, warn: w.warn, peak: w.peak || null };
          if (w.chartHits) result.chartHits = w.chartHits;
          return result;
        });
        if (extra) return searchResults(o.search, cands.concat(extra), out, busy.sort(function (a, b) { return a.s - b.s; }));
        var best = out.slice().sort(function (a, b) { return b.score - a.score; })[0] || null;
        // A thin week is an invitation to come at it another way: neighboring activities whose planets are strong.
        var alts = [];
        if (out.filter(function (w) { return +w.end > +o.now; }).length < quota(g)) {
          (NEIGHBORS[g.want] || []).forEach(function (k) {
            var A = GOALS[k], c = crossings(o, A.act, scans, tl).filter(function (x) { return x.score >= 4; }).sort(function (a, b) { return b.score - a.score; })[0];
            if (c) alts.push({ want: k, name: A.name, short: A.short, dfor: A.dfor, start: c.start, end: c.end, word: c.word, planet: c.planet, reason: c.why[0] || '' });
          });
          alts.sort(function (a, b) { return a.start - b.start; });
        }
        return { want: g.want, name: G.name, short: G.short, dfor: G.dfor, lead: G.lead, dur: G.dur, step: G.step, times: g.times, per: g.per, precision: prec, best: best, windows: out, minor: minor.map(function (c) { return { at: c.at, planet: c.planet, angle: c.angle, say: c.why[0] }; }), alts: alts.slice(0, 2), act: act, flavor: flavorOf(g.want, act), spans: spans(tides(o, g.want, HORIZON, o.natal, act), null, null, g.want, act) };
      })
    };
  }

  // The one-off finder keeps the ordinary plan as its set of highlights.
  // Only an explicit search asks for the other crossings and individual
  // hours. Never feed those back into the week, streaks or reminders.
  function findWaves(o) {
    var g = GOALS[o.want], minutes = o.minutes == null && g ? g.dur : o.minutes;
    var from = Math.max(+o.from, +o.now + 5 * 60000), to = +o.to;
    var out = { waves: [], skipped: { busy: 0, asleep: 0 }, background: [] };
    if (!Object.prototype.hasOwnProperty.call(GOALS, o.want) || !Number.isInteger(minutes) ||
        minutes < 1 || minutes > 1440 || !isFinite(from) || !isFinite(to) || to - from < minutes * 60000) {
      out.note = 'too-short'; return out;
    }
    // A whole day chosen from the monthly list can lie beyond this week's
    // scan. Anchor that search at its own date in the person's time zone.
    var anchor = to <= +o.now + 7 * DAY ? o.now : Sky.localAt(new Date(from), o.tz, 0);
    var search = { from: Math.ceil(from / 60000) * 60000, to: to, want: o.want, minutes: minutes, hours: o.hours,
      tz: o.tz, wake: o.wake == null ? 6.5 : o.wake, sleep: o.sleep == null ? 22.5 : o.sleep, out: out };
    return plan(Object.assign({}, o, { now: anchor, search: search,
      goals: [{ want: o.want, act: o.act, times: 1, per: 'day' }] })).goals[0];
  }
  function searchResults(q, waves, highlights, busy) {
    var out = q.out, span = q.minutes * 60000, seen = {};
    function minute(t) { return Math.floor(+t / 60000) * 60000; }
    function background(s) { return /^(Moon in |void Moon|heavy|hazy|generous|waxing |waning )/.test(s); }
    waves.forEach(function (w) {
      var hour = w.kind === 'hour', peak = minute(w.at || w.start);
      var from = q.from, until = q.to;
      if (q.hours) {
        var date = new Date(peak);
        var offset = q.hours[1] > 24 && localHour(date, q.tz) < q.hours[1] - 24 ? -24 : 0;
        from = Math.max(from, +Sky.localAt(date, q.tz, offset + q.hours[0]));
        until = Math.min(until, +Sky.localAt(date, q.tz, offset + q.hours[1]));
      }
      var start = hour ? Math.max(peak, from) : peak;
      if (start < from || start + span > until || (hour && start >= +w.end)) return;
      // A Moon sign can support a whole day. Repeating it at each
      // planetary hour would manufacture a dozen separate peaks.
      var signal = w.why.find(function (s) { return !background(s); });
      if (!signal) {
        w.why.forEach(function (s) { if (out.background.indexOf(s) < 0) out.background.push(s); });
        return;
      }
      if (!fitsSession(q.want, start, start + span, q.tz, q.wake, q.sleep)) {
        if (!hour || awake(localHour(new Date(start), q.tz), q.wake, q.sleep)) { out.skipped.asleep++; return; }
        start = +Sky.localAt(new Date(start), q.tz, q.wake);
        if (start < from || start >= +w.end || start + span > until ||
            !fitsSession(q.want, start, start + span, q.tz, q.wake, q.sleep)) { out.skipped.asleep++; return; }
      }
      // A crossing is an instant. An hour already in progress can still
      // fit after a meeting, as long as we can begin within that hour.
      for (var i = 0; i < busy.length; i++) {
        var b = busy[i];
        if (b.s >= start + span) break;
        if (b.e <= start) continue;
        out.skipped.busy++;
        if (!hour) return;
        start = Math.ceil(b.e / 60000) * 60000;
        if (start >= +w.end || start + span > until || !fitsSession(q.want, start, start + span, q.tz, q.wake, q.sleep)) return;
      }
      var hi = highlights.find(function (p) {
        return p.kind === w.kind && (hour ? +p.end === +w.end : minute(p.at) === peak && p.planet === w.planet);
      });
      var row = { start: new Date(start), end: new Date(start + span), peak: new Date(peak), kind: w.kind,
        planet: w.planet, natal: !!w.natal, why: w.why, warn: w.warn || [], reason: signal,
        sun: start === peak ? w.sun : null, score: w.score, tier: hi ? hi.tier : 'small', highlight: !!hi };
      if (w.chartHits) row.chartHits = w.chartHits;
      // Two reasons for the same displayed minute make one choice.
      var prev = seen[start];
      if (!prev) { seen[start] = row; out.waves.push(row); }
      else {
        var best = row.highlight !== prev.highlight ? row.highlight : row.score > prev.score;
        var keep = best ? row : prev, other = best ? prev : row;
        ['why', 'warn'].forEach(function (k) {
          keep[k] = keep[k].concat(other[k].filter(function (s) { return keep[k].indexOf(s) < 0; }));
        });
        // The other start supplied evidence, but did not set this minute's score.
        if (other.chartHits) {
          keep.natal = true;
          keep.chartHits = (keep.chartHits || []).concat(other.chartHits.map(function (h) { return chartHit(h, 'also'); }));
        }
        if (best) Object.assign(prev, row);
      }
    });
    out.waves.sort(function (a, b) { return a.start - b.start; });
    if (!out.waves.length) out.note = out.skipped.busy ? 'busy' : out.skipped.asleep ? 'asleep' : 'quiet';
    return out;
  }

  // ---- Longer waves: whole days and runs of days ----------------------------------------------
  // Cheap day-level conditions that hold for a day or several: the Moon's sign (about 2.5 days),
  // the day's ruler, aspects between the planets the intention needs (these last days), the Moon's
  // aspects that day, and how much of the waking day the Moon is void.
  // Day-level condition of the activity's own planets, ported from Compass's rareWindows.scoreDay: essential
  // dignity first (the biggest driver of a rare day), then retrograde, then how tightly benefics and malefics
  // aspect them, then the Moon's phase where the activity has a preference. Compass's weights, times RARE_K
  // so they sit on this file's day scale.
  var RARE_K = 0.35, CLASSIC = { Sun: 1, Moon: 1, Mercury: 1, Venus: 1, Mars: 1, Jupiter: 1, Saturn: 1 };
  var DIGN = {
    Sun: { dom: ['Leo'], ex: 'Aries', det: ['Aquarius'], fall: 'Libra' }, Moon: { dom: ['Cancer'], ex: 'Taurus', det: ['Capricorn'], fall: 'Scorpio' },
    Mercury: { dom: ['Gemini', 'Virgo'], ex: 'Virgo', det: ['Sagittarius', 'Pisces'], fall: 'Pisces' }, Venus: { dom: ['Taurus', 'Libra'], ex: 'Pisces', det: ['Scorpio', 'Aries'], fall: 'Virgo' },
    Mars: { dom: ['Aries', 'Scorpio'], ex: 'Capricorn', det: ['Libra', 'Taurus'], fall: 'Cancer' }, Jupiter: { dom: ['Sagittarius', 'Pisces'], ex: 'Cancer', det: ['Gemini', 'Virgo'], fall: 'Capricorn' },
    Saturn: { dom: ['Capricorn', 'Aquarius'], ex: 'Libra', det: ['Cancer', 'Leo'], fall: 'Aries' }
  };
  var BENEFIC = { Venus: 1, Jupiter: 1 }, MALEFIC = { Mars: 1, Saturn: 1 };
  var ASPS = [['conjunction', 0], ['sextile', 60], ['square', 90], ['trine', 120], ['opposition', 180]];
  function rare(A, pos, nxt, add) {
    var P = A.planets || {};
    Object.keys(P).forEach(function (pl) {
      if (!CLASSIC[pl] || pos[pl] == null) return; var w = P[pl] * RARE_K, sg = Sky.signOf(pos[pl]), D = DIGN[pl];
      if (D.dom.indexOf(sg) >= 0) add(pl + ' in ' + sg + ', its own sign', 5 * w);
      else if (D.ex === sg) add(pl + ' exalted in ' + sg, 4.5 * w);
      else if (D.det.indexOf(sg) >= 0) add(pl + ' in detriment in ' + sg, -3.5 * w);
      else if (D.fall === sg) add(pl + ' in fall in ' + sg, -3 * w);
      // Compass's activity modes (from activityCorrespondences.modeOf): the retrograde objection is about beginnings,
      // so it counts in force only for an inception, suits a revision, and leaves everyday doing alone.
      var mode = (typeof MODES !== 'undefined' && MODES[A.key]) || 'execution';
      if (pl !== 'Sun' && pl !== 'Moon' && ((((nxt[pl] - pos[pl]) % 360) + 540) % 360 - 180) < 0) {
        if (mode === 'inception') add(pl + ' retrograde', -2.5 * w); else if (mode === 'revision') add(pl + ' retrograde, which suits going back over things', 1.2 * w);
      }
      if (pl === 'Moon') return;
      Object.keys(pos).forEach(function (o2) {
        if (o2 === pl || o2 === 'Moon') return;
        var sep = Math.abs((((pos[pl] - pos[o2]) % 360) + 540) % 360 - 180), hit = null;
        ASPS.forEach(function (a) { if (Math.abs(sep - a[1]) <= 8) hit = { name: a[0], orb: Math.abs(sep - a[1]) }; });
        if (!hit) return; var tight = Math.max(0, 1 - hit.orb / 8), soft = hit.name === 'trine' || hit.name === 'sextile', hard = hit.name === 'square' || hit.name === 'opposition';
        var say = pl + ' ' + ({ conjunction: 'conjunct', opposition: 'opposite' }[hit.name] || hit.name) + ' ' + o2;
        if (soft && BENEFIC[o2]) { if (tight > 0.4) add(say, 2.6 * w * tight); }
        else if (hit.name === 'conjunction' && BENEFIC[o2]) { if (tight > 0.4) add(say, 2.2 * w * tight); }
        else if (soft && !MALEFIC[o2]) { if (tight > 0.6) add(say, 1.1 * w * tight); }
        else if (hard && MALEFIC[o2]) { if (tight > 0.4) add(say, -2.2 * w * tight); }
      });
    });
    var el = (((pos.Moon - pos.Sun) % 360) + 360) % 360, waxing = el < 180;
    if (A.phase === 'waxing') { if (waxing) add('waxing Moon', 0.8); else add('waning Moon', -0.5); }
    else if (A.phase === 'waning' && !waxing) add('waning Moon', 0.8);
  }
  var SLOW = { Jupiter: 1, Saturn: 1, Uranus: 1, Neptune: 1, Pluto: 1 };
  var DAY_RULER = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  function localMidnightOf(d, tz) { return Sky.localAt(d, tz, 0); }
  function tides(o, want, days, natal, act) {
    var G = GOALS[want] || { act: want }, A = ACTS[actFor(want, act) || G.act]; if (!A) return [];
    var P = A.planets || {}, out = [], m0 = localMidnightOf(o.now, o.tz);
    var tl = Sky.lunarTimeline(new Date(+m0 - DAY), new Date(+m0 + (days + 1) * DAY), 120);
    for (var k = 0; k < days; k++) {
      var mid = new Date(+m0 + k * DAY + 12 * 3600e3), start = localMidnightOf(mid, o.tz), end = localMidnightOf(new Date(+mid + DAY), o.tz);
      var why = [], add = function (r, v) { why.push({ r: r, v: v }); };
      var pos = Sky.positions(mid), moon = Sky.signOf(pos.Moon), nxt = Sky.positions(new Date(+mid + DAY));
      rare(A, pos, nxt, add);
      if (A.signs && A.signs[moon]) add('Moon in ' + moon, 1.5);
      else if (A.element && RB.weather.signElement[moon] === A.element) add('Moon in ' + moon, 0.6);
      var y = Sky.localYMD(mid, o.tz), ruler = DAY_RULER[new Date(Date.UTC(y.y, y.m - 1, y.d)).getUTCDay()];
      if (P[ruler]) add(ruler + '’s day', 0.8 * P[ruler]); else if ((A.hourRulers || []).indexOf(ruler) >= 0) add(ruler + '’s day', 0.5);
      tl.perfections.forEach(function (pf) {
        if (pf.t < start || pf.t >= end || !P[pf.planet]) return;
        var soft = SOFT[pf.aspect], hard = HARD[pf.aspect], v = pf.aspect === 'conjunction' ? 0.7 : soft ? (A.aspects === 'effort' ? 0.4 : 0.8) : hard ? (A.aspects === 'effort' ? 0.6 : -0.5) : 0;
        if (v) add('Moon ' + ({ conjunction: 'conjunct', opposition: 'opposite' }[pf.aspect] || pf.aspect) + ' ' + pf.planet, v * P[pf.planet]);
      });
      var wake = Sky.localAt(start, o.tz, o.wake == null ? 6.5 : o.wake), sleep = Sky.localAt(start, o.tz, o.sleep == null ? 22.5 : o.sleep), voidMs = 0;
      tl.voids.forEach(function (v) { voidMs += Math.max(0, Math.min(+v.end, +sleep) - Math.max(+v.start, +wake)); });
      var frac = voidMs / (+sleep - +wake);
      if (frac > 0.3) { if (A.voc === 'avoid') add('void Moon much of the day', -1.6 * frac); else if (A.voc === 'favor') add('void Moon much of the day', 0.6 * frac); }
      if (natal) Object.keys(P).forEach(function (pl) {
        if (natal[pl] == null) return; var d = Math.abs((((pos.Moon - natal[pl]) % 360) + 540) % 360 - 180);
        if (d < 7) add('Moon over your natal ' + pl, 0.9 * P[pl]);
      });
      // "Moon in Cancer" and "Moon in Cancer, its own sign" are one fact: keep the fuller line.
      why = why.filter(function (x) { return !why.some(function (y) { return y !== x && y.r.length > x.r.length && y.r.indexOf(x.r) === 0; }); });
      why.sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); });
      var score = why.reduce(function (n, x) { return n + x.v; }, 0);
      out.push({ start: start, end: end, score: Math.round(score * 10) / 10, why: why.filter(function (x) { return x.v > 0; }).map(function (x) { return x.r; }), warn: why.filter(function (x) { return x.v < 0; }).map(function (x) { return x.r; }) });
    }
    return out;
  }
  // Runs of good days become one wave: "Thursday to Saturday". A single day stands alone only when it is clearly strong.
  function planetIn(r) { return (String(r).match(/\b(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)\b(?!.*\b(Sun|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)\b)/) || [])[1]; }
  function spans(days, lo, hi, want, act) {
    // Judged against this intention's own range: the better third of days count, the top tenth stand alone.
    var sc = days.map(function (d) { return d.score; }).sort(function (a, b) { return a - b; }), sc0 = sc, q = function (f) { return sc.length ? sc[Math.min(sc.length - 1, Math.floor(f * sc.length))] : 0; };
    lo = lo == null ? Math.max(1.2, q(0.66)) : lo; hi = hi == null ? Math.max(lo + 0.8, q(0.9)) : hi;
    var out = [], run = [];
    var flush = function () {
      if (run.length >= 2 || (run.length === 1 && run[0].score >= hi)) {
        var tally = {}; run.forEach(function (d) { d.why.forEach(function (r, i) { tally[r] = (tally[r] || 0) + (3 - Math.min(i, 2)); }); });
        var why = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; }), pl = planetIn(why[0]) || 'Moon';
        // A run carried by the Moon's sign takes the word of the intention's own planet: Moon in Leo for moving is still Push.
        var AP = want && GOALS[want] && (ACTS[actFor(want, act)] || {}).planets;
        if (AP && (pl === 'Moon' || !AP[pl])) { var mainP = Object.keys(AP).sort(function (a, b) { return AP[b] - AP[a]; })[0]; if (mainP) pl = mainP; }
        var sc = run.reduce(function (n, d) { return n + d.score; }, 0) / run.length;
        var rank = sc0.filter(function (x) { return x <= Math.max.apply(null, run.map(function (d) { return d.score; })); }).length / Math.max(1, sc0.length);
        out.push({ kind: 'span', top: Math.max(1, Math.round((1 - rank) * 100 + 0.5)), start: run[0].start, end: run[run.length - 1].end, days: run.length, score: Math.round(sc * 10) / 10, planet: pl, word: WORD[pl], reason: why[0] || '', why: why.slice(0, 4), tier: sc >= hi ? 'strong' : 'supportive' });
      }
      run = [];
    };
    days.forEach(function (d) { if (d.score >= lo) run.push(d); else flush(); });
    flush();
    return out;
  }

  // ---- One scorer for any moment, shared by Now and the time finder ----------------------------
  // An angle crossing counts within 10 degrees, about 40 minutes of the sky's turning either side (Charlie, 2026-12-08).
  var ORB_MIN = 40;
  function nearness(a, t) { var dt = Math.abs(+a.at - +t) / 60000; return dt <= 10 ? 1 : dt <= ORB_MIN ? 1 - (dt - 10) / (ORB_MIN - 10) : 0; }
  function scoreAt(k, t, ctx, o, pre) {
    pre = pre || {};
    var G = GOALS[k], A = ACTS[actFor(k, (o.acts || {})[k])], P = A.planets || {}, why = [], warn = [], score = 0, lead = null, leadV = 0;
    var pos = pre.pos || Sky.positions(t), moonSign = pre.moonSign || Sky.signOf(pos.Moon);
    var asc = pre.asc || Sky.SIGNS[Math.floor(Sky.chartAngles(t, ctx.lat, ctx.lon).asc / 30)];
    var hour = pre.hour !== undefined ? pre.hour : ctx.hours.filter(function (h) { return t >= h.start && t < h.end; })[0];
    var isVoid = pre.isVoid !== undefined ? pre.isVoid : ctx.tl.voids.some(function (v) { return t >= v.start && t < v.end; });
    ctx.angs.forEach(function (a) {
      var n = nearness(a, t); if (!n || !P[a.planet]) return;
      var v = P[a.planet] * ANGLE[a.kind].w * ((FIT[k] || {})[a.kind] || 1) * n; score += v;
      why.push(a.planet + ' ' + ANGLE[a.kind].say); if (v > leadV) { leadV = v; lead = a.planet; }
    });
    if (hour && (A.hourRulers || []).indexOf(hour.planet) >= 0) { score += 1.2; why.push(hour.planet + ' hour'); if (!lead) lead = hour.planet; }
    else if (hour && P[hour.planet]) { score += 0.8 * P[hour.planet]; why.push(hour.planet + ' hour'); if (!lead) lead = hour.planet; }
    ctx.tl.perfections.forEach(function (p) {
      if (!P[p.planet] || Math.abs(p.t - t) > 2 * 3600e3) return;
      var fit = p.aspect === 'conjunction' ? 1 : SOFT[p.aspect] ? (A.aspects === 'effort' ? 0.6 : 1.5) : HARD[p.aspect] ? (A.aspects === 'effort' ? 1.4 : -1) : 0;
      if (!fit) return; score += fit * P[p.planet];
      (fit > 0 ? why : warn).push('Moon ' + ({ conjunction: 'conjunct', opposition: 'opposite' }[p.aspect] || p.aspect) + ' ' + p.planet);
    });
    if (A.signs && A.signs[moonSign]) { score += 0.8; why.push('Moon in ' + moonSign); }
    if (A.signs && A.signs[asc]) { score += 1; why.push(asc + ' rising'); } else if (A.element && RB.weather.signElement[asc] === A.element) { score += 0.4; why.push(asc + ' rising'); }
    if (isVoid) { if (A.voc === 'avoid') { score -= 2; warn.push('void Moon'); } else if (A.voc === 'favor') { score += 0.8; why.push('void Moon'); } }
    if (WIND[k] && o.sleep != null && windDown(localHour(t, ctx.tz), o.sleep)) { score -= 2.5; warn.push('close to bedtime'); }
    return { want: k, name: G.name, short: G.short, dfor: G.dfor, score: Math.round(score * 10) / 10, planet: lead, word: lead ? WORD[lead] : '', why: why, warn: warn };
  }

  // ---- Find me a time: an activity, how long, and a stretch of the day ------------------------
  // "When this afternoon should I work out, for 45 minutes?" Candidate starts every 5 minutes. The start
  // counts most (start on the wave and keep going), the rest of the session counts a little, and anything
  // that overlaps the calendar, falls outside waking hours or runs into wind-down is left out with a reason.
  function findTime(o) {
    var want = o.want, mins = o.minutes || (GOALS[want] || {}).dur || 45, from = new Date(Math.max(+new Date(o.from), +o.now + 5 * 60000)), to = new Date(o.to);
    var out = { want: want, minutes: mins, from: from, to: to, picks: [], skipped: { busy: 0, asleep: 0 } };
    if (!GOALS[want] || +to - +from < mins * 60000) { out.note = 'too-short'; return out; }
    var lat = o.lat, lon = o.lon, tz = o.tz, angs = [], hours = [], seen = {};
    for (var d = new Date(+from - 80 * 60000); +d < +to + DAY; d = Sky.localAt(d, tz, 24)) {
      var sk = Sky.scan(lat, lon, tz, d);
      sk.angles.forEach(function (a) { if (!ANGLE[a.kind]) return; var at = Sky.zodiacal(a.planet, a.kind, a.start, lat, lon) || a.start, key = a.planet + a.kind + Math.round(+at / 6e5); if (seen[key]) return; seen[key] = 1; angs.push({ planet: a.planet, kind: a.kind, at: at }); });
      sk.hours.forEach(function (h) { if (!hours.some(function (x) { return +x.start === +h.start; })) hours.push(h); });
      if (+d > +to) break;
    }
    var ctx = { angs: angs, hours: hours, tl: Sky.lunarTimeline(new Date(+from - 3 * 3600e3), new Date(+to + 3 * 3600e3), 15), lat: lat, lon: lon, tz: tz };
    var wake = o.wake == null ? 6.5 : o.wake, sleep = o.sleep == null ? 22.5 : o.sleep, busy = (o.busy || []).filter(function (b) { return !b.free; }).map(function (b) { return { s: +new Date(b.start), e: +new Date(b.end), title: b.title }; });
    var cands = [], step = (+to - +from > 12 * 3600e3 ? 15 : 5) * 60000, first = Math.ceil(+from / step) * step;
    for (var t0 = first; t0 + mins * 60000 <= +to; t0 += step) {
      var st = new Date(t0), en = t0 + mins * 60000;
      if (!fitsSession(want, t0, en, tz, wake, sleep)) { out.skipped.asleep++; continue; }
      if (busy.some(function (b) { return b.s < en && b.e > t0; })) { out.skipped.busy++; continue; }
      var oo = o.act ? Object.assign({}, o, { acts: (function () { var m = Object.assign({}, o.acts || {}); m[want] = o.act; return m; })() }) : o;
      var s0 = scoreAt(want, st, ctx, oo), rest = 0, n = 0;
      for (var u = t0 + 15 * 60000; u < en; u += 15 * 60000) { rest += scoreAt(want, new Date(u), ctx, oo).score; n++; }
      cands.push({ start: st, end: new Date(en), score: s0.score + (n ? 0.35 * rest / n : 0), at: s0, });
    }
    cands.sort(function (a, b) { return b.score - a.score; });
    cands.forEach(function (c) { if (out.picks.length < 3 && out.picks.every(function (p) { return Math.abs(+p.start - +c.start) >= 40 * 60000; })) out.picks.push(c); });
    out.picks = out.picks.map(function (c) {
      var sc = Math.round(c.score * 10) / 10;
      return { start: c.start, end: c.end, score: sc, tier: sc >= 4 ? 'strong' : sc >= 2 ? 'supportive' : 'open', planet: c.at.planet, word: c.at.word, why: c.at.why, warn: c.at.warn };
    });
    if (!out.picks.length) out.note = out.skipped.busy ? 'busy' : 'asleep';
    else if (out.picks[0].tier === 'open') out.note = 'quiet';
    return out;
  }

  // ---- The Moon meets a planet: the strongest few hours of a given flavor ------------------------
  // A lunar conjunction colors several hours plainly, so it is shown to everyone, whatever they track.
  // The window runs three hours either side of the exact meeting. Activities come from the shared table:
  // those that weigh the met planet at 0.8 or more, strongest first, everyday doing only (no inceptions).
  // Suggestions stay with what an ordinary day can hold: nobody teaches a class or negotiates a raise because the Moon
  // met Mercury, so those never lead a suggestion here (Charlie, 2026-12-08).
  var RARE = { 'teach-present': 1, negotiate: 1, host: 1, publish: 1, 'launch-venture': 1, 'sign-contract': 1, 'define-relationship': 1,
    'hard-conversation': 1, 'settle-debts': 1, intimacy: 1, 'apply-job': 1, 'big-purchase': 1 };
  // Each sign's everyday version, for the New Moon in it.
  var SIGN_DO = {
    Aries: ['starting something small', 'a brisk walk'], Taurus: ['a slow meal', 'time outside'], Gemini: ['writing', 'catching up with someone'],
    Cancer: ['cooking', 'calling home'], Leo: ['making something', 'play'], Virgo: ['tidying up', 'a long walk'],
    Libra: ['seeing friends', 'making your space nicer'], Scorpio: ['journaling', 'letting something go'],
    Sagittarius: ['studying', 'reading something big', 'a long walk outside'], Capricorn: ['planning', 'the work that builds over time'],
    Aquarius: ['a new idea', 'time with your people'], Pisces: ['rest', 'music', 'making art']
  };
  function moonMeetings(o, days) {
    var from = new Date(+o.now - 3 * 3600e3), to = new Date(+o.now + (days || HORIZON) * DAY);
    var tl = Sky.lunarTimeline(from, to, 30), out = [];
    tl.perfections.forEach(function (p) {
      if (p.aspect !== 'conjunction') return;
      var t = new Date(p.t), end = new Date(+t + 3 * 3600e3); if (+end < +o.now) return;
      var acts = RULES.acts.filter(function (a) {
        var mode = (typeof MODES !== 'undefined' && MODES[a.key]) || 'execution';
        return ((a.planets || {})[p.planet] || 0) >= 0.8 && mode !== 'inception' && !RARE[a.key];
      }).sort(function (a, b) { return b.planets[p.planet] - a.planets[p.planet]; }).map(function (a) { return a.key; }).slice(0, 4);
      // The New Moon is the Moon meeting the Sun, the classic time to set an intention. The dark of the Moon is no time
      // to push the body, and the sign says more about an ordinary day than the Sun's activities do (Charlie, 2026-12-08).
      var sign = Sky.signOf(Sky.positions(t).Moon), does = null;
      if (p.planet === 'Sun') { acts = ['set-intention']; does = ['setting an intention'].concat(SIGN_DO[sign] || []); }
      if (!acts.length) return;   // a planet with no activity in the table gets no suggestion rather than an invented one
      out.push({ planet: p.planet, at: t, start: new Date(+t - 3 * 3600e3), end: end, word: WORD[p.planet], newMoon: p.planet === 'Sun', acts: acts, does: does, sign: sign });
    });
    return out;
  }

  // ---- The sky right now: what is this moment good for? ----------------------------------------
  // Scores every intention for one moment, names the moment by its strongest planet, and says what comes next.
  function moment(o) {
    var t = o.at ? new Date(o.at) : o.now, lat = o.lat, lon = o.lon, tz = o.tz;
    var sky = Sky.scan(lat, lon, tz, new Date(+t - 80 * 60000));
    var angs = sky.angles.filter(function (a) { return ANGLE[a.kind]; }).map(function (a) {
      var at = Sky.zodiacal(a.planet, a.kind, a.start, lat, lon) || a.start; return { planet: a.planet, kind: a.kind, at: at };
    });
    var hour = sky.hours.filter(function (h) { return t >= h.start && t < h.end; })[0];
    var tl = Sky.lunarTimeline(new Date(+t - 3 * 3600e3), new Date(+t + 3 * 3600e3), 30);
    var pos = Sky.positions(t), moonSign = Sky.signOf(pos.Moon), asc = Sky.SIGNS[Math.floor(Sky.chartAngles(t, lat, lon).asc / 30)];
    var isVoid = tl.voids.some(function (v) { return t >= v.start && t < v.end; });
    var ctx = { angs: angs, hours: sky.hours, tl: tl, lat: lat, lon: lon, tz: tz };
    var near = function (a) { return nearness(a, t); };
    var keys = o.wants || Object.keys(GOALS);
    var ranked = keys.map(function (k) { return scoreAt(k, t, ctx, o, { pos: pos, moonSign: moonSign, asc: asc, isVoid: isVoid, hour: hour }); });
    if (o.natal) personalMoment(ranked, o, t);
    ranked.sort(function (a, b) { return b.score - a.score; });
    // Name the moment by its strongest planet on an angle; failing that, by the hour's ruler.
    var W = { Sun: 1, Moon: 1, Mercury: 0.9, Venus: 1, Mars: 1, Jupiter: 1, Saturn: 0.9, Uranus: 0.7, Neptune: 0.7, Pluto: 0.6 };
    var head = null, hv = 0;
    angs.forEach(function (a) { var v = near(a) * ANGLE[a.kind].w * W[a.planet]; if (v > hv) { hv = v; head = { planet: a.planet, angle: a.kind, at: a.at, say: a.planet + ' ' + ANGLE[a.kind].say } }; });
    if (!head && hour) head = { planet: hour.planet, angle: null, at: null, say: hour.planet + ' hour' };
    var until = head && head.at ? new Date(Math.max(+head.at + ORB_MIN * 60000, +t + 10 * 60000)) : hour ? hour.end : null;
    var next = angs.filter(function (a) { return +a.at > +t + 20 * 60000 && W[a.planet] >= 0.9; }).sort(function (a, b) { return a.at - b.at; })[0] || null;
    if (next) {
      var suits = Object.keys(GOALS).map(function (k) { var P = (ACTS[GOALS[k].act] || {}).planets || {}; return { k: k, v: (P[next.planet] || 0) * ((FIT[k] || {})[next.kind] || 1) }; })
        .filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 2).map(function (x) { return GOALS[x.k].short; });
      next = { planet: next.planet, angle: next.kind, at: next.at, word: WORD[next.planet], say: next.planet + ' ' + ANGLE[next.kind].say, suits: suits };
    }
    return { at: t, head: head, word: head ? WORD[head.planet] : '', until: until, hour: hour ? { planet: hour.planet, end: hour.end } : null,
      moon: { sign: moonSign, isVoid: isVoid, phase: sky.moon && sky.moon.name }, rising: asc, ranked: ranked, next: next };
  }

  // An angle crossing is local to the observer. A chart supplies the birth
  // longitudes only. Keep the time + planet that contributed, never a copy
  // of the birth data in a result. Both searches sample the same local angles.
  function natalPositions(utc) { return Sky.positions(new Date(utc)); }
  function chartHit(c, role) { return { planet: c.planet, angle: c.angle, at: +c.at, role: role }; }
  function chartTrack(o, start, steps) {
    var series = [];
    for (var i = 0; i <= steps; i++) {
      var t = new Date(+start + i * 6e5), a = Sky.chartAngles(t, o.lat, o.lon);
      series.push({ t: +t, rise: a.asc, mc: a.mc, set: a.dsc, ic: a.ic });
    }
    return series;
  }
  function chartContacts(series, natal, planets) {
    var out = [], diff = function (x, L) { return (((x - L) % 360) + 540) % 360 - 180; };
    Object.keys(planets).forEach(function (pl) {
      var L = natal[pl];
      if (!Number.isFinite(L) || L < 0 || L >= 360) return;
      Object.keys(ANGLE).forEach(function (k) {
        for (var i = 1; i < series.length; i++) {
          var left = series[i - 1], right = series[i];
          var a = diff(left[k], L), b = diff(right[k], L);
          if (!(a < 0 && b >= 0 && b - a < 30)) continue;
          out.push({ planet: pl, angle: k, at: Math.floor(left.t + (right.t - left.t) * (-a / (b - a))) });
        }
      });
    });
    return out;
  }
  function chartWeight(P, want, hit) {
    return P[hit.planet] * ANGLE[hit.angle].w * ((FIT[want] || {})[hit.angle] || 1) * 0.95;
  }
  function chartReason(hit) { return 'Your natal ' + hit.planet + ' ' + ANGLE[hit.angle].say; }
  // Now includes crossings that already peaked. A point in time isn't a
  // booking, so it has no 10-minute lead time or eight-day scan. Keep the
  // strongest relevant contact only, capped at the existing wave bonus.
  function personalMoment(rows, o, t) {
    var hour = localHour(t, o.tz), sleep = o.sleep == null ? 22.5 : o.sleep;
    // The preview can use individual activity hours (checked with the full
    // session by its caller). Only an explicit waking window is global.
    if (o.wake != null && !awake(hour, o.wake, sleep)) return;
    var midnight = +Sky.localAt(t, o.tz, 0);
    var base = midnight + Math.floor((+t - midnight) / 6e5) * 6e5;
    var pad = Math.ceil(ORB_MIN / 10);
    var hits = chartContacts(chartTrack(o, base - pad * 6e5, 2 * pad + 1), o.natal, WORD);
    rows.forEach(function (row) {
      if (WIND[row.want] && windDown(hour, sleep)) return;
      var act = actFor(row.want, (o.acts || {})[row.want]), P = ACTS[act].planets || {};
      var best = null, bonus = 0;
      hits.forEach(function (hit) {
        if (!P[hit.planet]) return;
        var weight = Math.min(CHART_BOOST, chartWeight(P, row.want, hit)) * nearness(hit, t);
        if (weight > bonus || (best && weight === bonus && Math.abs(hit.at - t) < Math.abs(best.at - t))) {
          bonus = weight; best = hit;
        }
      });
      var tenths = Math.round(bonus * 10);
      if (!tenths) return;
      row.score = (Math.round(row.score * 10) + tenths) / 10;
      row.chartBonus = tenths / 10;
      row.natal = true;
      row.chartHits = [chartHit(best, 'now')];
      row.why.push(chartReason(best));
    });
  }
  var natalCache = {};
  function natalCrossings(o, want, natal, act) {
    var A = ACTS[actFor(want, act)], P = A.planets || {}, out = [], wake = o.wake == null ? 6.5 : o.wake, sleep = o.sleep == null ? 22.5 : o.sleep;
    // Use the same ten-minute grid as Now. The lookback is for evidence
    // only. The caller enforces the lead time for a standalone start.
    var midnight = +Sky.localAt(o.now, o.tz, 0);
    var begin = midnight + Math.floor((+o.now - midnight) / 6e5) * 6e5 - CHART_JOIN_MIN * 60000;
    var key = begin + ':' + o.lat + ':' + o.lon, ser = natalCache[key];
    if (!ser) { ser = chartTrack(o, begin, HORIZON * 144 + 3); natalCache = {}; natalCache[key] = ser; }
    chartContacts(ser, natal, P).forEach(function (hit) {
      var t = new Date(hit.at), lh = localHour(t, o.tz);
      if (+t > +o.now + HORIZON * DAY || !awake(lh, wake, sleep - 0.25) || (WIND[want] && windDown(lh, sleep))) return;
      var why = [chartReason(hit)], score = chartWeight(P, want, hit);
      var moon = Sky.signOf(Sky.positions(t).Moon);
      if (A.signs && A.signs[moon]) { score += 0.8; why.push('Moon in ' + moon); }
      out.push({ start: new Date(+t - 5 * 60000), end: new Date(+t + 10 * 60000), at: t, score: score, word: WORD[hit.planet],
        planet: hit.planet, angle: hit.angle, natal: true, chartHits: [chartHit(hit, 'peak')], why: why, warn: [], kind: 'crossing' });
    });
    return out;
  }
  var NEIGHBORS = { move: ['walk', 'run'], walk: ['move', 'meditate'], run: ['move', 'walk'], meditate: ['rest', 'journal'], rest: ['meditate', 'cook'],
    journal: ['write', 'meditate'], focus: ['write', 'admin'], write: ['journal', 'focus'], create: ['write', 'journal'], admin: ['focus', 'cook'],
    connect: ['friends', 'partner'], partner: ['connect', 'cook'], cook: ['friends', 'connect'], friends: ['connect', 'cook'] };
  // Onboarding in the person's own words: "quiet time to pray" -> meditate. Ranked guesses.
  var MATCH = {
    meditate: 'meditat sit still quiet pray prayer breath breathe calm peace mindful contemplat silence centered center ground',
    move: 'workout work out gym exercis train lift weights strength cardio hiit sweat move moving body fit crossfit boxing',
    walk: 'walk yoga stretch pilates hike gentle mobility tai chi qigong',
    run: 'run running ride cycling bike swim marathon long endurance distance',
    focus: 'focus deep work study code coding project concentrat build research thinking',
    write: 'writ draft essay novel journal pages blog poem poetry book',
    create: 'art paint draw music make create craft design creative practice sing dance photo',
    admin: 'admin errand chore email inbox bills taxes clean organiz paperwork tidy',
    connect: 'call family mom dad parents reach out check in text phone',
    friends: 'friend friends hang out hanging coffee dinner drinks social company crew',
    partner: 'date romance partner love intimacy wife husband girlfriend boyfriend sex',
    rest: 'rest nap sleep downtime recover relax unwind nothing chill',
    journal: 'journal reflect diary notes therapy process',
    cook: 'cook meal bake kitchen food eat'
  };
  function match(text) {
    var toks = String(text || '').toLowerCase().split(/[^a-z]+/).filter(function (x) { return x.length > 2; });
    return Object.keys(MATCH).map(function (k) {
      var n = 0; MATCH[k].split(' ').forEach(function (w) { if (w.length > 2 && toks.some(function (t) { return t.indexOf(w) === 0; })) n += w.length > 4 ? 2 : 1; });
      return { key: k, n: n };
    }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; }).map(function (x) { return x.key; });
  }
  // "Meditation, working out, and making art" is three intentions in one box, and each is timed by different
  // planets, so read as one it gets the first one's sky for all three. Returns the pieces when the words split on
  // commas, "and", "&", "/", "+" or ";" into parts that each read as a different activity; otherwise [].
  function split(text) {
    var bits = String(text || '').split(/\s*(?:,|;|\/|\+|&|\band\b|\bplus\b)\s*/i).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 1; });
    if (bits.length < 2) return [];
    var seen = {}, out = [];
    for (var i = 0; i < bits.length; i++) {
      var w = match(bits[i])[0]; if (!w) continue;
      if (seen[w]) { out[seen[w] - 1].label += ' and ' + bits[i]; continue; }
      seen[w] = out.push({ label: bits[i], want: w });
    }
    return out.length >= 2 ? out : [];
  }
  // The week's sky for the week view: the Moon changing sign, its quarters, the Sun changing sign, and the exact moments
  // when two planets (not the Moon) make a major aspect. Hourly scan, then the exact time by straight-line interpolation.
  var ASPECTS = [[0, 'conjunct'], [60, 'sextile'], [90, 'square'], [120, 'trine'], [180, 'opposite']];
  var SLOW = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
  function skyEvents(o, days) {
    var t0 = +o.now, t1 = t0 + (days || 7) * DAY, out = [], H = 3600e3;
    var sep = function (a, b) { var d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
    var elong = function (q) { return (((q.Moon - q.Sun) % 360) + 360) % 360; };
    var prev = Sky.positions(new Date(t0));
    for (var t = t0 + H; t <= t1; t += H) {
      var q = Sky.positions(new Date(t));
      ['Moon', 'Sun'].forEach(function (b) {
        var s0 = Sky.signOf(prev[b]), s1 = Sky.signOf(q[b]); if (s0 === s1) return;
        var l0 = prev[b], l1 = q[b] < l0 ? q[b] + 360 : q[b], edge = Math.ceil(l0 / 30) * 30;
        out.push({ type: 'ingress', body: b, sign: s1, at: new Date(t - H + H * (edge - l0) / (l1 - l0)) });
      });
      [[90, 'first quarter'], [180, 'full'], [270, 'last quarter']].forEach(function (ph) {
        var e0 = elong(prev), e1 = elong(q); if (e0 < ph[0] && e1 >= ph[0] && e1 - e0 < 30) out.push({ type: 'phase', phase: ph[1], sign: Sky.signOf(q.Moon), at: new Date(t - H + H * (ph[0] - e0) / (e1 - e0)) });
      });
      for (var i = 0; i < SLOW.length; i++) for (var j = i + 1; j < SLOW.length; j++) ASPECTS.forEach(function (as) {
        var a0 = sep(prev[SLOW[i]], prev[SLOW[j]]) - as[0], a1 = sep(q[SLOW[i]], q[SLOW[j]]) - as[0];
        if (a0 !== a1 && (a0 === 0 || a0 * a1 < 0)) out.push({ type: 'aspect', a: SLOW[i], b: SLOW[j], aspect: as[1], at: new Date(t - H + H * Math.abs(a0) / (Math.abs(a0) + Math.abs(a1))) });
      });
      prev = q;
    }
    return out.sort(function (x, y) { return x.at - y.at; });
  }
  return { plan: plan, match: match, split: split, skyEvents: skyEvents, SIGN_DO: SIGN_DO, moment: moment, findTime: findTime, findWaves: findWaves, HIGHLIGHT_MIN: HIGHLIGHT_MIN, fitsSession: fitsSession, moonMeetings: moonMeetings, FLAVORS: FLAVORS, actFor: actFor, flavorOf: flavorOf, leadsOf: leadsOf, ACTS_PLANETS: function (a) { return (ACTS[a] || {}).planets || {}; }, tides: tides, spans: spans, natalPositions: natalPositions, GOALS: GOALS, WORD: WORD, FIT: FIT, ANGLE_MEANS: ANGLE_MEANS, HORIZON: HORIZON };
})();
if (typeof module !== 'undefined') module.exports = StarswellPlan;
