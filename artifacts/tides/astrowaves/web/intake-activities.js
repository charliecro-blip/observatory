// Setup collects up to three different timing profiles. The regular app
// keys plans and history by want, even when an activity has a custom name.
function createIntakeActivities({state}) {
  const limit=3;
  const sources=new Map();
  let current='';
  const active=()=>S.goals.find(g=>g.want===current)||S.goals[0];
  const taken=want=>S.goals.find(g=>g.want===want);
  const full=()=>S.goals.length>=limit;
  const ideaFor=gl=>{
    const q=sources.get(gl?.want);
    return q && q.act===actOf(gl) ? q : null;
  };
  function select(want) {
    const gl=taken(want);
    if(!gl)return false;
    current=gl.want;
    return true;
  }
  function put(gl,idea=null,replace=false) {
    const other=taken(gl.want);
    if(other&&!replace)return 'You already have times for this activity under “'+goalName(other)+'”.';
    if(!other&&full())return 'Remove an activity to choose another.';
    if(other)S.goals[S.goals.indexOf(other)]=gl;
    else S.goals.push(gl);
    if(idea)sources.set(gl.want,idea);
    else sources.delete(gl.want);
    if(!taken(current))current=gl.want;
    state.baseline=null;
    save();
    return '';
  }
  function remove(want) {
    const gl=taken(want);
    if(!gl)return;
    S.goals.splice(S.goals.indexOf(gl),1);
    sources.delete(want);
    current=active()?.want||'';
    state.baseline=null;
    save();
  }
  function tray(){
    if(!S.goals.length)return '';
    return `<div class="fv-picks" role="group" aria-label="Your activities">${S.goals.map(gl=>
      `<button type="button" data-fv="remove" data-key="${esc(gl.want)}" aria-label="Remove ${esc(goalName(gl))}">
        <span>${esc(goalName(gl))}</span><span aria-hidden="true">×</span></button>`).join('')}</div>`;
  }
  const nextLabel=()=>S.goals.length>1?'See my waves':'See my wave';
  function heading(gl,graphic) {
    if(S.goals.length===1)return `<h1 class="fv-title">${graphic}<span>${esc(goalName(gl))}</span></h1>`;
    return `<h1 class="fv-sr">${esc(goalName(gl))}</h1>
      <div class="fv-switch" role="group" aria-label="Show waves for">${S.goals.map(g=>
        `<button type="button" data-fv="switch" data-key="${esc(g.want)}" aria-pressed="${gl.want===g.want}">${esc(goalName(g))}</button>`).join('')}</div>`;
  }
  return {active,select,taken,full,ideaFor,put,remove,tray,nextLabel,heading,forgetReasons:()=>sources.clear()};
}
