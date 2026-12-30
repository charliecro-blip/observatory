// Each prompt is a small experiment for an existing activity. In order:
// start (0°), try another route (60°), ease a constraint (90°), repeat
// something familiar (120°), and consider the other side (180°).
function activityPrompt(act,angle) {
  const prompts = {
    publish: [
      'Decide who you’d like to read this first.',
      'Try sharing one passage with a reader who knows the subject.',
      'If the date feels tight, decide what really needs another pass before you publish.',
      'Return to the way you shared a piece that found the right readers.',
      'Look at the title and opening through the eyes of someone new to your work.'
    ],
    haircut: [
      'Choose one thing you’d like to change about your hair.',
      'Bring a picture of a cut you’ve been curious to try.',
      'Consider how much time you want to spend on your hair each morning.',
      'Think about a cut you enjoyed living with for a few weeks.',
      'Compare how you want it to look today with how you’d like it to grow out.'
    ],
    'start-regimen': [
      'What could you do on the first day without any extra preparation?',
      'Try pairing the new routine with something you already do.',
      'Choose a version small enough to fit your busiest day.',
      'Recall what made your last steady habit easy to repeat.',
      'What would need to move to make room for this routine?'
    ],
    'learn-skill': [
      'Pick one technique to practice today.',
      'Try the same exercise with someone who learned it differently.',
      'Slow down the part that keeps tripping you up.',
      'Repeat an exercise you know and listen for what has changed.',
      'Compare your most recent attempt with one from a few weeks ago.'
    ],
    investigate: [
      'Write down the one question you’re trying to settle.',
      'Follow a reference that keeps turning up in your notes.',
      'Check the detail that the rest of your idea depends on.',
      'Go back to a source that helped you see the problem clearly.',
      'What evidence would change your mind?'
    ],
    'teach-present': [
      'What would you like someone to remember on the way home?',
      'Try opening with an example from the audience’s daily life.',
      'Which part could you cut to leave time for questions?',
      'Rehearse the explanation that made sense to someone last time.',
      'What question would you have if you were hearing this for the first time?'
    ],
    organize: [
      'Start with the things you reach for every day.',
      'Try storing one item where you actually use it.',
      'Choose one shelf or folder you can finish today.',
      'Copy the arrangement from a part of your home that stays tidy.',
      'Where would someone else look for this first?'
    ],
    repair: [
      'Write down what you want to work differently after the repair.',
      'Try explaining the problem to someone who’s seen it before.',
      'Which part needs more time or help than you have today?',
      'Look back at what helped the last time this happened.',
      'Compare the time involved in doing it yourself with asking for help.'
    ],
    negotiate: [
      'Choose the point you most want to make clear.',
      'Try suggesting a second way to meet the same need.',
      'Identify what you’d like more time to consider.',
      'Recall a conversation where you both felt heard.',
      'Which part might look different from the other side of the table?'
    ],
    'hard-conversation': [
      'Start with what you hope the other person will understand.',
      'Practice saying what you need in a single sentence.',
      'Would it help to pick a time when neither of you needs to rush?',
      'Remember what helped you stay in conversation last time.',
      'What would you like to understand about their experience?'
    ],
    'apply-job': [
      'Choose an example that shows why this work interests you.',
      'Ask someone familiar with your work what they’d put first.',
      'Pick one part of the application to finish in this sitting.',
      'Adapt a passage from an application that felt true to you.',
      'What might a reader still want to know about your experience?'
    ],
    'first-date': [
      'Suggest a place where you’ll feel comfortable talking.',
      'Try an activity you’d both be curious to do.',
      'Choose a plan you can both keep comfortably short.',
      'Think of a place where conversation has come easily.',
      'Ask what kind of outing they’d enjoy.'
    ],
    'deepen-bond': [
      'What would you like this person to know about your week?',
      'Try asking about a memory you share.',
      'Choose a moment when you can give the conversation your attention.',
      'Return to a small ritual you both enjoy.',
      'What has each of you been missing lately?'
    ],
    'repair-bond': [
      'Decide what you’d like to take responsibility for.',
      'Consider asking when they’d welcome a conversation.',
      'What could you acknowledge without trying to settle everything today?',
      'Recall a time you were able to listen to each other.',
      'What part of the disagreement might each of you remember differently?'
    ],
    'dating-profile': [
      'Describe one moment from a day you’d enjoy sharing.',
      'Try a small detail that gives someone a way to start a conversation.',
      'Which part of the profile feels like too much work to maintain?',
      'Keep the line that sounds most like you when you say it aloud.',
      'What would you ask someone who wrote this profile?'
    ],
    'ask-someone-out': [
      'Choose something specific you’d enjoy doing together.',
      'Try bringing up an interest you already share.',
      'Leave room for the other person to decline or suggest another day.',
      'Think of an invitation you enjoyed receiving.',
      'How might the plan fit into the week they’ve described?'
    ],
    'meet-someone-new': [
      'Make time for an interest you’d enjoy sharing with someone.',
      'Try joining a group that meets near somewhere you already go.',
      'Would a smaller gathering feel easier to enter?',
      'Return to a place where you’ve enjoyed talking to new people.',
      'What could help someone else feel welcome?'
    ],
    'define-relationship': [
      'Name one thing you’d like to understand about where you stand.',
      'Try describing what a good ordinary week together looks like.',
      'Which question deserves more time than you have today?',
      'Remember when it felt easy to talk about what you wanted.',
      'What do the words you’re using mean to each of you?'
    ],
    beautify: [
      'Choose one corner you’d like to enjoy looking at.',
      'Try moving a favorite object into a place you pass often.',
      'What could you take away to make the room feel easier to use?',
      'Borrow a color or texture from a space you already love.',
      'Look at the room from the spot where you spend the most time.'
    ],
    garden: [
      'Start with a slow walk through what’s growing.',
      'Notice how the light changes in a patch you’d like to plant.',
      'Choose one part of the garden to tend in the time you have.',
      'Return to a small task you enjoy doing by hand.',
      'What needs attention now, and what can wait for another season?'
    ],
    'deep-clean': [
      'Choose the surface you’d most like to see clear.',
      'Try working around the room in a different order.',
      'Which corner would feel worth finishing if that’s all you get to?',
      'Use the sequence that made the last round easier.',
      'How much time do you want to leave for putting everything back?'
    ],
    budget: [
      'Pick a question you want your records to answer.',
      'Try grouping the past week’s purchases by what they were for.',
      'Choose one category to look through at a time.',
      'Bring back a way of keeping track that you found easy to use.',
      'Compare what you planned with what the week actually cost.'
    ],
    'big-purchase': [
      'Describe what you’d like this purchase to make easier.',
      'Think of a way to try it out as part of an ordinary day.',
      'Which question would you want answered before you decide?',
      'Remember a purchase you still enjoy using years later.',
      'How would the longer commitment fit alongside what you need today?'
    ],
    'settle-debts': [
      'Gather the dates and amounts you want to review.',
      'Try putting the important dates on a single page.',
      'Which detail still needs checking?',
      'Use a record you’ve found easy to keep up to date.',
      'Compare your notes with the latest statement.'
    ],
    divination: [
      'Begin with a question grounded in an event from your day.',
      'Try drawing the first image that comes to mind.',
      'Stay with a single symbol for this sitting.',
      'Return to an image you’ve kept thinking about.',
      'What other reading would fit the same image?'
    ],
    'set-intention': [
      'Name something you’d like to make time for this week.',
      'Try putting your intention in the words you’d use with a friend.',
      'What could you take off the list to make room?',
      'Return to an intention you’ve enjoyed putting into practice.',
      'How would this intention change an ordinary afternoon?'
    ],
    'launch-venture': [
      'Choose the first group you’d like to show this to.',
      'Try a small preview and invite one specific kind of feedback.',
      'Which part of the launch could wait until after the first release?',
      'Use a way of introducing your work that’s felt natural before.',
      'What might a first visitor need to know before they start?'
    ],
    'sign-contract': [
      'List the points you want to understand before you decide.',
      'Try describing the commitment in your own words.',
      'Which part deserves a second look or a question?',
      'Use a review process you’ve found helpful before.',
      'What is each person expecting from the other?'
    ],
    'move-home': [
      'Picture the first morning you’d like to have in the new place.',
      'Try walking through a familiar routine in the new space.',
      'Which box can wait until after your first night?',
      'Choose something familiar to unpack early.',
      'How will the change affect the other people in your day?'
    ],
    'begin-partnership': [
      'Name the first thing you’d like to do together.',
      'Try a small shared project to see how you like working together.',
      'Which expectation needs a clearer agreement?',
      'Recall what you’ve already enjoyed doing as a pair.',
      'How does each of you picture the first month?'
    ],
    'first-draft': [
      'Start with the sentence you keep turning over in your head.',
      'Try writing the opening as a letter to one person.',
      'If the opening is taking all your time, skip ahead to the scene you can already see.',
      'Pick up the last paragraph you enjoyed writing and follow it for ten minutes.',
      'Read a paragraph aloud and listen for where a reader might want an example.'
    ],
    'edit-revise': [
      'Choose one paragraph to revise before you reread the whole piece.',
      'Try moving your favorite line to the top of the page.',
      'Set aside the passage you keep rewriting and make one easy cut elsewhere.',
      'Read the clearest paragraph aloud and borrow its rhythm for the next one.',
      'Compare the first and last sentences to see whether they belong to the same piece.'
    ],
    'train-hard': [
      'Choose the part of the workout you most want to make time for today.',
      'Try a different warmup and notice how the first few minutes feel.',
      'What would a shorter version of this session look like if you needed one?',
      'Repeat a session you enjoyed and notice when you feel ready to stop.',
      'How much time do you want to leave for recovery after this workout?'
    ],
    endurance: [
      'Choose a route you can settle into for a while.',
      'Try taking a familiar route in the other direction.',
      'Pick a place where you can turn back early if you want to.',
      'Recall a pace you could sustain comfortably and start there.',
      'Leave as much room for the way home as for the way out.'
    ],
    'gentle-movement': [
      'Begin with a movement you look forward to doing.',
      'Try moving to a favorite song and see which pace feels comfortable.',
      'On a crowded day, would a few minutes between plans be enough?',
      'Go back to a stretch or a path that felt good last time.',
      'Notice when your pace starts to follow someone else’s.'
    ],
    'deep-work': [
      'Write down the question you want this stretch of work to answer.',
      'Try working through the hardest part on paper first.',
      'Pick a piece of the problem that fits the time you actually have.',
      'Recreate the conditions of your last good stretch of concentration.',
      'Which part needs your full attention, and which part could use another pair of eyes?'
    ],
    'deep-study': [
      'Start with a question you’d like to answer in your own words.',
      'Try explaining a new idea with an example from your day.',
      'Stay with one difficult passage and leave the rest for another sitting.',
      'Go back to a useful example and see what else it explains.',
      'Compare two explanations of the same idea and note where they disagree.'
    ],
    strategize: [
      'Start with the decision that would change what you do tomorrow.',
      'Sketch a second route to the same goal.',
      'Which part of the plan could wait a week?',
      'Look at a plan that worked before and reuse the part that made it manageable.',
      'What would someone affected by this plan change about it?'
    ],
    'creative-practice': [
      'Start a small study with the material already in reach.',
      'Make a second version with one surprising change.',
      'Try working with a single tool for a few minutes.',
      'Return to a shape, sound or gesture you’ve enjoyed using before.',
      'Put two versions side by side and notice which one you want to keep working on.'
    ],
    'finish-polish': [
      'Choose one detail that would make this feel finished.',
      'Try removing one element and see what becomes clearer.',
      'Decide where you’ll stop before you begin another pass.',
      'Repeat the finishing step that helped you put the last piece down.',
      'Step back and look at the whole piece before you change another detail.'
    ],
    'admin-errands': [
      'Start with the message or errand that’s holding up another task.',
      'Could you take care of two errands on the same trip?',
      'Give the most tangled item its own time and set the rest aside.',
      'Use a familiar checklist for the things you do each week.',
      'Check which tasks are waiting on someone else before you start chasing them.'
    ],
    'call-family': [
      'Who would you like to tell about something that happened today?',
      'Try sending a photo or a voice note as a way to start a conversation.',
      'If there’s no room for a long call, would a short check-in feel right?',
      'Make time for a conversation at an hour that’s worked for both of you.',
      'Ask what the other person has been wanting to talk about.'
    ],
    network: [
      'Begin with someone whose work you genuinely want to ask about.',
      'Try following up on a detail from your last conversation.',
      'Keep the invitation small enough for someone to answer easily.',
      'Return to a group where conversation has come easily before.',
      'What would you enjoy offering the person you’d like to meet?'
    ],
    host: [
      'Think of the people you want around the table before you plan the evening.',
      'Ask a guest to bring something they’d enjoy sharing.',
      'What could you leave out so you have time to sit with your guests?',
      'Bring back a small detail people enjoyed the last time you hosted.',
      'Check how your plans fit the guest who has the longest trip home.'
    ],
    'romantic-time': [
      'Suggest a little time together doing something you both miss.',
      'Try an invitation that leaves room for the other person’s idea.',
      'Would a shorter plan leave you both more room to enjoy it?',
      'Return to something you’ve both enjoyed on an ordinary day.',
      'Ask what kind of time together would feel welcome today.'
    ],
    intimacy: [
      'Ask what kind of closeness sounds good to each of you.',
      'Try sharing something you’ve been curious about together.',
      'Make room for either of you to slow down or change your mind.',
      'Talk about a moment when you both felt at ease.',
      'Where do your wishes overlap today?'
    ],
    'deep-rest': [
      'Choose a time when you can put the day’s work out of sight.',
      'Try leaving the first few minutes of your break unplanned.',
      'Which demand could wait until after you’ve had a break?',
      'Return to the part of your evening routine you find most restful.',
      'Notice the difference between having time off and feeling rested.'
    ],
    retreat: [
      'Set aside a stretch of time when nobody expects a reply.',
      'Try spending a familiar break somewhere quieter.',
      'Could a few minutes alone fit between two commitments?',
      'Return to a place where it’s been easy to be alone.',
      'How much quiet would you like before you rejoin the people around you?'
    ],
    meditate: [
      'Begin by noticing where your attention goes when you sit down.',
      'Try listening to the sounds furthest away from you.',
      'If sitting for a while feels like a lot, start with three breaths.',
      'Return to a quiet practice that has felt natural before.',
      'Notice when you want to change something about the way this moment feels.'
    ],
    journal: [
      'Begin with one detail from the day that keeps coming back to you.',
      'Try writing a question in the margin and following it for a page.',
      'Let a few lines count if a whole page feels out of reach.',
      'Revisit an entry you remember and write what has changed since then.',
      'Describe the same moment from two points of view.'
    ],
    release: [
      'Name one obligation you’d like to reconsider.',
      'Try leaving a familiar slot in your day open.',
      'What could you do less often without giving it up entirely?',
      'Think back to the last thing you felt ready to put down.',
      'What would you miss if you let this go?'
    ],
    cook: [
      'Start with the ingredient you most want to eat today.',
      'Try one small change to a meal you know by heart.',
      'Choose the version of dinner that leaves you time to sit down.',
      'Return to a meal you’ve enjoyed making on an ordinary night.',
      'What would you make if you planned for tomorrow’s lunch too?'
    ],
    'see-friends': [
      'Who comes to mind when you picture an easy afternoon together?',
      'Invite a friend along on something you were already planning to do.',
      'Could a short walk together fit where a whole evening won’t?',
      'Bring back a ritual you and a friend used to look forward to.',
      'Ask which part of the week feels least crowded for both of you.'
    ]
  };
  return prompts[act]?.[[0,60,90,120,180].indexOf(angle)] || '';
}
