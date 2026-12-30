// Read the same stored goals, chart and timing evidence as the planner.
// Browsing a different activity here never edits a goal or reserves time.
function createYouReading() {
  const transits = personalTransits(Sky,P), A = createAlmanac(P,Sky);
  const sign = {
    Aries:['starting on impulse','How does it feel to begin as soon as you have the urge?'],
    Taurus:['comfort and a steady pace','Which familiar place or time helps you settle in?'],
    Gemini:['curiosity and variety','Would you enjoy two short sessions with a change of scene between them?'],
    Cancer:['familiar surroundings','What part of your daily routine could make this feel more at home?'],
    Leo:['expression and play','When do you enjoy letting someone else see this part of your day?'],
    Virgo:['small adjustments','Which detail made the biggest difference the last time you tried this?'],
    Libra:['exchange and balance','How does your pace change when you share the time with someone?'],
    Scorpio:['sustained attention','What would give you enough privacy to stay with this a little longer?'],
    Sagittarius:['exploration','What would you try if you took this somewhere new?'],
    Capricorn:['structure and practice','Where could you put a regular start and stop time on your calendar?'],
    Aquarius:['independence and experiment','What would you change about the usual way of doing this?'],
    Pisces:['imagination and sensitivity','How much unplanned time do you like on either side of this?']
  };
  const moving = {
    Sun:['What deserves attention','choosing what to put first'], Mercury:['A change of perspective','how you think and communicate'],
    Venus:['What feels good','pleasure and companionship'], Mars:['Where the effort goes','how you spend your energy'],
    Jupiter:['Room to grow','how much you want to take on'], Saturn:['A sustainable pace','the limits of your time'],
    Uranus:['A different approach','a break from routine'], Neptune:['Room to wander','imagination and rest'],
    Pluto:['What to let go of','deeply held habits']
  };
  const aspect = {
    0:['conjunction','a fresh starting point','in nearly the same place'],
    60:['sextile','a chance to try a variation','about a sixth of a circle apart'],
    90:['square','a reason to check how much you’re asking of yourself','about a quarter of a circle apart'],
    120:['trine','a cue to revisit something that’s worked before','about a third of a circle apart'],
    180:['opposition','an invitation to consider another perspective','on opposite sides of the circle']
  };
  let selected, picked, identity, view;
  const birthText = b => b.time ? 'At birth' : 'Noon estimate';
  const when = t => parts(new Date(t),{month:'short',day:'numeric'});
  const timed = () => !!S.birth?.time;
  const label = body => ['Sun','Moon'].includes(body) ? 'the '+body : body;
  const join = (a,b) => a===b ? a : a+' – '+b;
  function range(x) {
    if (!x.from && !x.until) return 'Ongoing';
    if (!x.from) return 'Through '+when(x.until);
    if (!x.until) return 'From '+when(x.from);
    return join(when(x.from),when(x.until));
  }
  function aspectText(x) {
    const names = ['Sun','Moon'].includes(x.body) ? 'The '+x.body : x.body;
    if (x.body===x.planet) {
      const where = 'its place in '+Sky.signOf(x.degree)+' when you were born.';
      if (!x.angle) return names+(x.now ? ' is returning to ' : ' will return to ')+where;
      const distance = {60:'about a sixth of a turn from ',90:'about a quarter turn from ',120:'about a third of a turn from ',180:'opposite '};
      return names+(x.now ? ' is ' : ' will be ')+distance[x.angle]+where;
    }
    const place = 'your '+x.planet+' in '+Sky.signOf(x.degree);
    if (!x.angle) return names+(x.now ? ' is passing over ' : ' will pass over ')+place+'.';
    return names+' and '+place+(x.now ? ' are ' : ' will be ')+aspect[x.angle][2]+'.';
  }
  function orbit(x) {
    // The inner mark is fixed at the birth degree. The outer mark moves
    // to the actual longitude for the time described, including at 0°.
    const point = (a,r) => [50+Math.cos(a*Math.PI/180)*r,50-Math.sin(a*Math.PI/180)*r].map(n=>+n.toFixed(2));
    const [a,b] = point(x.degree,24), [c,d] = point(x.longitude,39);
    const ticks = Array.from({length:12},(_,i)=>{
      const [p,q] = point(i*30,43), [r,s] = point(i*30,46);
      return `<path d="M${p} ${q} L${r} ${s}"/>`;
    }).join('');
    return `<svg aria-hidden="true" class="yr-orbit" viewBox="0 0 100 100">
      <g stroke="currentColor" stroke-width="1.3" fill="none"><g opacity=".45">${ticks}
      <circle cx="50" cy="50" r="39"/><circle cx="50" cy="50" r="24" stroke-dasharray="2 3"/></g>
      <path d="M${a} ${b} L50 50 L${c} ${d}" stroke-linecap="round"/></g>
      <circle cx="${a}" cy="${b}" r="4.8" fill="currentColor"/>
      <circle cx="${c}" cy="${d}" r="6" fill="var(--p-sun)" stroke="var(--surface)" stroke-width="1.6"/>
      <circle cx="50" cy="50" r="2" fill="currentColor"/></svg>`;
  }
  function degreeText(anchor) {
    const z = Sky.signOf(anchor.degree), [affinity,question] = sign[z];
    return `<p>In this reading, ${z} suggests ${affinity}. ${question}</p>`;
  }
  function personalWave(gl,a) {
    if (!S.loc || calendarPaused()) return '';
    const pg = plan()?.goals.find(item=>item.want===gl.want);
    const w = pg && ahead(pg).filter(w=>w.chartHits?.some(h=>h.planet===a.planet && h.role!=='also')
      && !dayStatus(gl,ymd(w.start))).sort((a,b)=>A.start(a)-A.start(b))[0];
    if (!w) return '';
    const dt = new Date(A.start(w));
    return `<button class="jr-link" data-act="wave" data-id="${esc(w.id)}">See ${a.planet} in a wave · ${esc(dayName(dt))} at ${esc(tm(dt))}</button>`;
  }
  function placements(gl,anchors) {
    const act = actOf(gl);
    return `<section class="yr-placements"><h2>Your birth chart</h2>${anchors.map((a,i)=>{
      const z = Sky.signOf(a.degree), link = WaveChart.connection(act,a.planet);
      return `<details class="yr-place" id="yr-${a.planet}"><summary><span>${g(a.planet)} ${a.planet} in ${z}</span><span class="small muted">${a.weight===anchors[0].weight ? 'Main link' : 'Also fits'}</span></summary>
        <p>${esc(link)}</p>${degreeText(a)}
        <p class="small muted">${birthText(S.birth)} · ${esc(Sky.dms(a.degree))}</p>${personalWave(gl,a)}</details>`;
    }).join('')}
      <details class="yr-method"><summary>How your chart affects timing</summary>
        <p>Astrowaves starts with the planets linked to “${esc(goalName(gl))}”. Your birth date, time and time zone give each one a position on the zodiac, the circle used to map the sky. The sign names a section of that circle.</p>
        <p>For this activity, ${anchors.length===1 ? label(anchors[0].planet)+' is the only link' : 'the activity weights are '+anchors.map(a=>a.planet+' × '+a.weight.toFixed(2)).join(', ')}. A higher weight gives that planet more influence when the other conditions are equal.</p>
        <p>As Earth turns, those positions cross the horizon or the top and base of the sky chart for ${esc(S.loc?.city || 'your current location')}. A nearby crossing can add weight to a time in Now or mark a wave in your day.</p>
        <p>The longer transits here give you something to try. They don’t add points to your waves. Your Almanac can help choose between close times if you turn on Use my timing.</p>
      </details></section>`;
  }
  function why(gl,x) {
    const [name,meaning,geometry] = aspect[x.angle];
    const exact = x.exact && timed() ? `<p>The angle reaches ${x.angle}° around ${esc(when(x.exact))} at ${esc(tm(new Date(x.exact)))} in ${esc(S.loc?.city || tz())}.</p>` : '';
    const article = x.angle===180 ? 'an' : 'a';
    return `<details class="yr-why"><summary>Why this reading?</summary>
      <p>${esc(WaveChart.connection(actOf(gl),x.planet))} ${x.body===x.planet ? 'This reading follows the same planet as it moves through the sky today.' : 'In this reading, '+label(x.body)+' represents '+moving[x.body][1]+'.'}</p>
      <p>A transit compares the moving sky with your birth chart. When the two positions are ${geometry}, the angle is called ${article} ${name}. Astrowaves reads it as ${meaning}.</p>
      <div class="yr-key"><div><i></i> Birth · ${x.planet} at ${esc(Sky.dms(x.degree))}</div>
      <div><i></i> ${x.now ? 'Now' : esc(when(x.at))} · ${x.body} at ${esc(Sky.dms(x.longitude))}</div></div>
      <p>The inner dot marks your birth position. The dates cover the time the moving planet on the outer ring stays ${x.angle===0 ? 'within '+x.orb+'° of that position' : x.angle===180 ? 'within '+x.orb+'° of the opposite point' : 'between '+(x.angle-x.orb)+'° and '+(x.angle+x.orb)+'° from it'}.</p>
      ${exact}</details>`;
  }
  function estimate() {
    if (timed()) return '';
    return '<p class="yr-estimate small muted">With no birth time, Astrowaves estimates the signs and dates at noon. This reading leaves out the Moon’s birth position because it changes quickly.</p>';
  }
  function reflection(gl) {
    const rows = A.recent(S.done,gl,tz(),Date.now()).filter(x=>x.answer);
    rows.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
    const x = rows[0];
    if (!x) return '';
    const stamp = new Date(x.at).toLocaleString('en-US',{timeZone:x.zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).replace(' AM',' am').replace(' PM',' pm');
    return `<div class="yr-last"><span>${esc(stamp)} · ${esc({yes:'You’d use this time again',no:'You’d try another time',maybe:'You weren’t sure about this time'}[x.answer])}</span>
      <button type="button" class="jr-link" data-act="jr-goal" data-v="${gl.want}">Open Almanac</button></div>`;
  }
  function daily(gl) {
    if (!S.onboarded || !S.loc || calendarPaused()) return '';
    const now = momentAt(new Date()).ranked.find(r=>r.want===gl.want);
    const match = now?.warn?.length ? 'Check timing' : now?.score>=4 ? 'Strong match' : now?.score>=2 ? 'Supportive' : 'Quiet timing';
    const pg = plan()?.goals.find(p=>p.want===gl.want);
    const pick = pg && pickFor(pg), w = pick?.w, dt = w && new Date(w.offered || w.at || w.start);
    const control = dt ? `<button type="button" data-act="wave" data-id="${esc(w.id)}"><span>${esc(dayName(dt))}’s wave</span><strong>${esc(tm(dt))} ↗</strong></button>` :
      `<button type="button" data-act="find-for" data-v="${gl.want}"><span>${esc(pick?.status?.label || 'Next wave')}</span><strong>Find a time ↗</strong></button>`;
    return `<div class="yr-daily"><button type="button" data-act="you-now" data-v="${gl.want}"><span>Now</span><strong>${match} ↗</strong></button>${control}</div>`;
  }
  function focus(gl,x,compact=false) {
    const act = actOf(gl);
    const prompt = activityPrompt(act,x.angle);
    return `<article class="yr-focus card">
      <div class="yr-top"><div><div class="eyebrow">${x.now ? 'Active now' : 'Coming up'}</div>
        <div class="yr-dates">${esc(range(x))}</div></div>${orbit(x)}</div>
      <h2>${esc(prompt || moving[x.body][0])}</h2>
      <p>${esc(aspectText(x))}</p>
      ${why(gl,x)}${compact || x.now || calendarPaused() ? '' :
        `<button class="yr-next" data-act="you-find" data-v="${esc(WaveSearch.iso(new Date(x.at),tz()))}">Find a time on ${esc(when(x.at))}<span aria-hidden="true">→</span></button>`}
    </article>`;
  }
  function quiet(gl,anchor) {
    return `<article class="yr-focus card"><div class="eyebrow">From your chart</div>
      <h2>${anchor.planet} in ${Sky.signOf(anchor.degree)}</h2>
      <p>${esc(WaveChart.connection(actOf(gl),anchor.planet))}</p>${degreeText(anchor)}
      <p class="small muted">No close transit stands out for this activity in the next 30 days.</p></article>`;
  }
  function switcher(goals,gl) {
    return `<div class="yr-switch"><label for="yr-activity">A reading for</label>
      <div class="yr-select"><span aria-hidden="true">${g(Object.keys(P.ACTS_PLANETS(actOf(gl)))[0])}</span>
        <span class="yr-name" aria-hidden="true">${esc(goalName(gl))}</span><select id="yr-activity">
        ${goals.map(item=>`<option value="${item.want}"${gl.want===item.want ? ' selected' : ''}>${esc(goalName(item))}</option>`).join('')}
        ${(plusOn() || goals.length<2) && goals.length<Object.keys(P.GOALS).length ? '<option value="add">Add an activity…</option>' : ''}
      </select></div></div>`;
  }
  function invitation(gl) {
    const why = gl ? `See which parts of your chart relate to “${esc(goalName(gl))}” and what’s coming up over the next month.` :
      'Your birth chart can help you find times for the activities you choose.';
    return `<p class="muted">${why}</p><p class="small muted">Use the place where you were born. You can add these details later in You, and they stay here unless you turn on sync.</p>`;
  }
  function first(gl) {
    if (!gl || !natal()) return '';
    const r = transits.read(natal(),actOf(gl),timed(),Date.now()), x = r.current[0] || r.upcoming[0];
    if (!r.anchors.length) return '';
    return `<section class="yr-first"><h2>From your birth chart</h2>
      ${x ? focus(gl,x,true) : quiet(gl,r.anchors[0])}${estimate()}</section>`;
  }
  function empty() {
    const hasChart = S.birth?.utc;
    if (!S.goals.length) return '<div class="card yr-empty"><h2>What would you like to make time for?</h2><p>Choose an activity to see how it connects with your chart.</p><button class="btn soft" data-act="addgoal">Add an activity</button></div>';
    const gl = S.goals.find(goal=>goal.want===selected) || S.goals[0];
    const start = switcher(S.goals,gl)+daily(gl);
    if (hasChart && S.chartPaused) return start+'<div class="card yr-empty"><h2>Chart timing is paused</h2><p>Your birth details are saved. You can still see times based on the sky over your city.</p><button class="btn soft" data-act="chart-timing">Resume chart timing</button></div>'+reflection(gl);
    const main = Object.keys(P.ACTS_PLANETS(actOf(gl)))[0];
    return start+`<section class="yr-empty card"><h2>How your chart fits in</h2>
      <p>${esc(WaveChart.connection(actOf(gl),main))} With a birth chart, you can see where ${label(main)} was when you were born and when other planets pass close to that position.</p>
      <button type="button" class="btn soft" data-act="jr-chart">Add a birth chart</button>${Journal.chartOptions(true)}</section>`+reflection(gl);
  }

  function alternatives(events,chosen) {
    const others = events.filter(x=>x!==chosen);
    if (!others.length) return '';
    return `<section class="yr-other"><h2>Other transits</h2>
      ${others.map(x=>`<button type="button" class="yr-link" data-act="you-pick" data-v="${events.indexOf(x)}">
        <span>${g(x.body)}</span><span><strong>${esc(moving[x.body][0])}</strong>
          <span class="small muted">${x.now ? 'Active now · ' : ''}${esc(range(x))} · ${x.body} and your ${x.planet}</span></span><span aria-hidden="true">↗</span></button>`).join('')}</section>`;
  }
  const identityOf = x => [x.body,x.planet,x.angle,Math.round((x.from || 0)/3600000)].join('/');
  function overview() {
    const n = natal(), goals = S.goals.filter(gl=>P.GOALS[gl.want]);
    if (!n || !goals.length) return empty();
    const stamp = JSON.stringify([S.onboardedAt,S.birth.utc,timed()]);
    if (identity!==stamp) { identity=stamp; picked=null; }
    const now = Date.now(), reports = new Map();
    const report = gl => {
      if (!reports.has(gl.want)) reports.set(gl.want,transits.read(n,actOf(gl),timed(),now));
      return reports.get(gl.want);
    };
    const gl = goals.find(g=>g.want===selected) || goals.find(g=>report(g).current.length) || goals[0];
    selected = gl.want;
    const data = report(gl), events = [...data.current,...data.upcoming];
    const chosen = events.find(x=>identityOf(x)===picked) || events[0];
    view = {gl,events};
    const another = goals.find(other=>other!==gl && report(other).current.some(x=>!chosen || identityOf(x)!==identityOf(chosen)));
    const also = another ? `<button class="yr-also" data-act="you-goal" data-v="${another.want}">
      <span class="small muted">Also active now</span><strong>${esc(goalName(another))} <span aria-hidden="true">↗</span></strong></button>` : '';
    return `<section class="yr-reading" aria-label="Your personal reading">${switcher(goals,gl)}${daily(gl)}
      ${!data.anchors.length ? '<p>Add a birth time to see the Moon’s place in this reading.</p>' :
        chosen ? focus(gl,chosen) : quiet(gl,data.anchors[0])}${estimate()}
      ${reflection(gl)}
      ${typeof firstVisit !== 'undefined' && firstVisit ? firstVisit.returnIdeas() : ''}${also}${placements(gl,data.anchors)}${alternatives(events,chosen)}</section>`;
  }
  function handle(action,v) {
    if (action==='placement') {
      const [want,planet] = v.split('/');
      if (!S.goals.some(gl=>gl.want===want) || !S.birth || S.chartPaused) return;
      closeSheet(); TAB='you';
      identity = JSON.stringify([S.onboardedAt,S.birth.utc,timed()]);
      selected=want; picked=null; render();
      const item = document.getElementById('yr-'+planet);
      if (item) {
        item.open=true;
        item.querySelector('summary')?.focus({preventScroll:true});
        item.scrollIntoView({block:'center'});
      } else scrollTo(0,0);
      return;
    }
    if (action==='find' && view?.gl && S.goals.includes(view.gl)) {
      FIND = {want:view.gl.want,when:'day',day:v,text:'',oneOff:false};
      findSheet();
      return;
    }
    if (action==='now') {
      TAB = 'now'; NOW_OFF = 0; render();
      const row = app.querySelector('[data-reading-goal="'+v+'"]');
      if (row) { row.tabIndex=-1; row.focus({preventScroll:true}); row.scrollIntoView({block:'center'}); }
      return;
    }
    if (action==='goal' && S.goals.some(gl=>gl.want===v)) { selected=v; picked=null; }
    else if (action==='pick' && view?.events[+v]) picked=identityOf(view.events[+v]);
    else return;
    render();
    scrollTo(0,0);
    const el = action==='goal' ? document.getElementById('yr-activity') : app.querySelector('.yr-focus h2');
    if (el) { if (action==='pick') el.tabIndex=-1; el.focus({preventScroll:true}); }
  }
  document.addEventListener('change',event=>{
    if (event.target.id!=='yr-activity') return;
    if (event.target.value==='add') {
      event.target.value=selected && S.goals.some(gl=>gl.want===selected) ? selected : S.goals[0].want;
      hintDone('second'); goalSheet(null);
      return;
    }
    handle('goal',event.target.value);
  });
  function placementLink(w,act,planet) {
    if (!S.onboarded || w.oneOff || w.goal?.mine?.oneOff || (!timed() && planet==='Moon')) return '';
    const match = S.goals.find(g=>g.want===(w.goal?.want || w.want) && actOf(g)===act);
    return match ? `<button class="jr-link" data-act="you-placement" data-v="${match.want}/${planet}">Explore this placement in You</button>` : '';
  }
  return {overview,invitation,first,handle,placementLink,
    intake:{read:transits.read,range,orbit,why,aspectText,estimate,focus,
      follow(gl,x) {
        identity=JSON.stringify([S.onboardedAt,S.birth.utc,timed()]);
        selected=gl.want; picked=identityOf(x);
      }},
    reset(){selected=picked=identity=view=null;}};
}
