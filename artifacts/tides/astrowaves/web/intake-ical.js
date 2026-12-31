// Mozilla's ical.js handles folding, escaped fields, embedded time zones,
// recurrence sets and excluded dates. Only merged intervals leave the worker.
import ICAL from 'ical.js';

function merge(blocks){
  const out=[];
  for(const {start,end} of blocks.sort((a,b)=>a.start-b.start)){
    const last=out.at(-1);
    if(last && start<=last.end)last.end=Math.max(last.end,end);
    else out.push({start,end});
  }
  return out;
}

// Calendar exports often omit VTIMEZONE for an IANA zone. In that case
// interpret the wall time in that zone, never the browser's default zone.
function clock(){
  const clocks=new Map();
  return (value,zone)=>{
    if(!value)throw Error('Missing event time');
    if(!value.isDate && value.zone && value.zone!==ICAL.Timezone.localTimezone){
      return value.toUnixTime()*1000;
    }
    if(!clocks.has(zone)){
      clocks.set(zone,new Intl.DateTimeFormat('en-US',{timeZone:zone,hourCycle:'h23',
        year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}));
    }
    const target=Date.UTC(value.year,value.month-1,value.day,value.hour,value.minute,value.second);
    let at=target;
    for(let i=0;i<4;i++){
      const v=Object.fromEntries(clocks.get(zone).formatToParts(at).map(p=>[p.type,p.value]));
      const delta=target-Date.UTC(+v.year,+v.month-1,+v.day,+v.hour,+v.minute,+v.second);
      if(!delta)return at;
      at+=delta;
    }
    throw Error('Unresolved wall time');
  };
}

export function readCalendar(source,zone,bounds,checkedAt){
  if(!/^\s*BEGIN:VCALENDAR\s*[\r\n]/i.test(source) || !/[\r\n]END:VCALENDAR\s*$/i.test(source))throw Error('Invalid calendar');
  const root=new ICAL.Component(ICAL.parse(source.trim()));
  if(root.name!=='vcalendar' || !root.hasProperty('version'))throw Error('Missing calendar');
  const from=bounds[0], until=bounds[7], at=clock();
  const fallback=root.getFirstPropertyValue('x-wr-timezone') || zone;
  const timed=[], holds=[], overrides=new Set();
  let left=50000;
  const include=(start,end,allDay)=>{
    if(!Number.isFinite(start) || !Number.isFinite(end) || start>end)throw Error('Invalid interval');
    const s=Math.max(from,start),e=Math.min(until,end);
    if(s<e)(allDay?holds:timed).push({start:s,end:e});
  };
  const events=root.getAllSubcomponents('vevent');
  const intervals=root.getAllSubcomponents('vfreebusy');
  if(!events.length && !intervals.length)throw Error('No calendar data');
  const tzid=(el,field)=>el.getFirstProperty(field)?.getParameter('tzid');
  // Detached exceptions can move into the week from outside it. Remove
  // the original instant for that UID and consider the moved event itself.
  for(const el of events){
    const id=el.getFirstProperty('recurrence-id');
    if(!id)continue;
    if(id.getParameter('range'))throw Error('Unsupported recurrence range');
    const t=at(id.getFirstValue(),tzid(el,'recurrence-id')||fallback);
    overrides.add(JSON.stringify([el.getFirstPropertyValue('uid'),t]));
  }
  for(const el of events){
    const prop=k=>String(el.getFirstPropertyValue(k)||'').toUpperCase();
    if(prop('status')==='CANCELLED' || prop('transp')==='TRANSPARENT' ||
       prop('x-microsoft-cdo-busystatus')==='FREE')continue;
    const event=new ICAL.Event(el,{exceptions:[]});
    const startZone=tzid(el,'dtstart')||fallback;
    const endZone=tzid(el,'dtend')||startZone;
    if(!event.startDate || event.startDate.isDate!==event.endDate.isDate)throw Error('Incomplete event');
    // Outlook can mark a midnight-to-midnight appointment explicitly.
    // Duration alone cannot distinguish an all-day event from a shift.
    const allDay=event.startDate.isDate || prop('x-microsoft-cdo-alldayevent')==='TRUE';
    if(!event.isRecurring()){
      include(at(event.startDate,startZone),at(event.endDate,endZone),allDay);
      continue;
    }
    const it=event.iterator();
    for(let occurrence=it.next();occurrence;occurrence=it.next()){
      if(--left<0)throw Error('Too many occurrences');
      const start=at(occurrence,startZone);
      if(start>=until)break;
      if(overrides.has(JSON.stringify([event.uid,start])))continue;
      const {endDate}=event.getOccurrenceDetails(occurrence);
      include(start,at(endDate,endZone),allDay);
    }
  }
  for(const group of intervals){
    for(const prop of group.getAllProperties('freebusy')){
      if(String(prop.getParameter('fbtype')).toUpperCase()==='FREE')continue;
      for(const period of prop.getValues())include(at(period.start,zone),at(period.getEnd(),zone),false);
    }
  }
  const all=merge(holds);
  const days=bounds.slice(0,7).filter((s,i)=>all.some(b=>b.start<=s&&b.end>=bounds[i+1])).length;
  return {outcome:'checked',from,until,checkedAt,days,timed:merge(timed),including:merge(timed.concat(all))};
}
