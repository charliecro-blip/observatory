// No localStorage or DOM here. Drive the very same protocol with two
// independent clients in the scratch tests. A failed request never discards
// the last local edit. Every write is conditional on the server revision.
function waveSyncProtocol(model,keys,api,local) {
  function check(link) {
    if (link.owner !== local.owner()) throw Error('account_changed');
    if (local.link()?.token !== link.token) throw Error('changed');
  }
  async function send(link,path,body={},signed=false) {
    check(link);
    const reply = await api(path,body,link.token,signed);
    check(link);
    return reply;
  }
  async function encrypt(link,revision,data) {
    const blob = await keys.encrypt(link,revision,data);
    if (blob.length > 1500000) throw Error('too_large');
    return blob;
  }
  async function create() {
    if (!local.owner()) throw Error('sign_in');
    if (local.link()) throw Error('changed');
    const link = {...keys.fresh(),base:model.project(local.state()),revision:0,owner:local.owner(),
      primary:true,starting:'create',kind:local.kind};
    // Reserve storage before the first upload, including the only key
    // able to decrypt it. A reload after a lost response can resume.
    local.saveLink(link);
    return sync();
  }
  async function register(link) {
    if (!link.starting) return;
    const creating = link.starting === 'create';
    try {
      if (creating) await send(link,'create',{id:link.id,kind:link.kind,payload:await encrypt(link,1,link.base)},true);
      else await send(link,'pair/finish',{id:link.starting});
    } catch (e) {
      if (!['already_exists','expired'].includes(e.message)) throw e;
      // The server may have committed before the connection dropped.
      try { await send(link,'read',{revision:0}); }
      catch (probe) {
        if (probe.message !== 'unlinked') throw probe;
        if (local.link()?.token === link.token) local.forget();
        throw e;
      }
    }
    check(link);
    link.revision = creating ? 1 : 0;
    delete link.starting;
    local.saveLink(link);
  }
  async function sync(resolution) {
    const link = local.link();
    if (!link) throw Error('unlinked');
    check(link);
    if (link.starting) await register(link);
    for (let attempt=0; attempt<4; attempt++) {
      const left = model.project(local.state());
      const reply = await send(link,'read',{revision:link.revision});
      if (reply.id !== link.id || !Number.isSafeInteger(reply.revision) || reply.revision < Math.max(1,link.revision)) throw Error('version');
      const rev = reply.revision;
      let remote;
      try {
        remote = rev===link.revision ? link.base : model.receive(await keys.decrypt(link,rev,reply.payload));
      } catch (_) { throw Error('unreadable'); }
      check(link);
      const stable = () => {
        const meta = local.link();
        return meta?.token === link.token && meta.revision === link.revision &&
          model.equal(left,model.project(local.state())) && !local.busy();
      };
      if (!stable()) throw Error('changed');
      if (rev===link.revision && model.equal(left,link.base) && !link.joining) return {revision:rev,changed:false};
      const valid = resolution && resolution.id===link.id && resolution.rev===rev && model.equal(resolution.left,left);
      const {data,conflicts} = model.merge(link.base,left,remote,valid ? resolution.choices : {});
      if (conflicts.length) return {conflicts,id:link.id,rev,left};
      let revision = rev;
      if (!model.equal(remote,data)) {
        const payload = await encrypt(link,rev+1,data);
        if (!stable()) throw Error('changed');
        try {
          const result = await send(link,'write',{revision:rev,payload});
          revision = result.revision;
          if (revision !== rev+1) throw Error('version');
        } catch (e) {
          if (e.message==='reread') { resolution = null; continue; }
          throw e;
        }
      }
      check(link);
      if (!stable()) throw Error('changed');
      const changed = !model.equal(left,data) || !!link.joining;
      // First apply the snapshot, then advance the base. Interrupted
      // between the two? The next three-way merge sees identical edits.
      if (changed) local.apply(data,link.joining);
      delete link.joining;
      local.saveLink({...link,base:data,revision});
      return {revision,changed};
    }
    throw Error('busy');
  }
  async function invite() {
    const link = local.link();
    if (!link?.primary) throw Error('sign_in');
    const pair = await keys.offer();
    const info = await send(link,'pair/open',{sender:pair.publicKey},true);
    return {...info,pair,link};
  }
  async function checkInvite(offer) {
    const {recipient,kind} = await send(offer.link,'pair/check',{id:offer.id});
    if (!recipient) return null;
    const handshake = await keys.handshake(offer.pair,recipient,offer.id,offer.link.id);
    return {recipient,kind,handshake};
  }
  async function approve(offer,peer) {
    const {link,id} = offer;
    return send(link,'pair/approve',{id,recipient:peer.recipient,wrapped:await peer.handshake.wrap(link.key)});
  }
  async function claim(code,where) {
    if (local.link()) throw Error('changed');
    const owner = local.owner(), pair = await keys.offer(), token = keys.fresh().token;
    // A signed-in browser must not silently merge one person's local
    // history with a different Compass profile. Guests pair by consent.
    const expected = owner ? (await api('account',{},null,true)).id : null;
    if (owner && !expected) throw Error('wrong_account');
    if (owner!==local.owner() || local.link()) throw Error('changed');
    const info = await api('pair/claim',{recipient:pair.publicKey,kind:local.kind,code,expected},token);
    if (owner && expected!==info.recordId) throw Error('wrong_account');
    const handshake = await keys.handshake(pair,info.sender,info.id,info.recordId);
    return {...info,owner,token,where,handshake};
  }
  async function wait(request) {
    const {wrapped} = await api('pair/wait',{id:request.id},request.token);
    if (!wrapped) return null;
    const key = await request.handshake.unwrap(wrapped);
    if (local.link() || request.owner!==local.owner()) throw Error('changed');
    return {id:request.recordId,key,token:request.token,starting:request.id,
      owner:request.owner,primary:!!request.owner,joining:request.where || true,revision:0,base:model.empty()};
  }
  async function accept(link) {
    if (local.link() || link.owner!==local.owner()) throw Error('changed');
    local.saveLink(link);
    return sync();
  }
  async function reconnect() {
    const link = local.link(), who = local.owner();
    if (!link || !who) throw Error('sign_in');
    const info = await api('account',{},null,true);
    if (info.id!==link.id) throw Error('wrong_account');
    const latest = local.link();
    if (latest?.token!==link.token || who!==local.owner()) throw Error('changed');
    local.saveLink({...latest,owner:who,primary:true});
    return sync();
  }
  return {create,sync,invite,checkInvite,approve,claim,wait,accept,reconnect,send,
    cancel:offer => send(offer.link,'pair/cancel',{id:offer.id}),
    account:() => api('account',{},null,true),
    erase:id => api('erase',{id},null,true)};
}
