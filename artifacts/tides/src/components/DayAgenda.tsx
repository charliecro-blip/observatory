import { useState } from "react";
import DayCalendarConnection from "./DayCalendarConnection";
import { FiArrowUpRight, FiBarChart2, FiCalendar, FiChevronRight, FiEdit2, FiList, FiPlus } from "react-icons/fi";
import { useTimeFormat } from "@/contexts/preferences-context";
import { useDayWrite, type CompassDayData } from "@/hooks/useCompassDay";
import { comparisonAxis, overlaps, planHabitId, upcomingConflict, type Commitment } from "@/lib/compassDay";
import { otherSuggestions, waveReason, type WaveGap, type WavePick } from "@/lib/dayWaves";
import { planetColor } from "@/lib/planetColors";
import AstrowavesLink, { VisitStatus } from "./AstrowavesLink";
import { useVisitDraft, type WaveVisit } from "@/hooks/useWaveVisit";
import { DayCheck, HabitLine, TaskLine } from "./DayLists";
import type { ScheduleTarget } from "./DaySchedule";

type OpenSchedule = (target: ScheduleTarget) => void;

function CalendarItem({ item, day, open }: { item: Commitment; day: CompassDayData; open: OpenSchedule }) {
  const mark = useDayWrite(day.testerId, "plans");
  const fmt = useTimeFormat();
  const plan = item.kind === "plan" ? item.plan : null;
  const habitId = planHabitId(plan);
  const habit = habitId && day.habits.data?.find(h => h.id === habitId);
  const event = item.kind === "google" ? item.event : null;
  const tasks = item.kind === "plan" ? item.tasks : [];
  const activity = plan && day.waves.progress.find(p => p.want === day.waves.links[plan.id]);
  const finished = tasks.length ? tasks.every(t => t.done === "true")
    : habitId ? habit && habit.doneToday : !!plan?.completedAt;
  const active = !item.allDay && item.start <= day.now && item.end > day.now;
  const instant = item.start === item.end;
  const googleNote = event?.reference ? " · For reference" : instant ? " · No time reserved"
    : event?.busy === false ? " · Marked free" : "";
  const before = item.start < day.schedule.bounds.start;
  const after = item.end > day.schedule.bounds.end;
  // Only the task list tells us whether a calendar entry owns a task.
  // Until then, show the time without offering to complete the wrong record.
  const linksKnown = !!habitId || day.tasks.isSuccess;
  const editable = item.kind === "plan" && !before && !after && !item.plan.adHoc && linksKnown;
  const conflict = day.calendarReady && !finished && upcomingConflict(item, day.schedule.busy, day.now);
  return (
    <li className="cd-entry" id={item.key} data-current={active} data-editable={editable}>
      <div className="cd-hour">
        {item.allDay ? (instant ? "Date only" : "All day") :
          <><time dateTime={new Date(item.start).toISOString()}>{before ? "Yesterday" : fmt(new Date(item.start))}</time>
            {!instant && <small>{after ? "Tomorrow" : fmt(new Date(item.end))}</small>}
            {active && <span className="cd-current">Now</span>}</>}
        {editable &&
          <button type="button" className="cd-icon cd-edit" onClick={() => open({ kind: "edit", item })}
            aria-label={"Edit event " + item.title} title="Edit event"><FiEdit2 aria-hidden /></button>}
      </div>
      <div className="cd-entry-body">
        {tasks.length ? (
          <>
            {tasks.map(t => <TaskLine key={t.id} task={t} day={day} timed />)}
            {tasks.every(t => t.title !== item.title) && <small>{item.title}</small>}
            {plan && !!day.waves.links[plan.id] && <small>Saved from Astrowaves</small>}
          </>
        ) : habitId ? (
          <>
            {habit ? <HabitLine habit={habit} day={day} timed /> : (
              <div className="cd-item">
                <div className="cd-item-text">
                  <span className="cd-title">{item.title}</span>
                  <small>{day.habits.isPending ? "Loading habit…" : day.habits.isError ? "Couldn’t load habit." : "Habit no longer active"}</small>
                </div>
              </div>
            )}
            {plan && !!day.waves.links[plan.id] && <small>Saved from Astrowaves</small>}
          </>
        ) : (
          <div className="cd-item" data-done={!!plan?.completedAt}>
            {plan && !plan.adHoc && linksKnown && <DayCheck name={plan.title} done={!!plan.completedAt} pending={mark.isPending}
              onClick={() => mark.mutate({
                url: "/api/planning/windows/" + plan.id + "/complete",
                method: "POST", body: { done: !plan.completedAt },
              })} />}
            <div className="cd-item-text">
              {event?.htmlLink && /^https:\/\//i.test(event.htmlLink)
                ? <a className="cd-title" href={event.htmlLink} target="_blank" rel="noopener noreferrer">
                    {item.title} <FiArrowUpRight aria-label="Open in Google Calendar" /></a>
                : <span className="cd-title">{item.title}</span>}
              <small>{event ? (event.calendarName || "Google Calendar") + googleNote
                : plan?.adHoc ? "Logged in Compass" : plan && !!day.waves.links[plan.id] ? "Saved from Astrowaves" : "Compass"}
                {event?.location && " · " + event.location}
              </small>
              {mark.isError && <p role="alert">Couldn’t update this event.</p>}
            </div>
          </div>
        )}
        {conflict && (
          <div className="cd-overlap">
            <span role="status">Overlaps {conflict.title}</span>
            {editable && <button type="button" onClick={() => open({ kind: "edit", item })}
              aria-label={"Change time for " + item.title}>Change time</button>}
          </div>
        )}
        {finished && activity && !activity.skipped && (
          <div className="cd-activity-entry">
            {activity.logged ? <>
              <small role="status">{activity.title} logged today</small>
              {activity.canUndo && <button type="button" onClick={() => day.waves.record(activity.want, "undo")}
                aria-label={"Undo log for " + activity.title + " after " + item.title}>Undo log</button>}
            </> : activity.canLog && (
              <button type="button" onClick={() => day.waves.record(activity.want, "other")}
                aria-label={"Log " + activity.title + " in Astrowaves after " + item.title}>
                Log {activity.title} in Astrowaves
              </button>
            )}
            {day.waves.logError && <p role="alert">Check your Astrowaves log before trying again.</p>}
          </div>
        )}
      </div>
    </li>
  );
}

