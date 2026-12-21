import { useEffect, useState } from "react";
import { useTester } from "@/contexts/tester-context";
import { FiEdit2, FiX } from "react-icons/fi";
import { VisitStatus } from "./AstrowavesLink";
import { nextActivityGap, taskHours } from "@/lib/dayWaveSearch";
import DayTaskTime from "./DayTaskTime";
import { useTimeFormat } from "@/contexts/preferences-context";
import { CalendarConflict, useDayWrite, type CompassDayData } from "@/hooks/useCompassDay";
import { useDialog } from "@/hooks/useDialog";
import { clockInput, daySchedule, nextHabitTimes, firstGap, makeSlot, overlaps, planHabitId, type Commitment, type DayHabit, type DayTask } from "@/lib/compassDay";
import { localDateStr, localDayRange, localToday } from "@/lib/dates";
import { useGCalEvents } from "@/hooks/useTides";
import type { ResumeEditor, ReviewDraft, WaveProposal } from "@/lib/waveVisit";
import { otherSuggestions, waveReason, type WavePick } from "@/lib/dayWaves";
import { formatDueChip } from "@/lib/parseWhen";

export type Linked = { kind: "task"; task: DayTask } | { kind: "habit"; habit: DayHabit };

export type ScheduleTarget =
  | { kind: "event"; resume?: ResumeEditor }
  | { kind: "edit"; item: Extract<Commitment, { kind: "plan" }> }
  | (Linked & { resume?: ResumeEditor })
  | { kind: "review"; proposal: WaveProposal; prior?: Linked; lost?: boolean; draft?: ReviewDraft }
  | WavePick;

