// This registration has no fetch handler. It handles only reminders
// explicitly requested in Astrowaves, independently of the Compass worker.
self.addEventListener('push',event=>{
  const data=event.data?.json();
  if(!data || !/^[a-f0-9-]{36}$/.test(data.id) || !Number.isSafeInteger(data.start))return;
  event.waitUntil(showWave(data));
});

async function showWave({id,start}){
  const key='/waves/reminders/'+id;
  const cache=await caches.open('astrowaves-alerts-v1').catch(()=>null);
  let saved;
  try {saved=await (await cache?.match(key))?.json()}catch{}
  if(start+60000>Date.now()){
    const label=saved?.id===id && saved?.start===start && saved.label || 'Your wave';
    const time=new Date(start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
    await self.registration.showNotification('Astrowaves',{
      body:label+' · '+time,icon:'/waves/icon-180.png',tag:'wave-'+id,timestamp:start
    });
  }
  await cache?.delete(key);
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of windows)if(new URL(client.url).pathname.startsWith('/waves/')){
    client.postMessage({waveDelivered:id});
  }
}

self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const page=windows.find(c=>new URL(c.url).pathname==='/waves/');
    return page?page.focus():self.clients.openWindow('/waves/');
  })());
});