function WaveItem({ pick, open, scale, conflicts, visit }: {
  visit: WaveVisit;
  pick: WavePick;
  open: OpenSchedule;
  scale?: ReturnType<typeof comparisonAxis>;
  conflicts?: WavePick[];
}) {
  const fmt = useTimeFormat();
  const { wave } = pick;
  const reason = waveReason(wave.reason);
  return (
    <li className="cd-entry cd-wave" id={"wave-" + pick.want} tabIndex={-1}>
      <div className="cd-hour">
        <time dateTime={new Date(pick.start).toISOString()}>{pick.underway ? "Now" : fmt(new Date(pick.start))}</time>
        <small>{scale ? fmt(new Date(pick.end)) : pick.minutes + " min"}</small>
      </div>
      <div className="cd-entry-body">
        <div className="cd-wave-line">
          <div>
            <div className="cd-title">{pick.title}</div>
            {!scale && <small><span style={{ color: planetColor(wave.planet) }} aria-hidden="true">✦</span> Astrowaves suggestion</small>}
          </div>
          <button type="button" className="cd-icon" aria-label={"Schedule " + pick.title + " from Astrowaves"}
            title="Add to Compass calendar" onClick={() => open(pick)}><FiPlus aria-hidden /></button>
        </div>
        {scale && (
          <div className="cd-band" aria-hidden="true">
            {scale.booked.map((style, i) => <span key={i} style={style} />)}
            <strong style={scale.place(pick)} />
          </div>
        )}
        {conflicts && conflicts.length > 0 && (
          <small>{otherSuggestions(conflicts)}</small>
        )}
        <details className="cd-why">
          <summary>Why this time?</summary>
          {pick.underway && <p>This wave ends at {fmt(new Date(wave.end))}.</p>}
          {reason && <p>{reason}{wave.natal && " · Timed to your chart"}</p>}
          {pick.step && <p>To start, {pick.step}.</p>}
          <AstrowavesLink visit={visit} to={{ view: "wave", waveId: pick.key }}>See this time in Astrowaves</AstrowavesLink>
        </details>
      </div>
    </li>
  );
}

const gapLines: Record<WaveGap["reason"], string> = {
  passed: "The suggested time has passed.",
  late: "The full activity won’t fit before the end of your day.",
  busy: "None of the remaining times fit your calendar today.",
  quiet: "No time stands out today.",
  logged: "Logged today in Astrowaves",
  skipped: "Skipped today in Astrowaves",
};

