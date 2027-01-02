// Share the selected session only when the person chooses a destination.
// Calendar descriptions never inherit a wave's chart or its explanation.
function waveGoogleDraft({label,start,minutes,zone}){
  const params=new URLSearchParams({action:'TEMPLATE',text:label,
    dates:icsStamp(start)+'/'+icsStamp(start+minutes*60000),stz:zone,etz:zone});
  return 'https://calendar.google.com/calendar/r/eventedit?'+params;
}

function waveDuration(minutes){
  return minutes%60 ? minutes+' min' : minutes===60?'1 hour':minutes/60+' hours';
}

function waveCalendarFile({label,start,minutes,want},lead=null){
  const reminder=lead!==null;
  const title=icsText(label);
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Astrowaves//EN','BEGIN:VEVENT',
    'UID:'+(reminder?'reminder':'event')+'-'+want.replace(/[^a-z0-9-]/gi,'')+'-'+start+'@astrowaves',
    'DTSTAMP:'+icsStamp(new Date()),'DTSTART:'+icsStamp(start),
    'DTEND:'+icsStamp(start+(reminder?1:minutes)*60000),'SUMMARY:'+title,
    'TRANSP:'+(reminder?'TRANSPARENT':'OPAQUE')];
  if(reminder)lines.push('BEGIN:VALARM','TRIGGER:'+(lead?'-PT'+lead+'M':'PT0S'),
    'ACTION:DISPLAY','DESCRIPTION:'+title,'END:VALARM');
  lines.push('END:VEVENT','END:VCALENDAR');
  // Fold long custom names at UTF-8 character boundaries, including the
  // leading space on a continuation line in the 75-octet limit.
  const encoder=new TextEncoder();
  return lines.map(line=>{
    let out='',length=0;
    for(const c of line){
      const size=encoder.encode(c).length;
      if(length+size>75){out+='\r\n ';length=1}
      out+=c;length+=size;
    }
    return out;
  }).join('\r\n')+'\r\n';
}

