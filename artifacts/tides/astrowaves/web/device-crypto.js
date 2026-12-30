// Web Crypto only. The record key stays on the linked devices. The number
// entered on the phone finds an invitation, never derives a decryption key.
function waveDeviceKeys(provider) {
  const subtle = provider.subtle;
  const encode = data => {
    let str = '';
    for (let i=0; i<data.length; i+=16384) str += String.fromCharCode(...data.subarray(i,i+16384));
    return btoa(str).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  };
  const decode = str => Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));
  const utf = s => new TextEncoder().encode(s);
  const bytes = n => provider.getRandomValues(new Uint8Array(n));
  const rawKey = s => subtle.importKey('raw',decode(s),'AES-GCM',false,['encrypt','decrypt']);
  const seal = async (key,tag,value) => {
    const iv = bytes(12);
    const encrypted = await subtle.encrypt({name:'AES-GCM',iv,additionalData:utf(tag)},key,utf(JSON.stringify(value)));
    const out = new Uint8Array(iv.length + encrypted.byteLength);
    out.set(iv); out.set(new Uint8Array(encrypted),iv.length);
    return encode(out);
  };
  const open = async (key,tag,box) => {
    const blob = decode(box);
    const plain = await subtle.decrypt({name:'AES-GCM',iv:blob.slice(0,12),additionalData:utf(tag)},key,blob.slice(12));
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain));
  };
  const tag = (id,rev) => 'astrowaves/record/v1/' + id + '/' + rev;
  const fresh = () => ({id:provider.randomUUID(),key:encode(bytes(32)),token:'awd_'+encode(bytes(32))});
  async function offer() {
    const keys = await subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveBits']);
    return {privateKey:keys.privateKey,publicKey:encode(new Uint8Array(await subtle.exportKey('raw',keys.publicKey)))};
  }
  async function handshake(local,peer,id,recordId) {
    const remote = await subtle.importKey('raw',decode(peer),{name:'ECDH',namedCurve:'P-256'},false,[]);
    const material = await subtle.deriveBits({name:'ECDH',public:remote},local.privateKey,256);
    const base = await subtle.importKey('raw',material,'HKDF',false,['deriveKey','deriveBits']);
    const context = 'astrowaves/pair/v1/' + id + '/' + recordId;
    const params = info => ({name:'HKDF',hash:'SHA-256',salt:utf(context),info:utf(info)});
    const transport = await subtle.deriveKey(params('record-key'),base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    const code = await subtle.deriveBits(params('match'),base,32);
    return {
      match:String(new DataView(code).getUint32(0)%1000000).padStart(6,'0'),
      wrap:key => seal(transport,context,key),
      unwrap:box => open(transport,context,box)
    };
  }
  return {fresh,offer,handshake,
    encrypt:async (link,revision,data) => seal(await rawKey(link.key),tag(link.id,revision),data),
    decrypt:async (link,revision,box) => open(await rawKey(link.key),tag(link.id,revision),box)
  };
}
