// Astrowaves on iPhone: the bridge between the web app and the phone.
//
// The web app (../web/app.html) already knows how to talk to a host through window.AW_HOST.post(action, data).
// Scriptable answers through aw:// links; here the answers come from Capacitor plugins instead:
//   save    -> keep the state, then reschedule notifications from a fresh plan
//   ping    -> a reminder for one wave the person asked for
//   cal     -> a calendar event (with an alert at the activity's lead time)
//   export  -> the share sheet
// State stays in the web view's localStorage (the app reads it there because AW_HOST carries no state).
// Busy times come from the calendar after the person allows access, and are handed to the app through AW.setBusy.
(function () {
  'use strict';
  var C = window.Capacitor;
  if (!C || !C.registerPlugin) { console.log('Astrowaves: no Capacitor bridge, running as a plain web page'); return; }
  var Notes = C.registerPlugin('LocalNotifications'), Cal = C.registerPlugin('CapacitorCalendar'), Share = C.registerPlugin('Share'), App = C.registerPlugin('App'), Launcher = C.registerPlugin('AppLauncher');
  var KEY = 'astrowaves-web', EXTRA = 'aw-native-extra', BUSY = 'aw-native-busy';
  function read(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // Notification ids must be 32-bit integers; keep a stable one per wave.
  function idOf(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 2000000000 + 1; }
  function leadText(m) { return m >= 60 ? (m / 60) + (m > 60 ? ' hours' : ' hour') : m + ' minutes'; }
  function clock(d, tz) { return new Date(d).toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).toLowerCase(); }
  function dkey(d, tz) { return new Date(d).toLocaleDateString('en-US', { timeZone: tz }); }

  var allowed = null;
  function askNotes() {
    if (allowed !== null) return Promise.resolve(allowed);
    return Notes.requestPermissions().then(function (r) { allowed = r.display === 'granted'; return allowed; }, function () { allowed = false; return false; });
  }

  // The same rules as the Scriptable app: gentle sends at most one unasked-for reminder a day (the strongest
  // wave), saved sends only what was asked for, all sends one before every wave. Asked-for waves always come.
  function plan(S) {
    var P = window.StarswellPlan; if (!P || !S || !S.loc || !S.goals || !S.goals.length) return [];
    var tz = S.loc.tz, natal = S.plus && !S.freeView && S.birth && S.birth.utc ? P.natalPositions(S.birth.utc) : null;
    var p = P.plan({ now: new Date(), lat: S.loc.lat, lon: S.loc.lon, tz: tz, wake: S.wake, sleep: S.sleep, max: S.plus && !S.freeView ? 12 : 2, natal: natal, busy: read(BUSY, []),
      goals: S.goals.map(function (g) { return { want: g.want, act: P.actFor(g.want, g.flavor), times: g.times, per: g.per, precision: g.precision }; }) });
    var saved = S.saved || [], mode = S.ping || 'gentle', out = [], words = S.words || {};
    p.goals.forEach(function (pg, i) {
      var mine = S.goals[i], label = mine.label || pg.name;
      pg.windows.forEach(function (w) {
        var id = pg.want + ':' + (+new Date(w.start)), asked = saved.indexOf(id) >= 0;
        // Unasked-for reminders never go out for a wave the calendar already holds.
        if (!asked && w.clash) return;
        if (!(asked || mode === 'all' || (mode === 'gentle' && w.tier === 'strong'))) return;
        var lead = pg.lead || 10, start = w.kind === 'crossing' && w.at ? +new Date(w.at) - 5 * 60000 : +new Date(w.start);
        var at = new Date(start - lead * 60000); if (+at <= Date.now() + 60000) return;
        var word = words[w.planet] || w.word || '';
        out.push({ key: id, asked: asked, score: w.score || 0, at: at, end: +new Date(w.end), label: label, title: label + ' in ' + leadText(lead),
          body: (word ? word + ': ' : '') + (w.reason || '') + ', ' + clock(start, tz) + ' to ' + clock(w.end, tz) + (pg.step ? '. To start, ' + pg.step + '.' : '') });
      });
    });
    if (mode === 'gentle') {
      var best = {};
      out.forEach(function (x) { if (x.asked) return; var d = dkey(x.at, tz); if (!best[d] || x.score > best[d].score) best[d] = x; });
      out = out.filter(function (x) { return x.asked || best[dkey(x.at, tz)] === x; });
    }
    // One check-in a day at most, a quarter hour after the first wave it reminded you of, so marking a catch takes
    // one tap from the lock screen instead of remembering to open the app.
    var asked = {};
    out.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (x) {
      if (!x.end) return; var d = dkey(x.at, tz), t = new Date(x.end + 15 * 60000); if (asked[d] || +t <= Date.now() + 60000) return; asked[d] = 1;
      out.push({ key: 'check:' + x.key, at: t, title: 'How did it go?', body: 'Your ' + String(x.label).toLowerCase() + ' wave just passed. Open Astrowaves to mark it in one tap.' });
    });
    read(EXTRA, []).filter(function (x) { return x.at > Date.now(); }).forEach(function (x) { if (!out.some(function (y) { return y.key === x.key; })) out.push({ key: x.key, at: new Date(x.at), title: x.title, body: x.body }); });
    return out.sort(function (a, b) { return a.at - b.at; }).slice(0, 60);   // iOS keeps 64 pending at most
  }

  var busyScheduling = false, again = false;
  function reschedule(S) {
    if (busyScheduling) { again = true; return; } busyScheduling = true;
    var list = plan(S || read(KEY, null));
    askNotes().then(function (ok) {
      if (!ok) return;
      return Notes.getPending().then(function (r) {
        var old = (r.notifications || []).map(function (n) { return { id: n.id }; });
        return old.length ? Notes.cancel({ notifications: old }) : null;
      }).then(function () {
        if (!list.length) return;
        return Notes.schedule({ notifications: list.map(function (x) { return { id: idOf(x.key), title: x.title, body: x.body, schedule: { at: x.at, allowWhileIdle: true } }; }) });
      });
    }).catch(function (e) { console.log('Astrowaves notifications: ' + e); }).then(function () { busyScheduling = false; if (again) { again = false; reschedule(); } });
  }

  var calOk = null;
  function askCal() {
    if (calOk !== null) return Promise.resolve(calOk);
    return Cal.requestFullCalendarAccess().then(function (r) { calOk = r.result === 'granted'; return calOk; }, function () { calOk = false; return false; });
  }
  function calStatus(st) { st.at = Date.now(); write('aw-native-cal', st); if (window.AW && window.AW.setCal) window.AW.setCal(st); }
  function loadBusy() {
    // "Not now" in onboarding means the app does not raise the iOS prompt until the person turns it on in You.
    var S = read(KEY, null); if (!S || !S.onboarded || S.calSkip) return;
    askCal().then(function (ok) {
      // Tell the app what it can see, so You can say which calendars are read, or that access is off.
      if (!ok) { calStatus({ state: 'off' }); return; }
      // The phone's calendars, so the person can choose which ones Astrowaves reads.
      Cal.listCalendars().then(function (r) {
        var cals = (r.result || []).map(function (c) { return { id: c.id, title: c.title || 'Calendar', source: (c.source && c.source.title) || '' }; });
        var names = []; cals.forEach(function (c) { var n = c.source || c.title; if (n && names.indexOf(n) < 0) names.push(n); });
        calStatus({ state: 'on', sources: names, calendars: cals });
      }).catch(function () { calStatus({ state: 'on', sources: [], calendars: [] }); });
      return Cal.listEventsInRange({ from: Date.now() - 3600e3, to: Date.now() + 9 * 864e5 }).then(function (r) {
        // Only the calendars the person chose, when they have chosen.
        var pick = S.calIds && S.calIds.length ? S.calIds : null;
        var busy = (r.result || []).filter(function (e) { return !e.isAllDay && String(e.description || '').indexOf('(Astrowaves)') < 0 && (!pick || pick.indexOf(e.calendarId) >= 0); })
          // An event the person marked free (or tentative) doesn't hold a wave; the app still mentions it.
          .map(function (e) { var b = { title: e.title || 'Busy', start: new Date(e.startDate).toISOString(), end: new Date(e.endDate).toISOString() }; if (e.availability === 1 || e.availability === 2) b.free = true; return b; });
        // Keep the busy times for the reminder planner, and plan again now that the calendar is known.
        var changed = JSON.stringify(busy) !== JSON.stringify(read(BUSY, []));
        write(BUSY, busy);
        if (window.AW && window.AW.setBusy) window.AW.setBusy(busy);
        if (changed) reschedule();
      });
    }).catch(function (e) { console.log('Astrowaves calendar: ' + e); });
  }

  window.AW_HOST = {
    native: true,
    base: 'https://compass.day',
    busy: read(BUSY, []),
    cal: read('aw-native-cal', null),
    post: function (a, d) {
      if (a === 'save') { reschedule(d); if (d && d.onboarded) setTimeout(loadBusy, 400); return; }
      if (a === 'ping') {
        var lead = d.lead || 10, at = +new Date(d.at) - 5 * 60000 - lead * 60000, ex = read(EXTRA, []).filter(function (x) { return x.at > Date.now() && x.key !== d.id; });
        ex.push({ key: d.id, at: at, title: d.title + ' in ' + leadText(lead), body: (d.word ? d.word + ': ' : '') + (d.reason || '') });
        write(EXTRA, ex); reschedule(); return;
      }
      if (a === 'cal') {
        askCal().then(function (ok) {
          if (!ok) return;
          var start = +new Date(d.start), end = d.allDay ? +new Date(d.end) : start + (d.mins || 30) * 60000;
          return Cal.createEvent({ title: d.title, startDate: start, endDate: end, isAllDay: !!d.allDay, description: d.notes || '(Astrowaves)', alerts: d.lead ? [-d.lead] : [], commit: true });
        }).catch(function (e) { console.log('Astrowaves calendar: ' + e); });
        return;
      }
      // iOS never asks twice: once calendar access is declined, the only way back is the app's page in Settings.
      if (a === 'settings') { Launcher.openUrl({ url: 'app-settings:' }).catch(function (e) { console.log('Astrowaves settings: ' + e); }); return; }
      if (a === 'export') { Share.share({ title: 'My Astrowaves record', text: d.text }).catch(function () {}); return; }
    }
  };

  // Keep reminders fresh: whenever the app comes back to the front, plan again and refresh busy times.
  App.addListener('appStateChange', function (s) { if (s.isActive) { calOk = null; reschedule(); loadBusy(); } });
  window.addEventListener('load', function () { setTimeout(function () { var S = read(KEY, null); if (S && S.onboarded) { reschedule(S); loadBusy(); } }, 800); });
})();