export default function DaySchedule({ day, target, close, saved }: {
  day: CompassDayData; target: ScheduleTarget; close: () => void; saved: (message: string, id?: number) => void;
}) {
  const edit = target.kind === "edit" ? target.item : undefined;
  const wave = target.kind === "wave" ? target : undefined;
  const review = target.kind === "review" ? target.proposal : undefined;
  const draft = target.kind === "review" ? target.draft : undefined;
  const resume = "resume" in target ? target.resume : undefined;
  const [linked, setLinked] = useState<Linked | undefined>(
    target.kind === "task" || target.kind === "habit" ? target : target.kind === "review" ? target.prior : undefined);
  const task = linked?.kind === "task" ? linked.task : undefined;
  const habit = linked?.kind === "habit" ? linked.habit : undefined;
  const editHabit = edit && planHabitId(edit.plan);
  const [suggestion, setSuggestion] = useState<{ start: number; want: string } | undefined>(
    resume?.selected && resume.instant != null ? { start: resume.instant, want: resume.want } : undefined);
  const { now, plans, google, connected, tasks, habits } = day;
  // A wave from Week can be on a different local date from the open day.
  // Query that date explicitly, including when the two apps use different clocks.
  const date = review || edit ? localDateStr(new Date(review?.start ?? edit!.start)) : day.date;
  const today = day.date === date;
  const dateLabel = today ? "Today" : new Date(date + "T12:00").toLocaleDateString("en-US",
    { weekday: "long", month: "short", day: "numeric" });
  const range = localDayRange(date);
  const other = useGCalEvents(day.testerId, range.from, range.to, connected && !today, google.data?.mode);
  const events = today ? day.events : other;
  const schedule = today ? day.schedule : daySchedule(date, tasks.data ?? [], plans.data ?? [],
    connected ? events.data?.events ?? [] : [], plans.isSuccess);
  const calendarReady = today ? day.calendarReady : plans.isSuccess && google.isSuccess &&
    !google.data.needsReconnect && (!connected || events.isSuccess) && !schedule.invalid;
  const habitTimes = today ? day.habitTimes : nextHabitTimes(schedule.timed, now);
  const [sourcePlan] = useState(() => task && day.schedule.movable.get(task.id));
  const moving = task && task.planningWindowId === sourcePlan?.id ? sourcePlan : undefined;
  const original = edit?.plan ?? moving;
  const fmt = useTimeFormat();
  const { profile } = useTester();
  const save = useDayWrite(day.testerId, "plans");
  const [remove, setRemove] = useState(false);
  const [includeWaves, setIncludeWaves] = useState(!!draft?.includeWaves);
  const optIn = !!review && day.waves.state === "off";
  const [opened] = useState(day.date);
  // A tab left open at breakfast may still be open at lunch. Keep checking
  // while the editor is up, without moving the time someone has typed.
  const linkTasks = tasks.isSuccess ? day.schedule.unscheduled : [];
  const linkHabits = habits.isSuccess ? habits.data.filter(h => (!today || !h.doneToday) && !habitTimes.has(h.id)) : [];
  useEffect(() => {
    if (save.isPending || document.hidden) return;
    for (const query of [plans, google, connected && events, (task || edit) && tasks, habit && habits]) {
      if (query && query.isSuccess && !query.isFetching && now - query.dataUpdatedAt > 60_000)
        void query.refetch({ cancelRefetch: false });
    }
  }, [now, save.isPending, connected, plans, google, events, tasks, task, edit, habit, habits]);
  const checking = !save.isPending && (plans.isFetching || google.isFetching ||
    (connected && events.isFetching) || (!!task && tasks.isFetching) || (!!habit && habits.isFetching));
  const { ref, props } = useDialog(() => { if (!save.isPending) closeEditor(); },
    moving ? "Move appointment" : edit ? "Change calendar event" : review ? "Review in Compass" : "Add to Compass calendar");
  const [name, setName] = useState(draft?.name ?? review?.title ?? edit?.title ?? (resume?.kind === "event" ? resume.name : ""));
  const [editingName, setEditingName] = useState(!!draft && !draft.name.trim());
  const title = task?.title ?? habit?.name ?? wave?.title ?? (edit && (edit.tasks.length || editHabit) ? edit.title : name.trim());
  const [duration, setDuration] = useState(String(draft?.duration ?? review?.minutes ?? resume?.minutes ?? (edit ? Math.round((edit.end - edit.start) / 60_000)
    : moving ? Math.round((Date.parse(moving.endTime) - Date.parse(moving.startTime)) / 60_000)
    : wave?.minutes ?? task?.estMinutes ?? 30)));
  const busy = schedule.busy.filter(item => item.key !== edit?.key);
  const activity = edit && today ? day.waves.activities.get(edit.plan.id) : undefined;
  const minutes = Number(duration);
  const want = review?.want ?? wave?.want ?? suggestion?.want ?? activity?.want;
  const rest = linked || review || wave || suggestion ? taskHours(date, profile?.chronotype, want).rest : [];
  // A time field can't distinguish the two 1:30s on a fall-back day.
  // Keep the actual instant behind every proposed time, including gaps.
  const [startInput, setStartInput] = useState<{ time: string; instant?: number }>(() => {
    if (draft) return { time: draft.time, instant: draft.instant };
    if (resume) return { time: resume.time, instant: resume.instant };
    const start = review?.start ?? edit?.start ?? wave?.start ?? firstGap(now + 60_000, schedule.bounds.end, minutes, [...busy, ...rest]);
    return start == null ? { time: "" } : { time: clockInput(start), instant: start };
  });
  function changeTime(value: string | number, activity?: string) {
    const instant = typeof value === "number" ? value : undefined;
    setStartInput({ time: typeof value === "number" ? clockInput(value) : value, instant });
    setSuggestion(instant != null && activity ? { start: instant, want: activity } : undefined);
  }
  const { time, instant } = startInput;
  const slot = makeSlot(date, time, minutes, instant ?? edit?.start ?? review?.start ?? wave?.start);
  const collision = slot && busy.find(item => overlaps(item, slot));
  const past = slot && slot.start !== edit?.start && slot.start < now - 60_000;
  const nextGap = calendarReady && (collision || past) && nextActivityGap(
    Math.max(now + 60_000, collision?.end ?? 0, schedule.bounds.start),
    schedule.bounds.end, minutes, [...busy, ...rest], want, want ? day.waves.hours : undefined);
  const changedTime = slot && slot.start !== (review?.start ?? wave?.start);
  const affected = slot && otherSuggestions(day.waves.choices?.picks
    .filter(w => w.want !== want && overlaps(w, slot)) ?? []);
  const currentTask = task && day.tasks.data?.find(t => t.id === task.id);
  const taskChanged = task && (!currentTask || currentTask.planningWindowId !== task.planningWindowId ||
    currentTask.done === "true" || currentTask.title !== task.title);
  const habitChanged = habit && habits.isSuccess && !linkHabits.some(h => h.id === habit.id && h.name === habit.name);
  const currentPlan = original && schedule.blocks.get(original.id);
  const changed = original && (original.startTime !== currentPlan?.startTime ||
    original.endTime !== currentPlan?.endTime || original.title !== currentPlan?.title ||
    original.updatedAt !== currentPlan?.updatedAt ||
    (moving && task && !day.schedule.movable.has(task.id)));
  const stale = save.isPending ? null : opened !== day.date ? "Reopen the calendar to choose a time for the new day."
    : changed ? "This event changed while you were here."
    : taskChanged ? "This task changed while you were here."
    : habitChanged ? "This habit changed while you were here."
    : null;
  const error = stale || (checking ? "Checking the calendar…"
    : !calendarReady ? "Check the calendar connection before adding a time."
    : task && tasks.isError ? "Refresh your tasks before adding a time."
    : habit && !habits.isSuccess ? "Refresh your habits before adding a time."
    : !time ? "Choose a start time."
    : !slot ? "Choose a time and length that fit on this date."
    : past ? "Choose a time that hasn’t passed."
    : collision ? "This overlaps " + collision.title + "."
    : null);
  const path = "/api/planning/windows" + (original ? "/" + original.id : "");
  const editableName = target.kind === "event" || (review && !linked) || (edit && !edit.tasks.length && !editHabit);
  const due = task?.dueDate ?? edit?.tasks.find(t => t.dueDate && t.dueDate < date)?.dueDate;
  const afterDue = due && date > due;
  const action = moving ? (today ? "Move to today" : "Move appointment") : edit ? "Save changes" : "Add to Compass calendar";
  const closeEditor = () => { day.visit.cancel(); close(); };
  function compareAgain() {
    if (!review || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return;
    const { want } = review;
    const editor = linked ? {
      kind: linked.kind, id: linked.kind === "task" ? linked.task.id : linked.habit.id,
      windowId: task?.planningWindowId ?? null, time, instant, minutes, want,
    } : undefined;
    void day.visit.open({ view: "find", want, minutes, oneOff: review.oneOff }, editor, {
      proposal: review, name, time, instant, duration, includeWaves,
    });
  }
  const differentZone = review && review.sourceZone !== Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <div className="cd-backdrop" onClick={e => { if (e.target === e.currentTarget && !save.isPending) closeEditor(); }}>
      <div className="cd-dialog" ref={ref} {...props}>
        <form onSubmit={event => {
          event.preventDefault();
          if (error || !slot || !title || save.isPending || remove || localToday() !== day.date || day.visit.busy) return;
          let savedId: number | undefined;
          save.mutate({
            url: path, method: original ? "PATCH" : "POST", version: original?.updatedAt,
            onCreated: id => {
              savedId = id;
              if (optIn && includeWaves) day.waves.show(true);
              const activity = wave ?? (review?.oneOff ? undefined : review);
              if (activity && (day.waves.state === "ready" || (optIn && includeWaves)))
                day.waves.remember(id, activity.want, date);
            },
            body: {
              onlyIfFree: true,
              title: moving ? undefined : title,
              taskId: original ? undefined : task?.id, habitId: habit?.id,
              windowType: original ? undefined : task?.bestWindowType || habit?.bestWindowType || "planning",
              startTime: new Date(slot.start).toISOString(), endTime: new Date(slot.end).toISOString(),
            },
          }, { onSuccess: () => saved(title + " is on your Compass calendar " +
            (today ? "" : "on " + dateLabel + " ") + "at " + fmt(new Date(slot.start)) + ".", savedId) });
        }}>
          {review && <div className="cd-review-source">
            <span>From Astrowaves{linked && title !== review.title ? " · " + review.title : ""}</span>
            <button className="cd-icon" type="button" aria-label="Close review" disabled={save.isPending}
              onClick={closeEditor}><FiX aria-hidden /></button>
          </div>}
          {review && editingName && !linked ?
            <label>Event name<input required autoFocus value={name} onChange={e => setName(e.target.value)} /></label>
            : <div className="cd-event-heading">
              <h2>{review ? title : editableName ? edit ? "Edit event" : "New event" : wave?.title ?? edit?.tasks[0]?.title ?? title}</h2>
              {review && !linked && <button type="button" className="cd-icon" aria-label="Edit event name"
                onClick={() => setEditingName(true)}><FiEdit2 aria-hidden /></button>}
            </div>}
          {(review || !today) && <div className="cd-review">
            <strong>{dateLabel}{review && <> · {changedTime ? "Suggested at " : ""}<time>{fmt(new Date(review.start))}</time></>}</strong>
            {differentZone && <small>{new Date(review.start).toLocaleString("en-US", {
              timeZone: review.sourceZone, weekday: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short",
            })} in Astrowaves</small>}
            {review?.reason && !changedTime && <p>{waveReason(review.reason)}</p>}
            {review?.step && !changedTime && <small>To start, {review.step}.</small>}
            {review && !stale && !save.isPending && <>
              <button type="button" disabled={day.visit.busy || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440}
                onClick={compareAgain}>Other times in Astrowaves</button>
              <VisitStatus visit={day.visit} />
            </>}
          </div>}
          {target.kind === "review" && target.lost && <p role="status">The original item is no longer available to schedule. You can choose another below.</p>}
          {moving && <p className="cd-note">Move “{moving.title}” from {new Date(moving.startTime)
            .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} to {today ? "today" : dateLabel}
            without changing the due date.</p>}
          {editableName && !review &&
            <label>Event name<input required value={name} onChange={e => setName(e.target.value)} /></label>}
          {wave && !changedTime && <p className="cd-note">{waveReason(wave.wave.reason)}
            {wave.step && <small>To start, {wave.step}.</small>}
          </p>}
          <div className="cd-fields">
            <label>Start time<input required type="time" value={time} onChange={e => changeTime(e.target.value)} /></label>
            <label>Minutes<input required type="number" min="1" max="1500" value={duration} onChange={e => { setDuration(e.target.value); setSuggestion(undefined); }} /></label>
          </div>
          {(target.kind === "task" || target.kind === "habit" || target.kind === "event") &&
            <DayTaskTime day={day} minutes={minutes} blocked={busy} selected={suggestion}
              choose={changeTime} initialWant={resume?.want}
              editor={target.kind === "event" ? { kind: "event", name, time, instant, minutes } :
                { kind: target.kind, id: target.kind === "task" ? target.task.id : target.habit.id,
                  windowId: task?.planningWindowId ?? null, time, instant, minutes }} />}
          {edit && today && !stale && !remove && (
            <DayTaskTime day={day} minutes={minutes} blocked={busy} activity={activity}
              selected={suggestion} choose={changeTime} />
          )}
          {(wave || review) && (linkTasks.length > 0 || linkHabits.length > 0 || linked) && (
            <label>Link a task or habit (optional)
              <select value={task ? "task:" + task.id : habit ? "habit:" + habit.id : ""} onChange={e => {
                const value = e.target.value;
                const t = linkTasks.find(t => value === "task:" + t.id);
                const h = linkHabits.find(h => value === "habit:" + h.id);
                setLinked(t ? { kind: "task", task: t } : h ? { kind: "habit", habit: h } : undefined);
              }}>
                <option value="">No link</option>
                {moving && task && <option value={"task:" + task.id}>{task.title}</option>}
                {linkTasks.length > 0 && <optgroup label="Tasks">
                  {linkTasks.map(t => (
                    <option key={t.id} value={"task:" + t.id}>{t.title}{t.dueDate ? " · " + formatDueChip(t.dueDate, date) : ""}</option>
                  ))}
                </optgroup>}
                {linkHabits.length > 0 && <optgroup label="Habits">
                  {linkHabits.map(h => <option key={h.id} value={"habit:" + h.id}>{h.name}</option>)}
                </optgroup>}
              </select>
            </label>
          )}
          {optIn && <label className="cd-show-waves">
            <input type="checkbox" checked={includeWaves} onChange={e => setIncludeWaves(e.target.checked)} />
            Show my Astrowaves times on Today in this browser
          </label>}
          <div role="status">
            {error ? <p>{error}</p> : slot && (
              <>
                <p>{(wave || review) && linked && <>“{title}” · </>}{dateLabel} from {fmt(new Date(slot.start))} to {fmt(new Date(slot.end))}</p>
                {afterDue && <p className="cd-after-due">The task will still be due {due === day.date
                  ? "today" : "on " + new Date(due + "T12:00").toLocaleDateString("en-US",
                    { weekday: "long", month: "short", day: "numeric" })}, before this appointment.</p>}
                {affected && <p className="cd-note">{affected}</p>}
              </>
            )}
            {!stale && !checking && (!calendarReady || task && tasks.isError || habit && habits.isError) && (
              <button type="button" onClick={() => {
                void plans.refetch();
                void google.refetch();
                if (connected) void events.refetch();
                if (task) void tasks.refetch();
                if (habit) void habits.refetch();
              }}>Try again</button>
            )}
            {!stale && !checking && nextGap && <button type="button" onClick={() => changeTime(nextGap)}>Use {fmt(new Date(nextGap))} instead</button>}
          </div>
          {save.isError && !stale && <p role="alert">{save.error instanceof CalendarConflict
            ? "Your calendar changed before Compass could save this time. Check the updated schedule."
            : "Compass couldn’t confirm the change, so check your calendar before trying again."}</p>}
          {(!remove || stale) && (
            <div className="cd-actions">
              <button type="button" disabled={save.isPending} onClick={closeEditor}>Cancel</button>
              <button type="submit" className="cd-solid" disabled={!!error || !title || save.isPending || checking || day.visit.busy}>
                {save.isPending ? "Saving…" : action}
              </button>
            </div>
          )}
          {edit && !stale && (remove ? (
            <div>
              <p>{edit.tasks.length ? "Remove this time and keep the task?" : editHabit ? "Remove this time and keep the habit?" : "Remove “" + edit.title + "” from your Compass calendar?"}</p>
              <div className="cd-actions">
                <button type="button" disabled={save.isPending} onClick={() => setRemove(false)}>Keep event</button>
                <button type="button" disabled={save.isPending} className="cd-remove"
                  onClick={() => save.mutate({ url: path, method: "DELETE", version: edit.plan.updatedAt },
                    { onSuccess: () => saved("Removed " + edit.title + " from the calendar.") })}>
                  Remove event
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="cd-remove" disabled={save.isPending} onClick={() => setRemove(true)}>Remove from calendar</button>
          ))}
        </form>
      </div>
    </div>
  );
}
