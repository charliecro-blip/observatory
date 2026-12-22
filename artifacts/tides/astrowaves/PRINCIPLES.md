# Astrowaves principles

Every change to Astrowaves (a screen, a reminder, a line of copy, an ad, a metric) is checked against these
five before it ships. They are working rules for this app, each with the places it already shows up, so that
"does this follow the principles?" has a concrete answer.

The job comes first: people hire Astrowaves to make room for something they keep meaning to do, at an hour
when the sky is on their side. Astrology is how the hour is chosen; it is never the thing being sold.

## 1. Jobs to be Done (Clayton Christensen, Bob Moesta)

People hire a product to make progress in their own life. For Astrowaves that progress is the gym session,
the sit, the hour of painting.

- Every screen leads with the person's activity, in their own words, and puts the sky second.
  Today's pick card reads "Getting to the gym · 5:32 pm", with the planet underneath.
- Catalog names ("Move / exercise") never appear where the person's own words exist (Find a time chips,
  explanations, the Almanac).
- Setup asks what they want to do more often before anything about astrology, and asks only that and a place.
- Ads sell the stuck moment ("the thing you keep meaning to do"), never astrology as such.

## 2. The prompt and the first step (BJ Fogg's behavior model)

A behavior happens when a prompt arrives while motivation and ability are both high enough. Astrowaves is a
prompt with a reason attached: the sky gives a reason at the moment the reminder lands.

- The reminder is the product. It names the activity, the time and the reason, and ends with the smallest
  first step ("To start, put on your gym clothes."). The steps live in `GOALS[...].step` in `plan.js` and
  reach the phone reminder, the Scriptable reminder, the calendar event and Today's pick card.
- Ability is respected: busy calendar times are never offered, waking hours are honored, and the wind-down
  before sleep holds no high-effort waves.
- Celebrate right after. Marking a wave is one tap, and the answer is recognition in the activity's own terms
  ("Nice work, that makes 3 times this week for getting to the gym.").
- A skip carries no guilt and points to the next good time ("No trouble, the next good time is tomorrow at
  7:25 am.").

## 3. Calm technology (Amber Case)

Technology should need the smallest possible amount of attention, inform and create calm, use the periphery,
keep working when it fails, and use the minimum needed.

- One card per activity on Today; every other time folds away. The day chart labels only those picks.
- Today can teach or ask about the app once per visit. News comes first, then the tour, a goal, a daily hint
  and the request to share stats. Dismissing one leaves room for the activity. A check-in takes priority
  and keeps the other cards out of the way for that visit.
- A new page load or half an hour away from the app starts another visit. Switching tabs briefly, changing
  permissions and coming back from another screen in the app keep the same visit.
- The best Astrowaves is the one opened least: reminders, a widget, events on their own calendar.
- No streaks, red badges, countdown pressure or "you missed" language. An empty day is a valid answer.
- It degrades quietly: the web version works without the phone app, calendar files carry their own alerts.
- Words read like a weather report: conditions, never promises.

## 4. Make people good at the thing (Kathy Sierra, *Badass*)

People don't want to be good at the app; they want to be good at what it helps them do. Their attention is
scarce, so the app teaches one thing at a time.

- Progress is counted in their activities, never in app use. The Almanac leads with each activity's count this
  week and this month; patterns are phrased as "Of the 12 times you caught a wave, 6 were Mars waves".
- Teaching happens where it matters: every line under "The sky behind it" opens one plain explanation of why
  it suits this activity. One new feature a day in the first week, skipped if they already found it.
- Over time the person becomes the expert on their own timing; the app reports what they did, not a verdict.

## 5. Measure the behavior (the Headspace lesson)

In Irrational Labs' Headspace work, a change that raised app opens did not raise meditation days. Opens are
not the goal.

- The number that matters is waves caught or done another time. The stats page leads with it.
- An ad, a feature or a notification change is judged by whether people did the thing more, never by opens
  or time in the app.

## The checks before anything ships

1. Does it lead with the person's activity in their words?
2. Does the prompt come with a small first step, and is the follow-up one tap with recognition?
3. Does it ask for less attention than before, and is it the only thing asking on that screen?
4. Does it report progress at the activity, or teach one thing at the moment it matters?
5. Would we measure it by what people did, not by how often they opened the app?
6. And the house rules: describe conditions, never promise outcomes; no disclaimer where the design can be
   fixed; the no-ai-slop pass on every string.
