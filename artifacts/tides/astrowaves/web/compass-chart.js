// A one-time, user-requested copy of the active Compass chart. Only the
// fields required to reproduce the birth instant are kept in Astrowaves.
// A historical offset may be fractional. Today's zone is irrelevant.
function compassBirth(data, now) {
  const date = data?.birthDate, rawTime = data?.timeKnown === false ? '' : data?.birthTime;
  // Older profiles can have a one-digit hour or an explicit zero seconds field.
  const time = typeof rawTime === 'string' && /^\d{1,2}:\d\d(?::00)?$/.test(rawTime)
    ? rawTime.split(':').slice(0,2).join(':').padStart(5,'0') : rawTime;
  const offset = data?.utcOffset;
  if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) ||
      typeof time !== 'string' || (!time && data.timeKnown !== false) ||
      (time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) ||
      !Number.isFinite(offset) || offset < -14 || offset > 14) return null;
  const wall = date + 'T' + (time || '12:00') + ':00.000Z';
  const ms = Date.parse(wall);
  if (!Number.isFinite(ms) || new Date(ms).toISOString() !== wall || +date.slice(0,4) < 1000) return null;
  const utc = ms - Math.round(offset * 60) * 60000;
  if (utc > now) return null;
  return {date, time, offset, city: typeof data.birthPlace === 'string' ? data.birthPlace.slice(0,200) : null,
    utc:new Date(utc).toISOString()};
}
function offsetLabel(offset) {
  const n = Math.abs(Math.round(offset * 60));
  return 'UTC' + (offset < 0 ? '−' : '+') + Math.floor(n/60) + ':' + String(n%60).padStart(2,'0');
}
async function readCompassBirth(owner) {
  const token = localStorage.getItem('obs_session_token');
  if (!owner || !token || owner !== compassOwner()) return {error:'session'};
  const response = await fetch('/api/natal-chart', {
    method:'GET', mode:'same-origin', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer',
    headers:{'x-tester-id':owner,'x-session-token':token}
  });
  if (response.status === 404) return {error:'empty'};
  if (response.status === 401 || response.status === 403) return {error:'session'};
  if (!response.ok) return {error:'offline'};
  const birth = compassBirth(await response.json(),Date.now());
  if (compassOwner() !== owner || localStorage.getItem('obs_session_token') !== token) return {error:'session'};
  return birth ? {birth} : {error:'invalid'};
}
