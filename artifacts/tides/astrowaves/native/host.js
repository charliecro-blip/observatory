// Astrowaves on iPhone: the bridge between the web app and the phone.
//
// The web app (../web/app.html) already knows how to talk to a host through window.AW_HOST.post(action, data).
// Scriptable answers through aw:// links; here the answers come from Capacitor plugins instead:
//   save    -> keep the state, then reschedule notifications from a fresh plan
//   requestReminder -> a reminder for one wave the person asked for
//   addEvent -> a calendar event (with an alert at the activity's lead time)
//   export  -> the share sheet
// State stays in the web view's localStorage (the app reads it there because AW_HOST carries no state).
// Busy times come from the calendar after the person allows access, and are handed to the app through AW.setBusy.
(function () {
  'use strict';
  var C = window.Capacitor;
  if (!C || !C.registerPlugin) { console.log('Astrowaves: no Capacitor bridge, running as a plain web page'); return; }
  var Notes = C.registerPlugin('LocalNotifications'), Cal = C.registerPlugin('CapacitorCalendar'), Share = C.registerPlugin('Share'), App = C.registerPlugin('App'), Launcher = C.registerPlugin('AppLauncher');
  var KEY = 'astrowaves-web', EXTRA = 'aw-native-extra', CHECKS = 'aw-native-checks';
  function read(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // Notification ids must be 32-bit integers; keep a stable one per wave.
  function idOf(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 2000000000 + 1; }
  function leadText(m) { return m >= 60 ? (m / 60) + (m > 60 ? ' hours' : ' hour') : m + ' minutes'; }
  function clock(d, tz) { return new Date(d).toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).toLowerCase(); }
  function dkey(d, tz) { return new Date(d).toLocaleDateString('en-US', { timeZone: tz }); }

  // Refreshing the plan must never raise a permission dialog. Recheck on
  // each pass so changing the switch in Settings works without a restart.
  async function noteAccess(request) {
    var r = await Notes.checkPermissions();
    if (request && r.display === 'prompt') r = await Notes.requestPermissions();
    return r.display;
  }
  function complete(S, key) {
    return (S.done || []).some(function (entry) { return !entry.journalOnly && entry.wave === key; });
  }
  function checkInHours(at, S) {
    if (S.followUp === false) return false;
    var local = new Date(at).toLocaleTimeString('en-US', { timeZone: S.loc.tz, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).split(':');
    var h = +local[0] + (+local[1] / 60), start = S.wake == null ? 7 : S.wake, end = S.sleep || 22.5;
    return h >= start && h < end || h + 24 < end;
  }
  function sessionEnd(start, minutes, end) {
    return Math.max(+new Date(end), +new Date(start) + (minutes || 0) * 60000);
  }
  function reminderBody(word, reason, start, tz, step) {
    return (word ? word + ' · ' : '') + (reason ? reason + ' · ' : '') + clock(start, tz) +
      (step ? '. To start, ' + step + '.' : '');
  }

  // The same rules as the Scriptable app: gentle sends at most one unasked-for reminder a day (the strongest
  // wave), saved sends only what was asked for, all sends one before every wave. Asked-for waves always come.
  function plan(S, pending, extra) {
    var P = window.StarswellPlan; if (!P || !S || !S.loc) return [];
    var tz = S.loc.tz, natal = !S.chartPaused && S.birth && S.birth.utc ? P.natalPositions(S.birth.utc) : null;
    var p = S.goals.length ? P.plan({ now: new Date(), lat: S.loc.lat, lon: S.loc.lon, tz: tz, wake: S.wake, sleep: S.sleep, max: S.plus && !S.freeView ? 12 : 2, natal: natal, busy: usesCalendar(S) ? busy : [],
      goals: S.goals.map(function (g) { return { want: g.want, act: P.actFor(g.want, g.flavor), times: 1, per: 'day', precision: g.precision }; }) }) : { goals: [] };
    var saved = S.saved || [], mode = calendarKey(S) !== 'off' && !usesCalendar(S) ? 'saved' : S.ping || 'gentle', out = [], words = S.words || {};
    p.goals.forEach(function (pg, i) {
      var mine = S.goals[i], label = mine.label || pg.name;
      pg.windows.forEach(function (w) {
        var id = pg.want + ':' + (+new Date(w.start)), asked = saved.indexOf(id) >= 0;
        if (complete(S, id) || (!asked && w.clash)) return;
        if (!(asked || mode === 'all' || (mode === 'gentle' && w.tier === 'strong'))) return;
        var lead = mine.lead || pg.lead || 10, start = Math.floor(+new Date(w.at || w.start) / 60000) * 60000;
        var at = new Date(start - lead * 60000); if (+at <= Date.now()) return;
        var word = (mine.words || {})[w.planet] || words[w.planet] || w.word || '';
        out.push({ key: id, asked: asked, score: w.score || 0, at: at, start: start, end: sessionEnd(start, pg.dur, w.end), label: label, title: label + ' in ' + leadText(lead),
          body: reminderBody(word, w.reason, start, tz, pg.step) });
      });
    });
    // One-off searches need not be in the fresh seven-day plan. Prefer
    // the exact time the person chose and never duplicate that reminder.
    extra.forEach(function (x) {
      if (complete(S, x.key) || (x.want && !S.goals.some(function (g) { return g.want === x.want; }))) return;
      out = out.filter(function (y) { return y.key !== x.key; });
      out.push(Object.assign({}, x, { at: new Date(x.at), asked: true }));
    });
    if (mode === 'gentle') {
      var best = {};
      out.forEach(function (x) { if (x.asked) return; var d = dkey(x.at, tz); if (!best[d] || x.score > best[d].score) best[d] = x; });
      out = out.filter(function (x) { return x.asked || best[dkey(x.at, tz)] === x; });
    }
    // Once the OS removes a due question, a later save must not create
    // another for the same day. Retain only due times, never responses.
    var checked = {}, now = Date.now();
    read(CHECKS, []).forEach(function (time) {
      if (time <= now && dkey(time, tz) === dkey(now, tz)) checked[dkey(time, tz)] = true;
    });
    // The alert leaves iOS's pending list when it fires. Keep its check-in
    // through the full activity, including a reopen during the session.
    pending.forEach(function (n) {
      var x = n.extra, key = x && x.follow;
      if (!key || x.before > Date.now() || x.at <= Date.now() || complete(S, key) || !checkInHours(x.at, S)) return;
      if (checked[dkey(x.at, tz)] || saved.indexOf(key) < 0 || !S.goals.some(function (g) { return g.want === x.want; })) return;
      checked[dkey(x.at, tz)] = true;
      out.push({ key: 'check:' + key, at: new Date(x.at), title: n.title, body: n.body, extra: x, keep: true });
    });
    out.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (x) {
      // Only an explicitly requested reminder has a matching question
      // that can be answered on Today. One-off searches get no follow-up.
      if (!x.asked || !x.end) return;
      var t = x.end + 15 * 60000, d = dkey(t, tz);
      if (checked[d] || t <= Date.now() || !checkInHours(t, S)) return;
      checked[d] = true;
      out.push({ key: 'check:' + x.key, at: new Date(t), title: x.label,
        body: x.start ? 'How did ' + clock(x.start, tz) + ' work for you?' : 'Did you get to it today?',
        extra: { follow: x.key, before: +x.at, at: t, want: x.want || x.key.split(':')[0] } });
    });
    // Leave room for explicit requests and an in-progress check-in first.
    return out.sort(function (a, b) { return Number(!!(b.asked || b.keep)) - Number(!!(a.asked || a.keep)) || a.at - b.at; }).slice(0, 60);
  }

  // Serialize saves, foreground refreshes and explicit requests. Never
  // cancel the whole queue while trying to add a single new reminder.
  var queue = Promise.resolve();
  function reschedule(request) {
    queue = queue.then(async function () {
      var S = read(KEY, null);
      // The first suggestion already has a Remind me button before
      // the person decides whether to connect their calendar.
      if (!S || (!S.onboarded && !request)) return { state: 'unavailable' };
      if (request && request.at <= Date.now()) return { state: 'late' };
      var permission = await noteAccess(!!request);
      if (permission !== 'granted') return { state: permission };
      var pending = (await Notes.getPending()).notifications || [];
      var extra = read(EXTRA, []).filter(function (x) { return x.at > Date.now() && (!request || x.key !== request.key); });
      if (request) {
        if (request.at <= Date.now()) return { state: 'late' };
        extra.push(request);
      }
      var list = plan(S, pending, extra);
      if (request && !list.some(function (x) { return x.key === request.key; })) return { state: 'unavailable' };
      var updates = list.filter(function (x) { return !x.keep; }).map(function (x) {
        return { id: idOf(x.key), title: x.title, body: x.body, extra: x.extra || { at: +x.at },
          schedule: { at: x.at, allowWhileIdle: true } };
      }).filter(function (x) {
        return !pending.some(function (n) { return n.id === x.id && n.title === x.title && n.body === x.body &&
          n.extra && n.extra.at === x.extra.at && n.extra.before === x.extra.before; });
      });
      if (updates.length) await Notes.schedule({ notifications: updates });
      if (request) {
        // The iOS plugin resolves schedule() before the OS completion
        // handler. Check the returned time too, in case an old id survived.
        var found = false;
        for (var attempt = 0; attempt < 3 && !found; attempt++) {
          if (attempt) await new Promise(function (resolve) { setTimeout(resolve, 125); });
          found = (await Notes.getPending()).notifications.some(function (n) {
            return n.id === idOf(request.key) && n.extra && n.extra.at === request.at;
          });
        }
        if (!found) return { state: 'unconfirmed' };
      }
      write(EXTRA, extra);
      var tz = S.loc.tz, now = Date.now();
      var due = read(CHECKS, []).filter(function (time) { return time <= now && dkey(time, tz) === dkey(now, tz); });
      list.forEach(function (x) { if (x.extra && x.extra.follow) due.push(+x.at); });
      write(CHECKS, due);
      var stale = pending.filter(function (n) { return !list.some(function (x) { return idOf(x.key) === n.id; }); });
      if (stale.length) await Notes.cancel({ notifications: stale.map(function (n) { return { id: n.id }; }) });
      return { state: 'scheduled', at: request && request.at };
    }).catch(function () { return { state: 'unconfirmed' }; });
    return queue;
  }
  function requestReminder(d) {
    var lead = d.lead || 10, at = +new Date(d.start) - lead * 60000;
    return reschedule({ key: d.id, at: at, start: +new Date(d.start), end: d.oneOff ? null : sessionEnd(d.start, d.minutes, d.end), label: d.title, want: d.oneOff ? null : d.want,
      title: d.title + ' in ' + leadText(lead), body: reminderBody(d.word, d.reason, d.start, d.tz, d.step) });
  }
  async function addEvent(d) {
    try {
      if (!(await askCal())) return { state: 'denied' };
      var start = +new Date(d.start), end = d.allDay ? +new Date(d.end) : start + (d.mins || 30) * 60000;
      var event = await Cal.createEvent({ title: d.title, startDate: start, endDate: end, isAllDay: !!d.allDay,
        description: d.notes || '(Astrowaves)', alerts: d.lead ? [-d.lead] : [], commit: true });
      return { state: event && event.id ? 'added' : 'unconfirmed' };
    } catch (e) { return { state: 'unconfirmed' }; }
  }

  var calOk = null;
  function askCal() {
    if (calOk !== null) return Promise.resolve(calOk);
    return Cal.requestFullCalendarAccess().then(function (r) { calOk = r.result === 'granted'; return calOk; }, function () { calOk = false; return false; });
  }
  // Keep the current snapshot in memory. A previous version cached
  // event names and account labels across launches and permission changes.
  try {
    localStorage.removeItem('aw-native-busy');
    localStorage.removeItem('aw-native-cal');
  } catch (e) {}
  var calendar = null, busy = [], revision = 0, selection = null;
  function calendarKey(S) {
    if (!S || !S.onboarded || S.calSkip) return 'off';
    return Array.isArray(S.calIds) ? JSON.stringify(S.calIds) : 'default';
  }
  function usesCalendar(S) {
    return calendar && calendar.state === 'on' && calendarKey(S) === selection;
  }
  async function loadBusy() {
    var seq = ++revision, S = read(KEY, null), key = calendarKey(S);
    function current() { return seq === revision && key === calendarKey(read(KEY, null)); }
    function apply(status, events) {
      if (!current()) return;
      var changed = key !== selection || status || calendar;
      selection = key; calendar = status; busy = events;
      if (changed && window.AW && window.AW.setCalendar) window.AW.setCalendar(calendar, busy);
      reschedule();
    }
    if (key === 'off') { apply(null, []); return; }
    var cals = [], chosen = [];
    try {
      if (!(await askCal())) { apply({ state: 'off' }, []); return; }
      if (!current()) return;
      var list = await Cal.listCalendars();
      if (!current()) return;
      cals = list.result.map(function (c) {
        return { id: c.id, title: c.title || 'Calendar', source: (c.source && c.source.title) || '' };
      });
      chosen = cals.filter(function (c) {
        if (Array.isArray(S.calIds)) return S.calIds.indexOf(c.id) >= 0;
        return !/birthday|holiday|siri|found in/i.test(c.title + ' ' + c.source);
      });
      var ids = chosen.map(function (c) { return c.id; });
      var missing = (S.calIds || []).some(function (id) { return ids.indexOf(id) < 0; });
      var status = { state: missing ? 'missing' : 'on', calendars: cals, selected: ids, sources: [] };
      chosen.forEach(function (c) {
        var n = c.source || c.title;
        if (n && status.sources.indexOf(n) < 0) status.sources.push(n);
      });
      if (missing || !ids.length) { apply(status, []); return; }
      // The installed EventKit plugin accepts a date range only. Filter
      // on the device before retaining an event or passing it to the plan.
      var results = await Cal.listEventsInRange({ from: Date.now() - 3600e3, to: Date.now() + 9 * 864e5 });
      if (!current()) return;
      var events = results.result.filter(function (e) {
        return ids.indexOf(e.calendarId) >= 0 && String(e.description || '').indexOf('(Astrowaves)') < 0;
      }).map(function (e) {
        if (!Number.isFinite(e.startDate) || !Number.isFinite(e.endDate)) throw Error('Missing event time');
        var b = { title: e.title || 'Busy', start: new Date(e.startDate).toISOString(), end: new Date(e.endDate).toISOString() };
        if (e.availability === 1 || e.availability === 2) b.free = true;
        return b;
      });
      apply(status, events);
    } catch (e) {
      apply({ state: 'error', calendars: cals, selected: chosen.map(function (c) { return c.id; }) }, []);
    }
  }

  // Run after any in-flight schedule so a completed request cannot
  // repopulate the queue. This only touches Astrowaves notifications.
  function clearReminders() {
    revision++; selection = null; calendar = null; busy = []; calOk = null;
    queue = queue.then(async function () {
      localStorage.removeItem(EXTRA);
      localStorage.removeItem(CHECKS);
      var pending = (await Notes.getPending()).notifications;
      if (pending.length) await Notes.cancel({ notifications: pending.map(function (n) { return { id: n.id }; }) });
      await Notes.removeAllDeliveredNotifications();
      for (var attempt = 0; attempt < 3; attempt++) {
        if (attempt) await new Promise(function (resolve) { setTimeout(resolve, 125); });
        if (!(await Notes.getPending()).notifications.length) return true;
      }
      return false;
    }).catch(function () { return false; });
    return queue;
  }
  window.AW_HOST = {
    native: true,
    requestReminder: requestReminder,
    clearReminders: clearReminders,
    onCheckIn: function (open) {
      Notes.addListener('localNotificationActionPerformed', function (event) {
        var extra = event.notification && event.notification.extra;
        if (event.actionId === 'tap' && extra && typeof extra.follow === 'string') open(extra.follow);
      }).catch(function () { console.log('Astrowaves could not listen for notification taps'); });
    },
    addEvent: addEvent,
    allowReminders: function () { return noteAccess(true).catch(function () { return 'unconfirmed'; }); },
    base: 'https://compass.day',
    refreshCalendar: function () { calOk = null; loadBusy(); },
    post: function (a, d) {
      if (a === 'save') {
        if (d && d.onboarded) {
          if (selection !== calendarKey(d)) loadBusy();
          else reschedule();
        }
        return;
      }
      // iOS never asks twice: once calendar access is declined, the only way back is the app's page in Settings.
      if (a === 'settings') { Launcher.openUrl({ url: 'app-settings:' }).catch(function (e) { console.log('Astrowaves settings: ' + e); }); return; }
      if (a === 'export') { Share.share({ title: 'My Astrowaves record', text: d.text }).catch(function () {}); return; }
    }
  };

  // Keep reminders fresh: whenever the app comes back to the front, plan again and refresh busy times.
  App.addListener('appStateChange', function (s) { if (s.isActive) { calOk = null; loadBusy(); } });
  window.addEventListener('load', function () { setTimeout(function () { var S = read(KEY, null); if (S && S.onboarded) loadBusy(); }, 800); });
})();