function WaveGaps({ gaps, visit }: { gaps: WaveGap[]; visit: WaveVisit }) {
  function week(gap: WaveGap) {
    if (gap.reason === "logged" || gap.reason === "skipped") return null;
    return <AstrowavesLink visit={visit} to={{ view: "week", want: gap.want }}
      label={"See this week for " + gap.title}>See this week</AstrowavesLink>;
  }
  const grouped = new Map<WaveGap["reason"], WaveGap[]>();
  for (const gap of gaps) {
    if (!grouped.has(gap.reason)) grouped.set(gap.reason, []);
    grouped.get(gap.reason)!.push(gap);
  }
  return Array.from(grouped, ([reason, items]) => {
    const message = gapLines[reason];
    if (items.length === 1)
      return <p className="cd-gap" key={reason}><strong>{items[0].title}</strong> · {message} {week(items[0])}</p>;
    return (
      <details key={reason} className="cd-gap">
        <summary>{items.length} activities · {reason === "passed" ? "The suggested times have passed."
          : reason === "late" ? "There isn’t enough time left today." : message}</summary>
        <ul>{items.map(item => <li key={item.want}>{item.title} {week(item)}</li>)}</ul>
      </details>
    );
  });
}

function WaveLog({ day, compare, onCompare }: {
  day: CompassDayData; compare: boolean; onCompare: (compare: boolean) => void;
}) {
  const [open, setOpen] = useState(!!day.visit.arrival?.resume?.drafts.log);
  useVisitDraft("log", open);
  const { waves, visit } = day;
  const count = waves.choices?.picks.length ?? 0;
  return (
    <>
      <div id="day-suggestions" className="cd-view" role="group" aria-label="Astrowaves">
        <AstrowavesLink visit={visit} to={{ view: "today" }} label="Open Astrowaves">Astrowaves</AstrowavesLink>
        <AstrowavesLink visit={visit} to={{ view: "week" }} label="Week in Astrowaves">Week</AstrowavesLink>
        <button type="button" aria-label="Astrowaves log" aria-expanded={open} aria-controls="day-activity-log"
          onClick={() => setOpen(value => !value)}>
          Log <FiChevronRight aria-hidden />
        </button>
        {count > 0 && (
          <button type="button" aria-label={compare ? "Show in calendar" : "Compare times"} onClick={() => onCompare(!compare)}>
            {compare ? <><FiList aria-hidden /> Calendar</> : <><FiBarChart2 aria-hidden /> Compare</>}
          </button>
        )}
      </div>
      <div id="day-activity-log" hidden={!open}>
        <p className="cd-note">Record what you did today in Astrowaves on this browser.</p>
        <AstrowavesLink visit={visit} to={{ view: "almanac" }}>View my almanac</AstrowavesLink>
        {waves.logError && <p role="alert">Couldn’t update the log. Check the entry before trying again.</p>}
        <ul>
          {waves.progress.map(p => (
            <li key={p.want} className="cd-log-row">
              <div className="cd-item-text">
                <span className="cd-title">{p.title}</span>
                <small role="status">
                  {p.skipped ? "Skipped · " : p.logged && p.period !== "day" ? "Logged today · " : ""}
                  {p.count}{p.target ? " of " + p.target : ""}
                  {p.period === "day" ? " today" : p.period === "month" ? " this month" : " this week"}
                </small>
              </div>
              <div className="cd-tools">
                {p.canUndo && <button type="button" aria-label={"Undo the last Astrowaves entry for " + p.title}
                  onClick={() => waves.record(p.want, "undo")}>Undo</button>}
                {p.canLog && !p.logged && <button type="button" aria-label={"Skip " + p.title + " today"}
                  onClick={() => waves.record(p.want, "skip")}>Skip today</button>}
                {p.canLog && <button type="button" className="cd-log-button"
                  aria-label={"Log " + p.title + " in Astrowaves"}
                  onClick={() => waves.record(p.want, "other")}>
                  {p.logged ? "Log again" : "Log"}
                </button>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function WaveSettings({ day }: { day: CompassDayData }) {
  const { waves, visit } = day;
  return (
    <section className="cd-wave-settings" id="day-waves" aria-labelledby="day-waves-title">
      <div className="cd-heading" data-tour="day-waves">
        <h3 id="day-waves-title">Astrowaves</h3>
        {waves.state !== "setup" && waves.state !== "ready" && <AstrowavesLink visit={visit} to={{ view: "today" }}>Open Astrowaves</AstrowavesLink>}
      </div>
      {waves.state === "off" ? (
        <>
          <p className="cd-note">See a suggested time for each activity you’ve saved in Astrowaves on this browser.</p>
          <button type="button" className="cd-outline" onClick={() => waves.show(true)}>Show on my day</button>
        </>
      ) : (
        <>
          {waves.state === "setup" && (
            <>
              <p className="cd-note">Pick something you want more time for and see when it fits around your plans.</p>
              <AstrowavesLink visit={visit} to={{ view: "setup" }}>Set up Astrowaves</AstrowavesLink>
            </>
          )}
          {waves.state === "invalid" && <p role="alert">Couldn’t read your Astrowaves settings in this browser.</p>}
          {waves.state === "ready" && (
            <>
              {waves.pending && <p role="status">Checking times against your calendar…</p>}
              {!day.calendarReady && !day.calendarPending && (
                <p className="cd-note">Suggestions will return when Compass can check your calendar.</p>
              )}
              {waves.failed && <p role="alert">Couldn’t calculate your times. <button onClick={waves.retry}>Try again</button></p>}
              {waves.choices && <WaveGaps gaps={waves.choices.gaps} visit={visit} />}
              {waves.choices && <p className="cd-note">
                {waves.city ? "Sky over " + waves.city + " · " : ""}Times shown on your clock
              </p>}
            </>
          )}
          {waves.state === "ready" && <button type="button" onClick={() => waves.show(false)}>Hide from my day</button>}
        </>
      )}
      {waves.storageError && <p role="alert">This browser couldn’t save that choice.</p>}
    </section>
  );
}

export default function DayAgenda({ day, onCalendar, open, compare, onCompare }: {
  day: CompassDayData; onCalendar: () => void; open: OpenSchedule;
  compare: boolean; onCompare: (compare: boolean) => void;
}) {
  const { schedule, calendarPending, plans, connected, waves } = day;
  const picks = (waves.choices?.picks ?? []).slice().sort((a, b) => a.start - b.start);
  const scale = compare && comparisonAxis(picks, schedule.busy, schedule.bounds);
  const fmt = useTimeFormat();
  const earlier = schedule.timed.filter(c => c.end <= day.now);
  const unfinished = earlier.reduce((count, c) =>
    count + (c.kind === "plan" ? c.tasks.filter(t => t.done !== "true").length : 0), 0);
  const ahead = [...schedule.timed.filter(c => c.end > day.now), ...(scale ? [] : picks)]
    .sort((a, b) => a.start - b.start);
  return (
    <section id="day-calendar" className="cd-section cd-agenda" aria-labelledby="day-calendar-title">
      <div className="cd-heading" data-tour="day-calendar">
        <h2 id="day-calendar-title">Calendar</h2>
        <div className="cd-tools">
          <button type="button" onClick={onCalendar}>Full calendar <FiChevronRight aria-hidden /></button>
          <button type="button" className="cd-icon" onClick={() => open({ kind: "event" })}
            aria-label="Add an event" title="New event"><FiPlus aria-hidden /></button>
        </div>
      </div>
      {calendarPending && <p role="status">Checking the calendar…</p>}
      {plans.isError && <p role="alert">Couldn’t refresh Compass events. <button onClick={() => plans.refetch()}>Try again</button></p>}
      <DayCalendarConnection day={day} />
      {schedule.invalid && <p role="alert">An event has an unreadable time. <button onClick={onCalendar}>Check Calendar</button></p>}
      {waves.state === "ready" && <WaveLog day={day} compare={compare} onCompare={onCompare} />}
      {scale && (
        <div className="cd-compare">
          <div className="cd-key" aria-hidden="true"><span>Suggested</span>{scale.booked.length > 0 && <span>Booked</span>}</div>
          <div className="cd-axis" aria-hidden="true">
            {scale.ticks.map(at => <time key={at}>{fmt(new Date(at))}</time>)}
          </div>
          <ol aria-label="Compare today’s Astrowaves suggestions">
            {picks.map(pick => (
              <WaveItem visit={day.visit} key={pick.key} pick={pick} open={open} scale={scale}
                conflicts={picks.filter(other => other !== pick && overlaps(other, pick))} />
            ))}
          </ol>
        </div>
      )}
      {schedule.allDay.length > 0 && (
        <ol aria-label="Events without a start time">{schedule.allDay.map(item => <CalendarItem key={item.key} item={item} day={day} open={open} />)}</ol>
      )}
      {earlier.length > 0 && (
        <details className="cd-earlier">
          <summary>Earlier today · {earlier.length}{unfinished > 0 &&
            (unfinished === 1 ? " · 1 open task" : " · " + unfinished + " open tasks")}</summary>
          <ol>{earlier.map(item => <CalendarItem key={item.key} item={item} day={day} open={open} />)}</ol>
        </details>
      )}
      {ahead.length > 0 && <ol aria-label="On the calendar and suggested times">
        {ahead.map(item => item.kind === "wave" ? <WaveItem visit={day.visit} key={item.key} pick={item} open={open} />
          : <CalendarItem key={item.key} item={item} day={day} open={open} />)}
      </ol>}
      {day.calendarReady && !ahead.length && !picks.length && !waves.pending &&
        <p className="cd-empty"><FiCalendar aria-hidden />
          {schedule.allDay.length ? "No timed events left today." : earlier.length ? "No more events today." : connected ? "Nothing scheduled today." : "No Compass events today."}</p>}
      <WaveSettings day={day} />
      <VisitStatus visit={day.visit} />
    </section>
  );
}
