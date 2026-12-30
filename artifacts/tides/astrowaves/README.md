# Astrowaves source

Astrowaves suggests times for a person's activities from the sky over their city. The web app and iPhone beta use the same engine.

- **Web** at `compass.day/waves` uses `static/waves/index.html` and `static/waves/core.js`.
- **iPhone** uses Capacitor. The TestFlight app packages the web interface, the engine and the local fonts with `native/build-www.py`. The bridge in `native/host.js` handles the device calendar and notifications.
- **Legacy Scriptable** still uses `static/today/starswell.js` and the loader in `static/today/SETUP.md`. Its fallback screens and calendar links work differently.

The device calculates the timing.

## Type

Astrowaves uses Gloock at regular weight for headings and prominent times,
and Newsreader for reading and controls. Both builds load the same files
from `static/fonts/astrowaves`, including the genuine Newsreader italic.
The Google Fonts subsets and their licenses live together there.
Both builds use the Compass symbol files. Noto Sans Symbols 2 supplies
the Sun and Pluto’s bident, and Noto Sans Symbols supplies the other
eight planets and the zodiac signs.

The Compass interface keeps its own type system when showing a suggestion
on Today. Baar Sophia sets page titles, Spectral sets readings and italic
dates, Geist sets controls, and Geist Mono sets clock values.

## Compass Today

The signed-in day view calls the same `static/waves/core.js` through
`static/waves/compass-worker.js`. When you schedule a task, habit or event,
`findTime` can use the Compass location and waking hours even without
Astrowaves setup. The separate activity list uses
`plan` after the account opts in to this browser’s Astrowaves settings. It respects the
saved place, hours, chart preference, free view and activity labels. The iPhone app has
its own storage.

Calendar checks pass only busy start and end times into the worker. A failed calendar
read suspends suggestions. Today rechecks whole minutes, the entire activity and the
two hours before bedtime for high-effort activities. Both the calendar list and Compare
times use those same available picks.

Saving a time creates an ordinary Compass event. It can link to a task or a habit.
A task has one appointment. Habits can recur, and their checkboxes in the calendar
and the list both update the same habit log. Removing an appointment preserves
the task, its deadline and the habit log.

If another meeting moves into a booked time, Today marks the overlap while
it still affects the day. Choose Change time to see the next gap or check
with Astrowaves. The search leaves out the event being edited. For a linked
activity it uses the saved location, activity preference and waking hours.
Save changes updates that event in place and keeps the links intact.

Only this browser remembers which saved event belongs to which Astrowaves activity.
The index is per Compass account and date. On a visit from Today it lets Week
show an existing booking and return to that event. Hiding suggestions leaves
saved events alone. Compass does not write to Google Calendar.

Astrowaves log is a separate, explicit action. It appends an activity or skip to
the same web record used by the Almanac. A Compass entry carries no account id,
chart, or claim that a specific wave was caught. Undo applies to the latest
Compass entry for that activity today. A newer entry from the web app stays
untouched. Recording a task or habit never writes an Astrowaves entry by itself.

An active visit from Today can show a check-in after a linked appointment
has ended. A matching suggestion the person saw in Astrowaves can be
marked as used. If the time moved or there was no matching suggestion,
the person can log the activity separately or skip it. This question
stores no appointment time, and the separate log gets no wave credit.

## Moving between the two web apps

See [Using Compass and Astrowaves together](COMPASS.md) for the daily paths.
The web app on Compass shares the origin of the dashboard. Handled by
`src/lib/waveVisit.ts`, `src/hooks/useWaveVisit.ts` and `web/app.html`, the
three records below use session storage. Names and identifiers stay out of URLs.

| Record | Contents and lifetime |
| --- | --- |
| `compass:astrowaves:visit` | Destination and optional category, duration or wave ID. Seven local dates of busy intervals, plus category and time for linked bookings. Never event names. Availability expires after ten minutes. |
| `compass:astrowaves:resume` | Unsaved Compass fields and original task or habit ID, read by Compass on a matching return or browser Back. Bound to account, visit and local day. |
| `compass:astrowaves:review` | One proposed activity, instant, duration, time zone and explanation, or a request to return to an existing booking or enable Today. Only a signed-out selection may pass through sign-in. |