function createWaveActions({art,$,calendar,current,refresh,busyFor}){
  const reminders=createIntakeReminders(calendar,update);
  const leads=[0,5,10,15,30,60];
  const icon=d=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const bell=icon('M6 10a6 6 0 0 1 12 0c0 5 2 5 2 7H4c0-2 2-2 2-7ZM10 20q2 2 4 0M12 2v2');
  const date=icon('M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM3 10h18M8 3v4m8-4v4M9 15h6m-3-3v6');
  const status=message=>{if($('wa-status'))$('wa-status').textContent=message};
  const day=start=>parts(start,{weekday:'short',month:'short',day:'numeric'});
  const stamp=start=>esc(day(start)+' · '+tm(start));
  const name=w=>goalName(w.goal.mine);
  const minutesLeft=start=>leads.filter(n=>start-n*60000>Date.now());
  let choice=null;
  let submitting=false;
  function buttons(){
    const w=current();
    if(!w)return '';
    const saved=reminders.existing(w.start,name(w));
    return `<button type="button" data-fv="remind" aria-haspopup="dialog">
        ${saved?art.check:bell} ${saved?(saved.unconfirmed?'Check reminder':'Reminder set'):'Remind me'}</button>
      <button type="button" data-fv="calendar" aria-haspopup="dialog">${date} Add to calendar</button>`;
  }
  function manageLink(){
    return `<div id="wa-manage" ${reminders.list().length?'':'hidden'}>
      <button class="fv-link" type="button" data-wa="manage" aria-haspopup="dialog">My reminders</button></div>`;
  }
  function update(){
    const bar=$('fv-practical');
    if(bar && current())bar.innerHTML=buttons();
    if($('wa-manage'))$('wa-manage').hidden=!reminders.list().length;
  }
  reminders.load().catch(()=>{});
  function fits(c,minutes=c.minutes){
    const end=c.start+minutes*60000;
    return Number.isInteger(minutes) && minutes>0 && minutes<=240 &&
      calendar.covers(c.start,end) && P.fitsSession(c.want,c.start,end,c.zone,S.wake,S.sleep) &&
      !busyFor(c.row.goal.mine).some(b=>!b.free && +b.start<end && +b.end>c.start);
  }
  function currentTime(c){
    if(!c||c.row!==current()||calendar.refresh()||calendar.paused()||calendar.revision()!==c.revision||
       c.start<=Date.now()||tz()!==c.zone){
      closeSheet();refresh();
      toast('Choose a time from the updated wave.');
      return false;
    }
    if(!fits(c)){
      const message='Choose a shorter session or a different time.';
      if($('wa-status'))status(message);else toast(message);
      return false;
    }
    return true;
  }
  function show(title,body){
    sheet(`<section class="fv wa-sheet"><h2>${title}</h2>${body}
      <p id="wa-status" role="status" class="small"></p></section>`);
  }
  function summary(c,end=false){
    return `<p class="wa-time"><strong>${esc(c.label)}</strong><br>${stamp(c.start)}${end?' – '+esc(tm(c.start+c.minutes*60000)):''}
      <span>${esc(c.city)}</span></p>`;
  }
  function event(c){
    const lengths=[...new Set([15,20,30,45,60,90,120,180,c.minutes])].sort((a,b)=>a-b);
    const options=lengths.map(n=>`<option value="${n}" ${n===c.minutes?'selected':''} ${fits(c,n)?'':'disabled'}>${esc(waveDuration(n))}</option>`).join('');
    show('Add to calendar',`<div id="wa-summary">${summary(c,true)}</div>
      <label for="wa-duration">Duration</label>
      <select id="wa-duration">${options}</select>
      <a class="wa-primary" data-wa="google" href="${esc(waveGoogleDraft(c))}" target="_blank" rel="noopener noreferrer">Open Google Calendar ${art.arrow}</a>
      <p class="small">Review the event in Google Calendar and choose Save.</p>
      <button class="fv-link" type="button" data-wa="file">Download calendar file</button>
      <p class="small">Open the file in Apple Calendar, Outlook or another calendar app to add it.</p>
      <button class="fv-link" type="button" data-wa="compass">Review in Compass ${art.arrow}</button>`);
  }
  function reminder(c,reason=''){
    const saved=reminders.existing(c.start,c.label);
    if(saved){
      show(saved.unconfirmed?'Check reminder':'Reminder set',summary(c)+cancelRow(saved,false));
      return;
    }
    const available=minutesLeft(c.start);
    const lead=available.includes(c.lead)?c.lead:available.filter(n=>n<=10).at(-1);
    if(lead===undefined){currentTime(c);return}
    c.lead=lead;
    const here=reminders.capable() && !reason;
    const leadText=n=>!n?'At the start':n===60?'1 hour before':n+' minutes before';
    show('Remind me',summary(c)+`<label for="wa-lead">When</label>
      <select id="wa-lead">${available.map(n=>`<option value="${n}" ${n===lead?'selected':''}>${leadText(n)} · ${esc(tm(c.start-n*60000))}</option>`).join('')}</select>
      ${here?`<p class="small">Get one browser notification with the activity name and time, even after you leave setup.</p>
        <button type="button" class="fv-cta" data-wa="set">Set reminder</button>`:
        `<p class="small">${esc(reason||'Browser reminders aren’t available here.')} Open the file in your calendar to add a reminder that leaves you marked free.</p>
        <button type="button" class="fv-cta" data-wa="alarm">Download reminder</button>`}`);
  }
  function cancelRow(r,full){
    const when=r.unconfirmed?'We couldn’t confirm this reminder. You can still cancel it.':
      'One browser notification at '+tm(r.start-r.lead*60000)+'.';
    return `<div class="wa-item">${full?`<strong>${esc(r.label)}</strong><div>${stamp(r.start)}</div>`:''}
      <p class="small">${esc(when)}</p>
      <button type="button" class="fv-link" data-wa="cancel" data-id="${esc(r.id)}">Cancel reminder</button></div>`;
  }
  function manage(){
    choice=null;
    const all=reminders.list();
    if(!all.length){closeSheet();update();return}
    show('My reminders',all.map(r=>cancelRow(r,true)).join(''));
  }
  function open(kind){
    const row=current();
    if(!row)return;
    choice={row,label:name(row),want:row.goal.want,start:+row.start,minutes:row.goal.dur,
      revision:calendar.revision(),zone:tz(),city:S.loc.city};
    if(!currentTime(choice))return;
    if(kind==='remind')reminder(choice);
    else event(choice);
  }
  function download(c,lead){
    const blob=new Blob([waveCalendarFile(c,lead)],{type:'text/calendar;charset=utf-8'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);link.download=lead===null?'astrowaves.ics':'astrowaves-reminder.ics';
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    status('Open the downloaded file in your calendar to finish.');
  }
  async function send(c,button){
    if(submitting)return;
    submitting=true;button.disabled=true;
    if($('wa-lead'))$('wa-lead').disabled=true;
    status('Setting your reminder…');
    try {
      const saved=await reminders.schedule(c,()=>button.isConnected && c===choice && currentTime(c));
      if(button.isConnected && c===choice)reminder(c);
      else toast(saved.unconfirmed?'Check My reminders to see whether it was saved.':'Reminder set for '+tm(saved.start-saved.lead*60000)+'.');
    } catch(error){
      if(!button.isConnected || c!==choice)return;
      if(error.message==='expired'){reminder(c);status('Choose a reminder time that’s still ahead.');return}
      const why=error.message==='denied'?'Notifications are off for this browser.':
        error.message==='full'?'You have 21 reminders pending.':'We couldn’t set a browser reminder.';
      reminder(c,why);
    } finally {submitting=false}
  }
  async function cancel(button){
    button.disabled=true;
    try {
      const canceled=await reminders.cancel(button.dataset.id);
      if(button.isConnected){
        if(!choice && reminders.list().length)manage();
        else closeSheet();
      }
      toast(canceled?'Reminder canceled.':'This reminder is no longer pending.');
    } catch {
      if(button.isConnected){button.disabled=false;status('We couldn’t cancel the reminder. Try again.')}
    }
  }
  document.addEventListener('change',e=>{
    if(!choice)return;
    if(e.target.id==='wa-lead')choice.lead=+e.target.value;
    if(e.target.id!=='wa-duration')return;
    choice.minutes=+e.target.value;
    if(!currentTime(choice))return;
    $('wa-summary').innerHTML=summary(choice,true);
    layer.querySelector('[data-wa="google"]').href=waveGoogleDraft(choice);
  });
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-wa]');
    if(!button)return;
    const action=button.dataset.wa, c=choice;
    if(action==='manage'){manage();return}
    if(action==='cancel'){cancel(button);return}
    if(!currentTime(c)){e.preventDefault();return}
    if(action==='set'||action==='alarm'){
      if(!minutesLeft(c.start).includes(c.lead)){reminder(c);status('Choose a reminder time that’s still ahead.');return}
      if(action==='set')send(c,button);
      else download(c,c.lead);
    }
    if(action==='google')calendar.openedDraft();
    if(action==='file')download(c,null);
    if(action==='compass'){
      const w=c.row.id?c.row:{...c.row,id:'find:'+c.want+':'+c.start,oneOff:true};
      goToCompass(w,c.minutes,c.start);
    }
  });
  return {buttons,manageLink,open};
}
