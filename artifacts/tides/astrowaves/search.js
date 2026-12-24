// One-off searches stay on this device. The first two columns route a
// phrase to the same activity rules and daily preferences as the planner.
// These are search terms only. No planetary weights live here.
var WaveSearch = (function () {
  'use strict';
  // Rule key, parent activity, menu label, group, keywords, phrases.
  var catalog = [
    ['first-draft', 'write', 'Writing', 'Creative', 'writing|write|draft|compose|essay|newsletter|book|novel|blog|poem|poetry|article|story|screenplay|words|chapter|manuscript|memoir|author|substack|copywriting|pitch deck|script|lyrics|proposal|page', 'first draft|write a book|write my book|write my novel|work on my book|draft a proposal|morning pages'],
    ['train-hard', 'move', 'Hard training', 'Body', 'workout|work out|gym|lifting|weights|strength|crossfit|sprint|conditioning|climb|exercise|boxing|sparring|training|cardio|basketball|tennis|hiit|deadlift|squat|leg day|train|powerlift|bouldering|workouts|weightlifting|lift|gymnastics|ski|surf|martial arts|kickboxing|judo', 'lift weights|hard training|go to the gym|strength training|weight training|hit the gym|personal record|hard workout|weight lifting'],
    ['creative-practice', 'create', 'Making art', 'Creative', 'art|paint|draw|music|design|guitar|piano|sing|rehearse|dance|photograph|photography|photo|sketch|ceramics|craft|pottery|sculpt|record|podcast|song|album|album art|creative|weave|sew|stitch|knitting|songwriting|studio|film|mural|collage|canvas|play|choreograph|band|beat|mix|violin|drums|gig|compose|ukulele|flute|rehearsal', 'make art|making art|make music|record a podcast|record my podcast|play guitar|play piano|record music|write a song|jam session|photo shoot|shoot a video'],
    ['meditate', 'meditate', 'Meditation', 'Reflection', 'meditate|meditation|sit|stillness|pray|prayer|breathe|breathing|breathwork|center|calm|contemplate|mindful|mindfulness|peace|silence|quiet|spiritual', 'quiet time|sit still|breathing exercise|mindful breathing|prayer practice'],
    ['gentle-movement', 'walk', 'Walking or yoga', 'Body', 'walk|stroll|wander|yoga|stretch|pilates|hike|trail|mobility|tai chi|qigong|outdoors|hiking|saunter', 'walk the dog|dog walk|gentle exercise|gentle movement|yoga practice|go for a walk|go on a walk|walk my dog|go hiking|long walk'],
    ['deep-work', 'focus', 'Deep work', 'Focus', 'focus|deep work|code|coding|program|concentrate|concentration|build|thinking|distraction|work|project|develop|debug|flow|software|app|website|prototype|productivity|product|programming', 'deep work|heads down|work session|work on my app|write code|coding session|focus time'],
    ['journal', 'journal', 'Journaling', 'Reflection', 'journal|reflect|reflection|diary|notebook|process|introspection|gratitude', 'write in my journal|journal entry|journal about|write in my diary|gratitude list|record my thoughts'],
    ['call-family', 'connect', 'Calling home', 'People', 'phone|call|reach out|check in|message|text|mom|mum|dad|sister|brother|family|parents|grandma|grandpa|daughter|son|mother|father|aunt|uncle|cousin|facetime|ring|chat|family time', 'call home|call my sister|call my mom|call my dad|calling home|check in with|call my family|call my brother|call my mum|family call'],
    ['deep-rest', 'rest', 'Rest', 'Body', 'rest|nap|sleep|downtime|recover|recovery|relax|unwind|nothing|chill|bed|bedtime|bath|sauna|restorative|break|massage', 'take a break|rest day|take a nap|get some sleep|wind down|go to bed'],
    ['cook', 'cook', 'Cooking', 'Home', 'cook|meal|bake|baking|kitchen|recipe|breakfast|food|supper|bread|sourdough|dough|lunch|dinner|eating', 'meal prep|prep meals|make dinner|cook dinner|bake bread|make a meal|make lunch|make breakfast'],
    ['endurance', 'run', 'Long run or ride', 'Body', 'run|running|jog|cycle|bike|biking|ride|swim|marathon|endurance|distance|triathlon|rowing|row|cycling|racing|race|5k|10k|swimming|bike ride', 'long run|long ride|long swim|go for a run|ride my bike|endurance training|go running|training for a marathon|train for a marathon|run a marathon|bike ride|half marathon'],
    ['see-friends', 'friends', 'Time with friends', 'People', 'friend|friends|hang out|social|coffee|drinks|brunch|hangout|crew|party|catch up|meetup', 'see friends|meet friends|meet a friend|dinner with friends|coffee with|catch up with|time with friends|calling a friend'],
    ['teach-present', 'focus', 'Public speaking', 'Work', 'speak|talk|presentation|talks|speech|present|teach|pitch|workshop|class|keynote|lecture|public speaking|webinar|performance|perform|onstage|audience|seminar|deck', 'a talk|my talk|my pitch|pitch an idea|pitch investors|rehearse a talk|give a talk|practice a talk|give a presentation|public speaking|pitch to|on stage|teach a class|present my|lead a workshop|practice my talk|rehearse my speech|keynote address'],
    ['edit-revise', 'write', 'Editing', 'Creative', 'edit|revise|rewrite|proofread|refine|rework|copyedit|revising|editing|revision|redraft|polish', 'edit my|revise my|proofread my|edit a|proofread a|proofread the|second draft|rewrite the|edit the|revise the'],
    ['finish-polish', 'create', 'Finishing a piece', 'Creative', 'finish|complete|finalize|mastering|polish|finishing', 'finish a painting|final touches|finish my|finish a|finish the|final edit|finish writing|mix and master|polish my'],
    ['publish', 'write', 'Publishing', 'Creative', 'publish|publication|share|announce|release|upload|post|launch|broadcast|send|newsletter|substack|episode|video|livestream', 'send a newsletter|send my newsletter|send the newsletter|publish my|publish a|publish the|launch a podcast|release a song|release my|go live|post on|post my|announce my|put out|share my work|share my art|share my writing|release an album'],
    ['deep-study', 'focus', 'Studying', 'Focus', 'study|studying|exam|test|read|reading|school|homework|finals|course|paper|textbook|library', 'study for|read a book|prepare for an exam|study session|deep reading|study group'],
    ['learn-skill', 'focus', 'Learning a skill', 'Focus', 'learn|learning|skill|practice|lesson|training course|tutorial|language|technique', 'learn to|learn a|learn how|learn the|learning to|learn spanish|take a lesson|learn guitar|learn piano|study spanish'],
    ['strategize', 'focus', 'Planning', 'Focus', 'plan|planning|strategy|priorities|strategic|outline|roadmap|brainstorm|goals|decide|decision|review', 'plan my week|make a plan|weekly review|plan the week|business plan|set priorities|think through|work on strategy|map out'],
    ['investigate', 'focus', 'Research', 'Focus', 'research|investigate|discover|explore|analysis|analyze|data|dig|fact check|investigation', 'research project|do research|research a|look into|analyze data|deep dive'],
    ['organize', 'admin', 'Organizing', 'Home', 'organize|organise|sort|declutter|organizing|tidy|closet|files|sort out|rearrange', 'organize my|organize the|tidy up|clear out|sort through|organise my|clean out'],
    ['repair', 'admin', 'Repairs', 'Home', 'repair|fix|mend|rebuild|tools|broken|assemble|renovate|diy|maintenance', 'repair my|fix the|fix my|fix a|fix up|repair the|do repairs|change a tire|change the oil'],
    ['admin-errands', 'admin', 'Admin and errands', 'Work', 'errand|chore|admin|administrative|email|inbox|bills|tasks|groceries|grocery|taxes|paperwork|invoices|forms|schedule|appointments|bank|laundry|shopping', 'run errands|do errands|clear my inbox|answer emails|do my taxes|send an email|send invoices|catch up on email|send emails|do chores|make an appointment|grocery shopping'],
    ['negotiate', 'connect', 'Negotiating', 'Work', 'negotiate|negotiation|raise|salary|compensation|offer|terms|bargain|deal|discuss|pricing|rate', 'ask for a raise|salary negotiation|ask for more|negotiate a|negotiate my|negotiate the|make an offer|ask for a promotion|renegotiate'],
    ['hard-conversation', 'connect', 'Difficult conversations', 'People', 'conversation|boundary|boundaries|confront|disagreement|difficult|tough|feedback|conflict|argument|breakup|serious', 'difficult conversation|tough conversation|hard conversation|big conversation|a hard talk|a difficult talk|uncomfortable conversation|set boundaries|set a boundary|say no|give feedback|break up|bad news|talk to my boss|tell my boss|serious talk'],
    ['apply-job', 'focus', 'Job applications', 'Work', 'job|resume|application|interview|applying|apply|cv|recruiter|cover letter|career', 'apply for|job interview|job search|send my resume|submit my application|job application|cover letter|interview for'],
    ['network', 'connect', 'Networking', 'People', 'network|connect|contact|client|outreach|colleague|conference|networking|collaborator|mentor|business meeting|meeting|investor|prospect', 'reach out to a client|cold email|cold call|meet a client|meet with|contact a client|send a proposal|networking event|introduce myself|client call'],
    ['host', 'friends', 'Hosting', 'People', 'host|guest|gathering|gather|entertain|party|invite|people over', 'dinner party|host a|host friends|have friends over|invite friends over|host my|have people over|host dinner|throw a party'],
    ['romantic-time', 'partner', 'Romance', 'Relationships', 'date|romance|partner|love|romantic|wife|husband|girlfriend|boyfriend|crush|spouse|anniversary', 'date night|romantic dinner|go on a date|plan a date|time with my partner|dinner with my partner'],
    ['first-date', 'partner', 'First date', 'Relationships', 'first date', 'first date|first coffee date|very first date|first dinner date|first blind date'],
    ['intimacy', 'partner', 'Intimacy', 'Relationships', 'intimacy|intimate|sex|physical affection|sensual', 'make love|be intimate|physical intimacy'],
    ['deepen-bond', 'partner', 'Growing closer', 'Relationships', 'bond|vulnerable|vulnerability|trust|closer|bonding', 'grow closer|open up|deep conversation|deepen our|connect with my partner|build trust|heart to heart'],
    ['repair-bond', 'partner', 'Making amends', 'Relationships', 'apologize|apologise|apology|amends|sorry|reconcile|reconciliation|forgive|forgiveness', 'make amends|say sorry|make up with|say i am sorry|repair a relationship|repair our relationship|after a fight|apologize to'],
    ['dating-profile', 'partner', 'Dating profile', 'Relationships', 'dating app|dating profile', 'dating profile|dating app|tinder profile|bumble profile|hinge profile'],
    ['ask-someone-out', 'partner', 'Asking someone out', 'Relationships', 'flirt|asking out', 'ask someone out|ask her out|ask him out|ask them out|ask my crush out|ask out|on a date with me'],
    ['meet-someone-new', 'friends', 'Meeting new people', 'People', 'meet|stranger|mingle|socialize', 'meet someone new|new people|new friends|make friends|meet someone|meet new people'],
    ['define-relationship', 'partner', 'Talking about commitment', 'Relationships', 'commitment|exclusive|exclusivity|engagement|propose', 'define the relationship|commit to|pop the question|propose to|where we stand|relationship talk|be exclusive'],
    ['beautify', 'create', 'Decorating', 'Home', 'decorate|decorating|beautify|remodel|interior|furniture|redecorate', 'interior design|decorate my|decorate the|paint my room|paint the house|design my room'],
    ['garden', 'walk', 'Gardening', 'Home', 'garden|plant|planting|seed|seedling|prune|harvest|flowers|vegetable|gardening|repot', 'plant seeds|plant a tree|work in the garden|start a garden|water the plants|tend my garden'],
    ['deep-clean', 'admin', 'Cleaning', 'Home', 'clean|cleaning|scrub|vacuum|mop|dust|wash|dishes', 'deep clean|clean my|clean the|clean up|clean house|spring cleaning|cleaning the house'],
    ['budget', 'admin', 'Budgeting', 'Money', 'budget|budgeting|spending|finances|money|expense|cash flow', 'make a budget|review my finances|monthly budget|balance my books'],
    ['big-purchase', 'admin', 'A large purchase', 'Money', 'purchase|buy|shopping', 'big purchase|buy a car|buy a house|large purchase|make a purchase'],
    ['settle-debts', 'admin', 'Settling debts', 'Money', 'debt|debts|repay|repayment', 'pay off|settle a debt|debt repayment'],
    ['divination', 'meditate', 'Divination', 'Reflection', 'tarot|astrology|oracle|divination|runes|i ching|horoscope|ritual', 'tarot reading|read tarot|pull cards|draw a card|read my chart'],
    ['set-intention', 'meditate', 'Setting intentions', 'Reflection', 'intention|intentions|manifest|vision|wish|resolution', 'set an intention|set intentions|new moon ritual|vision board|set a goal'],
    ['release', 'meditate', 'Letting go', 'Reflection', 'release|letting go|forgive|closure|surrender|grief', 'let go|letting go|get closure|release my fears|move on from'],
    ['retreat', 'rest', 'Solitude', 'Reflection', 'solitude|alone|retreat|offline|unplug|disconnect', 'time alone|be alone|silent retreat|digital detox|alone time|time to myself'],
    ['haircut', 'admin', 'Haircut', 'Body', 'haircut|hairdresser|hair|barber|salon', 'hair cut|cut my hair|get a haircut|hair appointment'],
    ['start-regimen', 'move', 'Starting a routine', 'Body', 'routine|regimen|habit|habits', 'start a habit|start a new habit|start exercising|begin training|start a routine|morning routine|start working out'],
    ['launch-venture', 'focus', 'Launching a project', 'Work', 'launch|start|venture|startup|open|business|found|opening|brand|company|ship|release', 'launch my|launch a|launch the|start a company|start a business|launch day|ship my|new business|new project|launch an|open a business|release my app|open a store|product launch'],
    ['sign-contract', 'admin', 'Signing an agreement', 'Work', 'sign|signing|contract|agreement|lease', 'sign the|sign my|sign a|sign an|signing a contract|sign off on'],
    ['move-home', 'admin', 'Moving house', 'Home', 'move|moving|apartment|unpack|pack|house', 'move house|move home|move in|move out|move into|move apartments|new apartment|new home|moving day|moving house|move to'],
    ['begin-partnership', 'connect', 'Starting a partnership', 'Work', 'partnership|partnering|collaborate|collaboration|cofounder', 'start a partnership|business partner|start a collaboration|team up|find a cofounder|begin a partnership']
  ];

  function clean(value) {
    return String(value || '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
      .replace(/\s+/g, ' ').trim().slice(0, 140);
  }
  function plain(value) {
    return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  var activities = catalog.map(function (row) {
    return { act: row[0], want: row[1], name: row[2], group: row[3],
      words: row[4].split('|').map(plain), phrases: row[5].split('|').map(plain) };
  });
  function profile(act) { return activities.find(function (a) { return a.act === act; }); }

  // Whole words and common inflections only. "Training" should match
  // "train", but "painting" shouldn't match "pain" or "pay".
  function forms(x) {
    var words = [x];
    if (x.length > 4 && /ies$/.test(x)) words.push(x.slice(0, -3) + 'y');
    if (x.length > 3 && /s$/.test(x)) words.push(x.slice(0, -1));
    if (x.length > 4 && /es$/.test(x)) words.push(x.slice(0, -2));
    if (x.length >= 5 && /(ed|ing)$/.test(x)) {
      var root = x.replace(/(ed|ing)$/, '');
      words.push(root, root + 'e', root.replace(/(.)\1$/, '$1'), root.replace(/i$/, 'y'));
    }
    return words;
  }
  // A verb can change what the same object means. Prefer the more
  // specific activity over the subject of someone's work or conversation.
  var meanings = [
    ['negotiate', /\b(ask|negotiate|raise|request|talk|discuss)\b.*\b(promotion|raise|salary|rate|compensation|deal|price|contract terms|pay)\b/],
    ['repair', /\b(fix|repair|mend|tune|adjust)\b.*\b(bike|car|chair|shelf|door|window|leak|faucet|bicycle|tire|table|porch)\b/],
    ['publish', /\b(send|sending|share|launch|publish|post|posting|release)\b.*\b(newsletter|article|single|album|song|podcast|book|post|manuscript)\b/],
    ['first-draft', /\b(write|writing|draft|drafting)\b.*\b(newsletter|essay|article|proposal|poem|novel|book|post|chapter|script|talk|speech)\b/],
    ['edit-revise', /\b(edit|polish|revise|proofread|proofreading|editing|revising)\b.*\b(text|draft|article|book|story|newsletter|manuscript|chapter|poem|post|essay)\b/],
    ['launch-venture', /\b(launch|ship|release|open|start)\b.*\b(studio|app|project|business|company|startup|shop|site|venture|product|store)\b/],
    ['teach-present', /\b(rehearse|rehearsing|practice|practicing|give|deliver|present|pitch|prepare|plan)\b.*\b(talk|speech|pitch|presentation|lecture|keynote|workshop)\b/],
    ['hard-conversation', /\b(tough|serious|difficult|hard|honest|awkward)\b.*\b(talk|conversation|call|chat|discussion)\b/],
    ['admin-errands', /\b(book|booking|reserve|schedule|arrange|reschedule)\b.*\b(flight|trip|ticket|hotel|table|visit|room|reservation|appointment|vacation|travel)\b/],
    ['haircut', /\b(haircut|hair cut|hairdresser|barber)\b/],
    ['settle-debts', /\b(pay off|pay down|repay)\b.*\b(loan|debt|mortgage|credit card)\b/],
    ['admin-errands', /\b(pay|paying)\b.*\b(credit card|bills?|rent|taxes)\b/],
    ['host', /\b(host|organize|throw|plan|prepare)\b.*\b(potluck|party|barbecue|feast|get together|reunion)\b/],
    ['cook', /\b(cook|cooking|bake|baking)\b.*\b(friends|family|guests|potluck|partner|mom|wife|husband)\b/],
    ['network', /\b(call|meet|talk|speak|schedule|invite|email|run|contact)\b.*\b(client|investor|coworker|colleague|conference|meeting|mentor|prospect|customer)\b/],
    ['see-friends', /\b(call|see|visit|hang out|meet|talk|phone|facetime|catch up)\b.*\b(friends?|buddy|pal)\b/],
    ['call-family', /\b(call|talk|phone|text|visit|message|facetime|reach out|catch up|check in)\b.*\b(family|mom|mum|dad|brother|sister|uncle|aunt|father|mother|daughter|son|grandma|grandpa|parents)\b/],
    ['ask-someone-out', /\bask \w+ out\b/],
    ['creative-practice', /\b(practice|practicing|rehearse|write|record|compose|play)\b.*\b(piano|drums|guitar|flute|cello|instrument|violin|band|dance|music|aria|trumpet|banjo|gig|song|songs|lyrics|album|vocals)\b/],
    ['train-hard', /\b(train legs|leg day|heavy lifts?|push day|pull day|sprints?|hard intervals?|intense workout|powerlifting|upper body|lower body|weight room)\b/],
    ['endurance', /\b(marathon|triathlon|cycling|swimming|5k|10k|half marathon|bicycle ride|long run)\b/],
    ['gentle-movement', /\b(yoga|stretch|tai chi|pilates|walk|mobility|stroll|hike|hiking)\b/],
    ['divination', /\b(astrology|tarot|astrological|oracle)\b.*\b(reading|practice|spread|session)\b/]
  ];
  var generic = new Set('work make open release start build move call meet send practice play talk phone run project class train plan post read sign go learn dinner print process design'.split(' '));
  var fillers = new Set('when should is the a best time i can my to for me want would like find good moment whats on at do be you and it that are lets need some id we am how could before after what please go about get have'.split(' '));
  function match(value) {
    var s = plain(clean(value));
    if (!s) return null;
    var exact = activities.find(function (a) { return plain(a.name) === s; });
    if (exact) return exact;
    var meaning = meanings.find(function (m) { return m[1].test(s); });
    if (meaning) return profile(meaning[0]);
    if (/\b(train ticket|train station|train ride|train to|board the train|catch the train|train(ing)? (my |the |a )?(puppy|dog|staff|employees)|(dog|puppy|staff) (to )?training)\b/.test(s)) return null;
    var tokens = s.split(' '), stems = new Set(tokens.flatMap(forms));
    var first = new Set(forms(tokens.find(function (t) { return !fillers.has(t); }) || ''));
    function has(word) { return (' ' + s + ' ').includes(' ' + word + ' '); }
    var best = null, high = 0;
    activities.forEach(function (a) {
      if (a.act === 'deep-work' && has('work out')) return;
      if (a.act === 'teach-present' && /\b(talk|speak|chat) (to|with) /.test(s) && !/\b(speech|class|audience|students)\b/.test(s)) return;
      var phrase = 0, words = 0;
      a.phrases.forEach(function (term) {
        if (has(term)) phrase = Math.max(phrase, 20 + term.split(' ').length + (s.startsWith(term) ? 2 : 0));
      });
      a.words.forEach(function (term) {
        if (term.includes(' ')) { if (has(term)) words += 9; }
        else if (stems.has(term)) words += (generic.has(term) ? 1 : 4) + (first.has(term) ? 3 : 0);
      });
      var score = phrase + Math.min(18, words);
      if (score > high) { high = score; best = a; }
    });
    return best;
  }

  // ISO dates here refer to the selected city. Never feed an ISO date
  // directly to the local Date constructor or add 24 hours across DST.
  function iso(date, tz) {
    return new Date(+date + Sky.offsetMin(date, tz) * 60000).toISOString().slice(0, 10);
  }
  function onDate(value, now, tz, hour) {
    var days = (Date.parse(value) - Date.parse(iso(now, tz))) / 864e5;
    return Number.isInteger(days) ? Sky.localAt(now, tz, days * 24 + hour) : null;
  }
  function dayAt(o, days) { return iso(Sky.localAt(o.now, o.tz, days * 24 + 12), o.tz); }
  var monthWords = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  var weekWords = 'sun mon tue wed thu fri sat'.split(' ');
  var namedMonth = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i;
  var numericDate = /\b(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?)\b/;
  var weekday = /\b(?:(this|next|on)\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?)\b/i;
  function readDate(text, o) {
    var now = dayAt(o, 0), anchor = new Date(now), month = text.match(namedMonth), numeric = text.match(numericDate);
    var day = text.match(weekday), relative = text.match(/\b(day after tomorrow|tomorrow|today|tonight)\b/i);
    if (month || numeric) {
      var y = month ? month[3] : numeric[1] || numeric[6];
      var m = month ? monthWords.indexOf(month[1].slice(0, 3).toLowerCase()) + 1 : +(numeric[2] || numeric[4]);
      var d = month ? +month[2] : +(numeric[3] || numeric[5]);
      var date = new Date(Date.UTC(+y || anchor.getUTCFullYear(), m - 1, d));
      if (!y && date < anchor) date.setUTCFullYear(date.getUTCFullYear() + 1);
      var key = date.toISOString().slice(0, 10);
      return { raw: (month || numeric)[0], day: key,
        invalid: date.getUTCMonth() + 1 !== m || date.getUTCDate() !== d || key < now || key > dayAt(o, 30) };
    }
    if (relative) return { raw: relative[0], day: dayAt(o, /day after/i.test(relative[0]) ? 2 : /tomorrow/i.test(relative[0]) ? 1 : 0) };
    if (day) {
      var delta = (weekWords.indexOf(day[2].slice(0, 3).toLowerCase()) - anchor.getUTCDay() + 7) % 7;
      if (!delta && /^next$/i.test(day[1])) delta = 7;
      return { raw: day[0], day: dayAt(o, delta) };
    }
    return {};
  }
  var clock = '(noon|midnight|(?:[01]?\\d|2[0-3])(?::[0-5]\\d)?)(?:\\s*([ap])\\.?m\\.?)?';
  var pair = new RegExp('(?:\\b(?:between|from|after)\\s+|\\b)' + clock + '\\s*(?:to|until|till|(?:and\\s+)?before|and|[-–—])\\s*' + clock + '(?=$|[,.?! ])', 'i');
  var limit = new RegExp('\\b(after|before|until|from|at|by)\\s+' + clock + '(?=$|[,.?! ])', 'i');
  function asHour(value, meridian) {
    if (value === 'noon') return 12;
    if (value === 'midnight') return 0;
    var t = value.split(':'), h = +t[0];
    if (meridian && (h > 12 || h < 1)) return NaN;
    return (meridian ? (h % 12) + (meridian === 'p' ? 12 : 0) : h) + (+t[1] || 0) / 60;
  }
  var dayPart = /\b(?:(?:in the|this)\s+)?(mornings?|afternoons?|evenings?|tonight|before lunch|after lunch|after work|at night)\b(?! (?:pages|routine))/i;
  function hours(text, o, mins) {
    var s = text.toLowerCase(), p = s.match(pair), b = s.match(limit);
    var daypart = s.match(dayPart);
    function implied(t, raw) {
      if (raw.startsWith('0') || t >= 12 || t === 0) return t;
      return t < o.wake || (daypart && /afternoon|evening|tonight/.test(daypart[0])) ? t + 12 : t;
    }
    function clear(v, suffix) { return suffix || v.includes(':') || v === 'noon' || v === 'midnight'; }
    var l, r;
    if (p && (clear(p[1], p[2]) || clear(p[3], p[4]) || /^(between|from|after)\b/.test(p[0]))) {
      l = asHour(p[1], p[2] || p[4]); r = asHour(p[3], p[4] || p[2]);
      if (!p[2] && !p[4]) l = implied(l, p[1]);
      if (!p[2] && p[4] === 'p' && l >= r && l >= 12 && parseInt(p[1], 10) < 12) l -= 12;
      if (!p[4] && r <= l && r > 0 && r < 12 && !p[3].startsWith('0')) r += 12;
      if (r === 0 && l > 0) r = 24;
      if (o.sleep > 24 && r <= o.sleep - 24 && l >= 12) r += 24;
      return { raw: p[0], range: [l, r] };
    }
    if (b && (clear(b[2], b[3]) || !s.slice(b.index + b[0].length).replace(/[\s,.?!]/g, ''))) {
      var t = asHour(b[2], b[3]);
      if (!b[3]) t = implied(t, b[2]);
      var before = /^(before|until|by)$/.test(b[1]);
      return { raw: b[0], exact: b[1] === 'at', range: before ? [o.wake, t === 0 ? 24 : t] : [t, b[1] === 'at' ? t + mins / 60 : o.sleep] };
    }
    if (/\b(?:at|from|between|after|before|until|by)\s+\d{1,2}(?::\d+|\s*[ap]\.?m\b)/i.test(s)) return { range: [NaN, NaN] };
    if (!daypart) return {};
    return { raw: daypart[0], range: /morning|before lunch/.test(daypart[0]) ? [o.wake, 12] :
      /afternoon|after lunch/.test(daypart[0]) ? [Math.max(o.wake, 12), 17] : [Math.max(17, o.wake), o.sleep] };
  }
  function read(value, o) {
    var text = clean(value), when = 'day', minutes = null;
    function remove(raw) {
      if (!raw) return;
      var i = text.toLowerCase().indexOf(raw.toLowerCase());
      while (i > 0 && /[a-z0-9]/i.test(text[i - 1] + (text[i + raw.length] || ''))) {
        i = text.toLowerCase().indexOf(raw.toLowerCase(), i + 1);
      }
      if (i < 0) return;
      var prefix = text.slice(0, i).replace(/\b(on|this|for|during|at|in the)\s*$/i, '');
      text = clean(prefix + ' ' + text.slice(i + raw.length)).replace(/^[,.?! ]+|[,.?! ]+$/g, '');
    }
    var duration = text.match(/\b(?:for )?(\d+(?:\.\d+)?|(?:an?|one|two|half an?|a half)(?= ))[ -]?(minutes?|mins?|hours?|hrs?|[hm])\b/i);
    if (duration) {
      var n = duration[1].toLowerCase();
      minutes = Math.round((n === 'two' ? 2 : /half/.test(n) ? 0.5 : /^\d/.test(n) ? +n : 1) * (/^h/i.test(duration[2]) ? 60 : 1));
      remove(duration[0]);
    }
    var day = readDate(text, o), secondDay = text.match(weekday);
    if (!/^tonight$/i.test(day.raw || '')) remove(day.raw);
    if (day.day && secondDay && secondDay[0] !== day.raw && new Date(day.day).getUTCDay() === weekWords.indexOf(secondDay[2].slice(0, 3).toLowerCase())) remove(secondDay[0]);
    if (day.raw) text = text.replace(/\bnight\b(?! shift)/i, function (s, i) { return /\bdate\s+$/i.test(text.slice(0, i)) ? s : 'evening'; });
    var span = text.match(/\b(?:this week|(?:the )?next (?:seven days|7 days|two weeks|2 weeks|week|month|three hours|3 hours))\b(?![’']s)/i);
    if (span && !day.raw) {
      when = /weeks/i.test(span[0]) ? 'twoweeks' : /month/i.test(span[0]) ? 'month' : /hours/i.test(span[0]) ? 'next3' : /next week/i.test(span[0]) ? 'nextweek' : 'week';
      remove(span[0]);
    }
    var time = hours(text, o, minutes || 60);
    remove(time.raw);
    var leftover = time.raw && text.match(dayPart);
    if (leftover) remove(leftover[0]);
    var label = text.replace(/^(?:when (?:should|can|could) i |(?:what(?:’s| is|'s) (?:the )?best time to )|find (?:a |the best )?time to |i want to )/i, '').replace(/[?!.]+$/, '').trim();
    var found = match(label);
    return { label: label, activity: found, when: when, day: day.day, range: time.range, minutes: minutes, exact: !!time.exact,
      invalid: day.invalid ? 'date' : minutes != null && (minutes < 1 || minutes > 1440) ? 'duration' :
        time.range && !(time.range[0] < time.range[1] && time.range[1] <= 30) ? 'time' : null };
  }
  return { activities: activities, profile: profile, match: match, read: read, iso: iso, onDate: onDate, dayAt: dayAt };
})();