A visit or proposal expires after two hours. Normal return consumes all three.
An independent visit to `/waves` never reads a previous calendar. The web and
native builds share source, so keep these behaviors behind `COMPASS_WEB`.
On the phone, the host owns calendar access, reminders and saved state.

The review fetches the current calendar for the proposed local date. A changed
Google connection or a failed read prevents saving. Google remains read-only.
A guarded Compass write checks overlapping Compass events and linked tasks
inside the same per-account transaction as the insert or update. The database
cannot lock a third-party calendar. The calendar file is a separate option
for anyone, including guests. It uses the displayed minute and selected length.

## Files

| File | What it does |
| --- | --- |
| `sky.js` | Astronomy: planetary hours, angle crossings, chart angles, the lunar timeline (perfections, void Moon) |
| `rulebook.js`, `rules.json`, `doctrine.json` | Which planets, hours, signs and aspects suit each activity |
| `engine.js`, `core.js` | Hour-level evidence and the older sky reading |
| `plan.js` | The planner. `plan()` finds waves, `moment()` gives the sky right now, `tides()` and `spans()` give multi-day waves, `natalPositions()` sets up your-chart waves |
| `plan-main.js`, `widget-shell.js` | The Scriptable app: widgets, notifications, calendar and the bridge to the web interface |
| `search.js` | Activity phrases and local dates for one-off searches |
| `web/app.html` | The web interface source |
| `chart-reading.js` | Descriptions for a planet, activity and local crossing |
| `web/almanac.js`, `web/journal.js`, `web/almanac.css` | Local evidence, timing preferences, notes and their presentation on the web |
| `web/record.js`, `web/compass-chart.js` | Reviewed import of an exported record and a separate copy of a signed-in Compass chart |

## Build

```sh
cd artifacts/tides/astrowaves
npm i --no-save astronomy-engine        # bundle.py inlines its browser build
python3 bundle.py                        # writes starswell-core.js
cp starswell-core.js ../static/waves/core.js
python3 mkplan.py                        # writes StarswellPlan.js (the phone bundle)
cp StarswellPlan.js ../static/today/starswell.js
python3 web/build.py                     # writes ../static/waves/index.html from web/app.html
```

## How a wave is found

