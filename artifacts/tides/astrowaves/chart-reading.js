// Shared by the web app and the owner preview. These are descriptions of
// existing activity weights, never additional matches or scoring rules.
var WaveChart = (function () {
  var link = {
    'train-hard': { Mars: 'a burst of physical effort', Sun: 'the energy a demanding workout takes' },
    endurance: { Mars: 'physical effort over a long distance', Saturn: 'keeping a pace you can sustain' },
    'gentle-movement': { Venus: 'moving for pleasure', Moon: 'a familiar rhythm of movement' },
    'deep-rest': { Neptune: 'letting the mind drift', Moon: 'the routines that help you settle', Saturn: 'setting a limit on the workday' },
    haircut: { Venus: 'choosing a look you enjoy' },
    'start-regimen': { Saturn: 'building a routine you can repeat', Moon: 'fitting a new habit into your day' },
    intimacy: { Venus: 'affection and shared pleasure', Mars: 'desire and initiative' },
    'deep-study': { Mercury: 'making sense of a new idea', Saturn: 'staying with a difficult passage' },
    'first-draft': { Mercury: 'putting a thought into words', Moon: 'drawing on memories as you write' },
    'edit-revise': { Mercury: 'finding a more precise word', Saturn: 'deciding what to keep and what to cut' },
    'learn-skill': { Mercury: 'learning a new technique', Jupiter: 'seeing how the pieces fit together' },
    strategize: { Saturn: 'planning around real limits', Jupiter: 'seeing where a plan could lead', Mercury: 'comparing options' },
    investigate: { Mercury: 'following a clue', Pluto: 'digging into an unanswered question' },
    'teach-present': { Mercury: 'explaining an idea', Sun: 'speaking in front of others', Jupiter: 'giving an idea a wider context' },
    'deep-work': { Saturn: 'sustained concentration', Mercury: 'working through a problem' },
    'creative-practice': { Venus: 'playing with form and rhythm', Moon: 'working from a feeling', Mercury: 'trying out variations on an idea' },
    'finish-polish': { Saturn: 'making the final cuts', Venus: 'refining the look or sound of a piece' },
    organize: { Mercury: 'sorting related things together', Saturn: 'giving things a lasting place' },
    repair: { Mars: 'working with tools', Saturn: 'making a repair that holds', Mercury: 'figuring out what went wrong' },
    'admin-errands': { Mercury: 'keeping track of messages and details' },
    negotiate: { Sun: 'stating your position', Jupiter: 'finding room for agreement', Venus: 'finding common ground' },
    'hard-conversation': { Mercury: 'choosing words carefully', Venus: 'keeping the connection in mind', Saturn: 'setting a clear boundary' },
    'apply-job': { Mercury: 'describing your experience', Sun: 'making your work visible' },
    'first-date': { Venus: 'sharing something you enjoy', Moon: 'feeling at ease with someone new' },
    'romantic-time': { Venus: 'affection and shared pleasure', Moon: 'familiar ways of showing care' },
    'deepen-bond': { Venus: 'showing affection', Moon: 'sharing something personal' },
    'repair-bond': { Venus: 'making an overture', Moon: 'listening for what hurt', Neptune: 'making room for forgiveness' },
    'dating-profile': { Venus: 'showing what you enjoy', Mercury: 'describing yourself in your own words', Sun: 'letting yourself be seen' },
    'ask-someone-out': { Venus: 'an invitation to spend time together', Mars: 'making the first move', Mercury: 'putting the invitation into words' },
    'meet-someone-new': { Venus: 'finding a shared interest', Jupiter: 'widening your circle', Moon: 'feeling at home with new people' },
    'define-relationship': { Venus: 'what you value in a relationship', Mercury: 'saying what you want', Saturn: 'making a commitment clear' },
    host: { Jupiter: 'welcoming people in', Venus: 'making a gathering enjoyable', Sun: 'bringing a group together' },
    'see-friends': { Venus: 'the pleasure of good company', Jupiter: 'bringing friends together', Moon: 'spending time with familiar people' },
    network: { Mercury: 'starting a conversation', Venus: 'finding a shared interest', Jupiter: 'widening a professional circle' },
    'call-family': { Moon: 'keeping up family ties', Venus: 'expressing affection' },
    cook: { Moon: 'feeding the people you care for', Venus: 'enjoying flavors and textures' },
    beautify: { Venus: 'choosing colors and textures you enjoy' },
    garden: { Moon: 'cycles of growth', Venus: 'the pleasure of tending plants', Saturn: 'steady care over time' },
    'deep-clean': { Saturn: 'restoring order', Mars: 'the effort of a thorough clean' },
    budget: { Saturn: 'setting spending limits', Mercury: 'checking the figures' },
    'big-purchase': { Venus: 'what you value in a purchase', Jupiter: 'considering the size of a commitment' },
    'settle-debts': { Saturn: 'keeping track of obligations', Pluto: 'facing what remains unresolved' },
    meditate: { Neptune: 'letting thoughts pass', Moon: 'following a familiar rhythm such as your breath' },
    journal: { Moon: 'recalling how the day felt', Mercury: 'putting an experience into words' },
    divination: { Neptune: 'working with images', Mercury: 'interpreting symbols', Moon: 'noticing an intuitive response' },
    'set-intention': { Sun: 'choosing a direction', Moon: 'the beginning of a cycle' },
    release: { Pluto: 'ending an old pattern', Moon: 'a cycle coming to a close', Neptune: 'letting go' },
    retreat: { Saturn: 'protecting time alone', Neptune: 'stepping away from daily demands' },
    publish: { Mercury: 'sharing a piece of writing', Jupiter: 'reaching a wider audience', Sun: 'putting work in public view' },
    'launch-venture': { Sun: 'introducing a project in public', Jupiter: 'reaching new people', Saturn: 'the commitments a launch involves' },
    'sign-contract': { Mercury: 'reviewing the wording', Saturn: 'understanding an obligation' },
    'move-home': { Moon: 'making a place feel like home', Saturn: 'the practical work of a move', Venus: 'choosing a space you enjoy' },
    'begin-partnership': { Venus: 'shared values', Moon: 'building trust', Saturn: 'agreeing on responsibilities' }
  };
  var crossings = {
    rise: 'crosses the eastern horizon',
    set: 'crosses the western horizon',
    mc: 'reaches the top of the local sky chart',
    ic: 'lines up with the base of the local sky chart'
  };
  // Reuse the exact sign, degrees and minutes shown in the chart settings.
  function position(degrees) {
    if (!Number.isFinite(degrees) || degrees < 0 || degrees >= 360) return '';
    return Sky.dms(degrees);
  }
  function connection(act, planet) {
    var phrase = (link[act] || {})[planet];
    if (!phrase || !StarswellPlan.ACTS_PLANETS(act)[planet]) return '';
    var body = (planet === 'Sun' || planet === 'Moon' ? 'the ' : '') + planet;
    return 'Astrowaves links ' + body + ' with ' + phrase + '.';
  }
  // Compare a reading with the exact awarded contribution removed. Use
  // the same thresholds as Now and make no claim about rank or outcome.
  function nowChange(score, bonus) {
    if (!Number.isFinite(score) || !Number.isFinite(bonus) || bonus <= 0) return '';
    if (score < 2) return 'Even with this crossing, the timing falls short of a supportive match.';
    var base = Math.round((score - bonus) * 10) / 10;
    if (base >= 4) return 'The timing is strong with or without your chart.';
    if (score >= 4) return 'Your chart moves this time from supportive to strong.';
    if (base >= 2) return 'The timing is supportive with or without your chart.';
    return 'Your chart brings this time into the supportive range.';
  }
  // The caller supplies local clock labels, including dates across midnight.
  function explain(hit, act, crossingTime, chosenTime, longitude) {
    var planet = hit.planet, meaning = connection(act, planet), angle = crossings[hit.angle];
    if (!meaning || !angle || !Number.isFinite(hit.at)) return null;
    var subject = (planet === 'Sun' || planet === 'Moon' ? 'the ' : '') + planet;
    var place = position(longitude);
    var effects = {
      now: 'this crossing adds weight to the match',
      peak: 'this crossing sets the start of the wave',
      near: 'this crossing gives the ' + chosenTime + ' wave extra weight',
      also: 'a different wave set the score for this minute'
    };
    if (!effects[hit.role]) return null;
    return {
      title: planet + ' in your chart',
      place: place,
      body: 'At ' + crossingTime + ', ' + (place ? 'that point' : 'the point ' + subject + ' occupied when you were born') + ' ' + angle + '.',
      effect: hit.role === 'also' ? meaning + ' This crossing adds no extra weight because ' + effects.also + '.'
        : 'Because ' + meaning.slice(0, -1) + ', ' + effects[hit.role] + '.',
      method: ((place ? 'The degrees and minutes show how far into ' + place.split(' ')[1] + ' ' + subject + ' was at birth. ' : '') +
        'As Earth turns, Astrowaves checks when that position meets the horizon or the line through the top and base of the sky chart where you are. ' + (hit.role === 'now'
        ? 'Now uses the strongest birth chart match for this activity. It counts most within 10 minutes of the crossing and fades to zero by 40 minutes on either side.'
        : hit.role === 'near' ? 'Astrowaves gives a wave extra weight when the crossing falls within 20 minutes of its peak.'
        : '')).trim()
    };
  }
  return { explain: explain, connection: connection, position: position, nowChange: nowChange };
})();
