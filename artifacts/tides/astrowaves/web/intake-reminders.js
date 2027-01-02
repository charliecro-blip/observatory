// A wave is one request for this browser. The /waves/ worker has its own
// subscription and never enables Compass's recurring notifications.
function createIntakeReminders(calendar,changed){
  const storage='astrowaves-alerts-v1', root='/waves/reminders/';
  const path='/api/waves/reminders';
  const byId=new Map();
  const capable=()=>!!(calendar.owner() && window.isSecureContext && window.caches &&
    navigator.serviceWorker && window.PushManager && window.crypto?.randomUUID &&
    window.Notification && window.Notification.permission!=='denied');
  const mine=r=>r.owner===calendar.owner() && r.start-r.lead*60000>Date.now();
  const list=()=>[...byId.values()].filter(mine).sort((a,b)=>a.start-b.start);
  const existing=(start,label)=>list().find(r=>r.start===+start && r.label===label);
  const same=session=>{
    const current=calendar.credentials();
    return session && current?.owner===session.owner && current.token===session.token;
  };
  async function request(session,method,id='',payload){
    if(!same(session))throw Error('session');
    const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),12000);
    try{
      const response=await fetch(path+id,{
        method,signal:abort.signal,cache:'no-store',mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer',
        headers:{'x-tester-id':session.owner,'x-session-token':session.token,'content-type':'application/json'},
        body:payload?JSON.stringify(payload):undefined
      });
      if(!same(session))throw Error('session');
      return response;
    } finally {clearTimeout(timer)}
  }
  async function load(){
    const session=calendar.credentials();
    if(!session || !window.caches || !await window.caches.has(storage))return;
    const cache=await window.caches.open(storage);
    const saved=[];
    for(const key of await cache.keys()){
      const r=await (await cache.match(key))?.json();
      if(!r || r.start+60000<=Date.now()){await cache.delete(key);continue}
      if(mine(r))saved.push(r);
    }
    if(!saved.length)return;
    const response=await request(session,'GET');
    if(!response.ok)return;
    const {ids}=await response.json();
    if(!same(session)||!Array.isArray(ids))return;
    for(const r of saved){
      if(ids.includes(r.id))byId.set(r.id,r);
      else await cache.delete(root+r.id);
    }
    changed();
  }
  // Registration.ready can refer to Compass's worker for the root scope
  // on the first visit. Wait for this registration's own active instance.
  async function device(){
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000);
    let publicKey;
    try {
      const key=await fetch('/api/push/vapid-key',{cache:'no-store',mode:'same-origin',redirect:'error',signal:abort.signal});
      if(!key.ok)throw Error('device');
      publicKey=(await key.json()).publicKey;
    } finally {clearTimeout(timer)}
    const reg=await navigator.serviceWorker.register('/waves/reminder-worker.js',
      {scope:'/waves/',updateViaCache:'none'});
    if(!reg.active){
      const worker=reg.installing||reg.waiting;
      if(!worker)throw Error('device');
      await new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>finish(false),10000);
        const check=()=>{
          if(worker.state==='activated')finish(true);
          else if(worker.state==='redundant')finish(false);
        };
        function finish(ok){
          clearTimeout(timeout);worker.removeEventListener('statechange',check);
          if(ok)resolve();else reject(Error('device'));
        }
        worker.addEventListener('statechange',check);check();
      });
    }
    const subscription=await reg.pushManager.getSubscription() ||
      await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
    const {endpoint,keys}=subscription.toJSON();
    return {endpoint,keys};
  }
  async function schedule({start,label,lead},valid){
    const session=calendar.credentials();
    if(!capable()||!session)throw Error('device');
    // Request permission directly inside the Set reminder click, never
    // while rendering a preview, opening a sheet or choosing an activity.
    const notifications=window.Notification;
    if(notifications.permission!=='granted' && await notifications.requestPermission()!=='granted')throw Error('denied');
    const subscription=await device();
    const cache=await window.caches.open(storage);
    if(!same(session)||!valid() || start-lead*60000<=Date.now())throw Error('expired');
    const r={id:window.crypto.randomUUID(),owner:session.owner,start,label,lead};
    await cache.put(root+r.id,new Response(JSON.stringify(r)));
    let response;
    try {
      response=await request(session,'PUT','/'+r.id,{start,lead,subscription});
    } catch {
      // If the reply was lost, check whether the save went through. An
      // ambiguous result is still cancelable, never a second automatic send.
      const check=await request(session,'GET').catch(()=>null);
      const data=check?.ok?await check.json().catch(()=>null):null;
      if(!data?.ids){
        r.unconfirmed=true;
        byId.set(r.id,r);
        changed();
        return r;
      }
      response={ok:data.ids.includes(r.id)};
    }
    if(!response.ok){
      await cache.delete(root+r.id);
      throw Error(response.status===429?'full':'device');
    }
    byId.set(r.id,r);
    changed();
    return r;
  }
  async function cancel(id){
    const record=byId.get(id);
    if(!record || !mine(record))throw Error('expired');
    const response=await request(calendar.credentials(),'DELETE','/'+id);
    if(!response.ok && response.status!==404)throw Error('cancel');
    byId.delete(id);
    await window.caches.open(storage).then(cache=>cache.delete(root+id)).catch(()=>{});
    changed();
    return response.ok;
  }
  navigator.serviceWorker?.addEventListener('message',event=>{
    if(byId.delete(event.data?.waveDelivered))changed();
  });
  return {load,capable,schedule,existing,cancel,list};
}