1. **Crossings first.** A planet the activity needs, crossing the Ascendant, MC, Descendant or IC, gives a 15-minute window (5 minutes before the crossing to 10 minutes after). Weight is the planet's weight for the activity × the angle's weight × the angle's fit for the activity (table below).
2. **Then the rest of the sky.** Lunar aspects to the activity's planets within two hours, the planetary hour, the rising sign, the Moon's sign and the void Moon (counted against or for, depending on the activity) all add or subtract.
3. **Hours as a fallback.** Strong planetary hours fill in where crossings are thin.
4. **Tiers.** Every good wave is shown. The strongest few, one a day at most, up to how often the person wants the thing, are marked **strong**, and only where the calendar is open. The rest are **supportive**. A wave the calendar already holds stays in the list with the event's name (`clash`) and never gets an unasked-for reminder. A day with no wave is **open for practice**.
5. **Multi-day waves.** `tides()` scores whole days from day-level conditions: the Moon's sign, the day's ruler, aspects between the activity's planets, the Moon's aspects that day, and how much of the waking day the Moon is void. Aspects between two slow planets count lightly, because they last for weeks. `spans()` joins runs of good days, judged against that activity's own range, into one wave such as "Saturday to Sunday".
6. **The sky right now.** `moment()` scores every activity for one moment, names the moment by its strongest angular planet (falling back to the hour's ruler), and says what comes next.
7. **Your chart (optional).** A relevant planet’s position at birth can cross a local angle. The planner can use the crossing as its own wave or add weight to a nearby one. Now uses the strongest nearby crossing for the chosen activity, including a crossing that just passed.

### Personal timing on the web

`plan.js` produces a `chartHits` entry for each contributing crossing. Its planet, angle, UTC instant in milliseconds and role travel with the suggestion. The calling view looks up the birth degree only to render the explanation. `chart-reading.js` maps the activity’s existing planet weights to short descriptions.

| Role | What changes |
| --- | --- |
| `now` | Only the strongest eligible crossing counts. Its contribution is capped at 1.5 points, stays at full weight within ten minutes and falls to zero by forty minutes either side. `chartBonus` records the amount actually awarded. |
| `near` | The existing planner adds 1.5 points to a wave whose peak is within twenty minutes of the crossing. Its suggested start stays the same. |
| `peak` | The birth position crossing supplies a start of its own. Smaller waves remain searchable. |
| `also` | Two suggestions share a displayed minute. The other suggestion supplies context without a second score. |

The activity city sets the local angles. A manual birth entry uses the selected birth time zone. At `/waves/#chart`, a signed-in Compass user can review and save a single copy of their birth details. The app uses the UTC offset returned for the birth and marks unknown times as noon estimates. Edits in the two apps are independent. Pausing removes the chart from Astrowaves calculations and Compass Today suggestions without deleting the record. Replacing the birth instant retires reminders tied to the old chart and keeps the notes.

### You and the first reading

Open `/waves/#you` or add the optional chart after the first suggestion. `web/you-reading.js` keeps the current activity in memory. The two links above the reading use the same `momentAt` and `pickFor` as Now and Today. For an upcoming transit the finder opens on the exact pass date when available or on a sampled date within the pass. A placement links to an available wave only when a chart hit actually set its peak or contributed to its score.

`web/transits.js` compares the longitudes of the moving Sun, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune and Pluto with the birth positions already linked to this particular activity by `ACTS_PLANETS`. Without a birth time, these readings use the noon estimate and omit the birth Moon. The faster moving Moon is covered by the daily planner. The long view checks 0°, 60°, 90°, 120° and 180° at 2° tolerance for the Sun through Mars and 1° for Jupiter outward. The tolerances and display order are editorial choices. Entry, exit and exact crossings are refined against `Sky.eclon` to within a minute. Dates use the activity city. Unresolved edges stay open. The view shows up to three current contacts ranked by activity weight, proximity and duration class, then the first three entries within 30 days. It never adds to the wave score.

`web/you-prompts.js` supplies a question or experiment for each activity and angle. The linked sign is fixed at birth. The changing sky, the local daily crossings and a person's own timing answers are separate evidence. No reading trains on free text.

### Device sync

Sync is optional. Start at `/waves/#sync` in a signed-in Compass browser, choose Add a device, then enter its code on the second device. Verify the six digits on both screens before approving. Web browsers can pair today. The bundled iPhone app needs a version that includes the sync UI. Editing a web page cannot update an existing TestFlight installation. The iPhone build script assembles the same UI locally. Keep `[web only]` in the main commit title while distribution is on hold.

`web/sync-record.js` selects chart inputs, activities and Almanac entries, including private notes. `web/sync-protocol.js` uses the last acknowledged copy to merge incoming changes and retries a stale revision. Notes and timing answers can change independently. Two conflicting edits require a choice. The client saves locally before sending and checks the local version again before applying an incoming update. The optional `aw-sync-v1` record holds the device grant, key and acknowledged state outside `astrowaves-web`. Keep both out of diagnostics. Only the selected data reaches the encrypted payload. Preferences, current location, calendars, Compass authentication and usage reporting stay separate.

`web/device-crypto.js` uses Web Crypto AES-GCM for the record, authenticated to its id and revision. An invitation lasts ten minutes and only requests an exchange. The two devices derive a comparison number and a separate wrapping key using ephemeral P-256 ECDH and HKDF. The server holds ciphertext and hashed grants, with invitation rows replaced on a new request or deleted on completion, cancellation or cleanup. See `artifacts/api-server/src/routes/waveSync.ts` and `lib/db/src/schema/waveSync.ts`. The account owner can remove another device or delete the server copy. A lost key can be replaced by pairing from a connected, authenticated browser. Signing in alone cannot restore a lost key. Revoking a grant does not clear offline copies.

Use `tests/waves-sync.test.ts` and `tests/waves-personal-transits.test.ts` without a database. The HTTP tests in `tests/waves-sync.integration.test.ts` require `TEST_DATABASE_URL` pointing to a disposable database with the current schema. They mint fresh test accounts and delete those rows on teardown. Never point these tests at production.

### The Almanac on the web

The browser reads existing `astrowaves-web` records in place. The separate iPhone installation can share its current export through **Almanac → Export my record → Copy**. Paste the record at `/waves/#record` or choose a text or JSON file. Review the counts and any activity name conflicts before adding entries. Duplicate waves and manual entries at the same instant are skipped. A different activity stays under All entries until someone links it. An export omits birth details, private notes and switches.

**Would you choose this time again?** applies to a caught wave or a start the user entered. A skip, a check-in timestamp, a booking, a note and the answer about doing it anyway cannot imply a preference. **Use my timing** starts off for each activity. The comparison at `/waves/#almanac` uses the last Yes or No per local day within an hour of a candidate start over 90 days. A preference needs two days and at least two thirds agreement. It can reorder two available starts on one day within one point of each other in the same tier. Cautions, calendar conflicts, bookings, saved waves and one-off searches are excluded. Scores and calendar entries stay intact.

Notes default to **Only in Almanac**. A person can choose to see one around the same hour, under the same sky condition, or when the same birth position meets the same local angle. Now and individual waves show the date first. Tap to see the note and its source entry.

For web changes, run `python3 bundle.py`, copy `starswell-core.js` to `../static/waves/core.js` and run `python3 web/build.py`. The web build adds the journal code and stamps the HTML and core URL together. From the repository root, run `tests/waves-personal-chart.test.ts` and `tests/waves-almanac.test.ts` with Vitest in all three CI time zones. A web-only merge must include `[web only]` in the final commit title to skip TestFlight.

### The planet and the angle together (a draft for Charlie to correct)

The planet gives the quality and the angle gives it a direction. Rising: the body, beginning. MC: work in the world, being seen. Setting: meeting someone. IC: home, roots, rest. Multipliers on a crossing's weight, from `FIT` in `plan.js`:

| Intention | Rising | MC | Setting | IC |
| --- | --- | --- | --- | --- |
| Meditation / quiet time | 1.0 | 0.8 | 0.9 | **1.3** |
| Move / exercise | **1.25** | 1.0 | 0.8 | 0.7 |
| Walk or yoga | **1.15** | 0.9 | 1.0 | 0.9 |
| Long run or ride | **1.2** | 1.1 | 0.8 | 0.7 |
| Deep work | 1.0 | **1.3** | 0.8 | 0.8 |
| Writing | **1.15** | **1.15** | 0.8 | 1.0 |
| Making art | **1.2** | 1.1 | 0.9 | 1.0 |
| Admin and errands | 0.9 | **1.25** | 0.9 | 0.9 |
| Calling someone | 0.9 | 1.0 | **1.3** | 1.0 |
| Romance | 0.9 | 0.7 | **1.35** | 1.1 |
| Downtime | 0.8 | 0.7 | 1.0 | **1.35** |
| Journaling | 1.0 | 0.8 | 0.9 | **1.2** |
| Cooking | 0.9 | 0.8 | 1.1 | **1.3** |

### Lead time and length, per activity

Reminders come this long before a wave, and calendar events default to this length. The activity can run past the wave: start on it and keep going.

| Intention | Reminder | Default length |
| --- | --- | --- |
| Meditation, journaling | 10 min | 20 min |
| Move / exercise, long run | 45 min | 60 to 90 min |
| Walk or yoga | 20 min | 40 min |
| Deep work, writing | 15 min | 90 to 120 min |
| Making art | 20 min | 120 min |
| Romance | 60 min | 120 min |
| Calling someone, admin, downtime | 10 min | 30 to 60 min |
| Cooking | 30 min | 60 min |

## Borrowed from Compass

Rules Astrowaves now shares with the main Compass app, so the two read the same sky the same way:

- **Open time first.** `plan()` takes the calendar's busy times and fills each day's slots with open waves before held ones, so an event can't push out an open wave nearby. Strong waves come only from open time. A calendar that wasn't read is no conflict. This follows Compass's election report (`PLAN-ASK-AND-ELECTIONS-2026-10-04.md`: calendar-confirmed open first, held strong times listed apart).
- **The same crossing is strong at most twice a week.** A planet crosses each angle once a day at nearly the same clock time, so without a cap one crossing (Mercury on the MC for study, say) was strong five days running. Further crossings of the same planet and angle stay supportive.
- **Hour waves start at wake.** An hour is kept when its middle is waking time, so it could begin before the person was up. It now starts at wake, and is dropped when less than 20 minutes is left.
- **A planetary hour can't make a wave strong on its own.** Compass's census found hours on 99% of activity-days, so they can only reinforce. An hour wave is marked strong only when a lunar contact backs it (`CENSUS-FINDINGS-2026-08-04.md`).
- **The last two hours before sleep are wind-down.** Movement, long sessions, deep work and admin get no waves there, and the sky right now marks them "close to bedtime" (`src/lib/approach.ts`).
- **Waking hours can cross midnight.** A day that ends at 1:30 am is taken at its word (`api-server/src/lib/waking.ts`).
- **Day scores use the activity's own planets.** Essential dignity, retrograde, tight aspects from benefics and malefics, and Moon phase, with Compass's weights scaled to this file's day scale (`api-server/src/lib/rareWindows.ts`). The longer view reports a stretch's percentile within its own horizon, so a claim like "top 3% of these 90 days" can be checked.
- **Almanac patterns stay quiet until there's enough to count:** ten caught waves, and four of a kind. They report counts, never a verdict (`src/components/FeltPattern.tsx`).
- **Today opens with the Moon in one sentence:** her sign, phase, void status and the next aspect she perfects (`src/lib/moonLine.ts`).

- **The activity table is Compass's own.** `rules.json` matches `api-server/src/lib/activityCorrespondences.ts` field for field (52 activities), and `modes.json` carries its activity modes. The retrograde objection counts in force only for an inception (a first date, a launch, a signing), suits a revision, and leaves everyday doing alone. To refresh both after a change in Compass, bundle that file with esbuild and write `ACTIVITIES` and `modeOf` out to these two files.

Still worth taking from Compass: the house layer of the activity table for natal tiers; the two-year rare-day notice (`RareMomentBanner`, about fourteen days a year); invitations that can be adjusted before you accept them (`GearChange`); conditional alternatives keyed to what the app can't know, like "if you're running empty" (`src/lib/alternatives.ts`); and the theme-aware planet palette (`src/lib/planetColors.ts`).

## The iPhone app (`native/`)

A Capacitor shell around the same web app, for TestFlight and later the App Store. `host.js` gives the app a native host: notifications are scheduled on the phone from a fresh plan whenever the app opens or the state changes, with gentle, saved and every-wave settings. New installs start with My plans only. Permission is requested when someone asks for a reminder or turns on an automatic mode. Existing choices stay in place. Busy times come from the calendar once the person allows access, chosen waves become calendar events with an alert at the activity's lead time, and the record exports through the share sheet. State stays in the web view's storage. App id `day.compass.astrowaves`.

The iPhone calendar plugin in this build takes a date range and returns events from all calendars. Filter by calendar ID on the phone before using events for the day view or reminders. The default list and the picker use the same choices. An explicit empty list skips the event query. Selected events stay in memory, including busy days marked all day. A failed read, a missing calendar or revoked access pauses timing suggestions until the person retries, chooses calendars or continues without a calendar. Confirm these cases on a phone, including a switch from one calendar account to another while the app is in the background.

After a requested reminder for a saved activity, the phone can ask how it went. A follow-up comes no earlier than fifteen minutes after both the suggested start window and the session have ended. Astrowaves uses the chosen length, or the activity's default. Automatic reminders and single searches get no follow-up. The phone keeps the dates of scheduled questions locally so a later refresh can honor the limit of one a day. The setting under **You → Ask how it went** leaves the original reminder in place. Turning it off keeps the activity available to log in the app.

Tapping a question opens Today at the matching suggestion. An open draft stays in place until the person returns to Today. The tap records no answer. After the activity ends, a question can remain on Today for twenty hours. A new visit begins on a page load or after thirty minutes in the background. A dismissal during the same visit leaves the space clear of further tips or requests to share stats.

**Start over** asks for confirmation. It clears this installation's Astrowaves profile, activity log, cached daily scores and any unsent statistics. The web version also removes the activity links and Today preferences for this shared browser profile. It keeps Compass accounts, unfinished forms and calendar events. A restored browser tab checks for a cleared or replaced profile before reusing its log. The iPhone bridge also drops locally saved reminder requests, removes this app's notifications and checks the pending queue again. Earlier feedback and shared statistics remain on the server.

Before TestFlight, try the first reminder before finishing setup. Decline access, open Settings, grant it and retry. Check the offered minute and lead time on the lock screen. Reopen between the alert and the end of the activity, then verify the question arrives after the session, opens the right time and disappears after a response. Repeat with **Ask how it went** off and with a session ending close to bedtime. Try a single event and a week with permission off and on. Calendar saves require a returned event ID. A reminder confirmation means iOS listed the request as pending. The app does not measure delivery. The simulated bridge in `tests/waves-phone.test.ts` covers denial, retries, unconfirmed requests and partially saved weeks.

```sh
cd native
npm ci
python3 build-www.py      # www/ from web/app.html, static/waves/core.js and host.js
npx cap sync ios          # copies www/ into the Xcode project
open ios/App/App.xcodeproj   # on a Mac, to run it in the simulator
```

`.github/workflows/astrowaves-ios.yml` compiles it for the simulator on every pull request that touches Astrowaves. On main it archives, signs and uploads to TestFlight once the App Store Connect secrets are set (listed at the top of that file).

Next for the native app: Home Screen and Lock Screen widgets (a WidgetKit extension reading the plan the app writes to a shared app group).

## What it should feel like

"Working out" means fire to one person, a long steady run to another and loosening up to a third, and each wants different planets. After someone names an intention, setup asks what they want it to feel like. Each answer points at an activity already in the shared table, so nothing new is invented (`FLAVORS` in `plan.js`):

| Intention | Feels like | Activity | Leads |
| --- | --- | --- | --- |
| Move / exercise | Hard and fiery · Long and steady · Loose and easy | train-hard · endurance · gentle-movement | Mars, Sun · Mars, Saturn · Venus, Moon |
| Meditation / quiet time | Soft and open · Still and solitary · Feeling it through · Letting something go | meditate · retreat · journal · release | Neptune, Moon · Saturn, Neptune · Moon, Mercury · Pluto, Moon |
| Romance | Close and tender · Heat | romantic-time · intimacy | Venus, Moon · Venus, Mars |
| Deep work | Heads-down work · Learning · Big-picture thinking | deep-work · deep-study · strategize | Saturn, Mercury · Mercury, Saturn · Saturn, Jupiter |
| Downtime | Sleep and soften · Alone and quiet | deep-rest · retreat | Neptune, Moon · Saturn, Neptune |
| Making art | Free and playful · Finishing something | creative-practice · finish-polish | Venus, Moon · Saturn, Venus |
| Calling someone | Close to home · Meeting people · Having people over | call-family · network · host | Moon, Venus · Mercury, Venus · Jupiter, Venus |

The app says it back: "For you, quiet time is soft and open, so Neptune and the Moon lead." It can be changed under You at any time. Once someone has caught eight waves for an intention, and another reading clearly fits the planets of those waves better, the almanac asks once whether to lean that way.

The chosen activity runs through everything: the planner, multi-day waves, your-chart waves, the sky right now, the time finder, the phone's rare-day note and the native app's notifications.

## When the Moon meets a planet

A lunar conjunction colors several hours plainly. When the Moon meets one of an activity's own planets (weight 0.8 or more), that is a wave for it, peaking at the exact meeting with an hour either side. Week and Today also show every meeting to everyone, whatever they track: "The Moon meets Mars · 11:24 am, in Virgo. The few hours around it are strong for hard training, a long run, intimacy or fixing things." `moonMeetings()` takes conjunctions from the lunar timeline and uses a window of three hours either side. It suggests activities from the shared table that weigh the met planet at 0.8 or more, everyday doing only. The New Moon (the Moon meeting the Sun) leads with setting an intention. A planet with no activity in the table gets no suggestion, and meetings that fall entirely outside waking hours are left out.

## Find a time

Open [Find a time](https://compass.day/waves/#find) directly, or use **Find a time** on Today. The web shortcut asks a new visitor for a city without making them set up a repeating activity. The city for that visit stays in memory. Someone with a saved profile uses its location, waking hours and optional birth chart.

Try “Call my sister Friday between 2 and 5 pm” or “Rehearse a talk Friday morning for 45 minutes.” `WaveSearch.read` matches the activity and separates the date, hours and duration from the label used in the calendar. The picker covers all 53 activities in `rules.json`. If a phrase is unfamiliar, the person chooses an activity. Choosing a saved activity explicitly restores its wording and timing preferences. The app keeps the search text out of URLs and usage reports. Only an explicit calendar export or review in Compass carries the chosen label out of the finder.

`findWaves` asks the daily planner for its shortlist and the individual hours and crossings in the same pass. **Highlights** shows the usual picks that fit. **All waves** also includes smaller positive signals and times normally lost when neighboring hours merge or a nearby wave ranks higher. A Moon sign alone supplies context. A vetoed hour never becomes a suggestion. The full session has to fit the requested hours, waking time, wind-down and any busy intervals supplied by the calendar. An hour in progress can start after a meeting. An exact crossing stays at its own minute.

For a saved activity, open a date in Week and choose the activity under **All waves**. The chart, arrow controls and list choose the same minute. Smaller waves stay out of automatic reminders, the regular daily picks and Plan my week. The longer searches rank days with the selected activity before looking for individual starts. Compass continues to use `findTime` in its scheduling worker.

The web build gives the engine script the same revision as the page. Include `[web only]` in the **main commit title** for a web release that should only test the iPhone simulator. A regular iPhone release follows its own TestFlight workflow.

## Beta access

The beta opens all features by default, without a trial prompt. People who turned on the earlier limited preview can turn it off under You. This release makes no change to billing.

With no birth time, the app explains the noon estimate and leaves the field blank. The web app, the local Compass worker and iPhone reminders use chart timing when supplied.

The beta includes the following features.

- **Plan my week.** The next seven local dates respect the selected activity filter. For each activity the proposal shows at most one suggestion per day. The planner counts completed activities and known upcoming Compass reservations against the goal for each calendar period. Weeks start on Monday. The list caps weekly and monthly picks at the chosen frequency, including visible reservations. An activity without a goal has one optional suggestion, initially unchecked. Both builds check for overlapping times before adding anything. A web calendar file needs to be imported. On iPhone, check the count of events added before retrying.
- **The longer view.** Thirty and ninety days ahead, with runs of good days for placing bigger things.
- **Patterns in your almanac.** The app needs ten caught waves with a planet recorded and at least four of a kind before describing a pattern.
- **Room for more.** Up to twelve activities in the planner.

## Beta

- **Tell Charlie.** The version shown under You travels with voluntary feedback. A web revision comes from the page and timing engine used in the build. TestFlight builds use the workflow run number. Only the open form holds the random receipt for a retry. A new message can use the same words. Deploy the compatible feedback handler first for retry protection. An old client can keep sending without a receipt.
- **Reporting.** View `/waves/stats.html` as admin. The summary uses voluntary reports. Different browsers and the phone are separate installs. A “log” comes from a check-in or a manual entry in Now or Almanac. Taps that fail, skips, and manual logs that an older build left unclassified do not count as completed activities. Compass task completions and local Compass logs send no Astrowaves stats.
- **First two weeks.** The first non-setup report starts the clock. The selected period determines which installs just finished 336 hours of reporting. We look for an activity in each half and count each install once, even if it sent many logs. “Same category” means a catalog match, so two different writing projects can match. The separate pending count includes all younger installs. This measures reporting, not whether a particular tester acted, updated the app, used a reminder, or needed help.
- `compass.day/waves/beta.html` offers web and TestFlight entry, with the older Scriptable setup under its own heading. A fixed example such as `#try-write` prefills the activity for a new visitor. With an existing setup it opens a one-time search. The fragment is discarded and never saves or replaces an activity. The sample times use the planner for Austin on Dec 28, 2026 at 5:30 am CST, 7 am to 10:30 pm waking hours, default activities, no chart or calendar.
- The web app installs to the Home Screen (`manifest.json`, icons from `web/icon.svg`; regenerate the PNGs with `node web/mkicons.js` from a folder that has Playwright).
- **Tell Charlie** (under You, and "This doesn't fit" on any wave) posts to Compass's existing `/api/feedback` with kind, note, screen, viewport, build and the wave's id. Read them with `GET /api/feedback` as admin, filtering on `surface` starting `astrowaves`.
- **Today is one of the good ones** appears when an intention's day ranks in the top 2% of the next four months and today is the crest of its stretch. It's computed once a day on the device and cached (Compass's `RareMomentBanner` rule).
- **Now** adds three conditional picks keyed to what the app can't know: running empty, wanting company, needing to move (Compass's `alternatives.ts`).

## Editorial rules

Astrowaves offers invitations, not instructions. It never says a chance was missed, never uses urgency, never treats a weak score as a reason not to do something necessary, and never equates catching a wave with succeeding at the activity. Notifications describe conditions and don't promise outcomes.
