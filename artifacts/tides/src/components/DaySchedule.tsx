import { useEffect, useState } from "react";
import { useTester } from "@/contexts/tester-context";
import { taskHours } from "@/lib/dayWaveSearch";
import DayTaskTime from "./DayTaskTime";
import { useTimeFormat } from "@/contexts/preferences-context";
import { useDayWrite, type CompassDayData } from "@/hooks/useCompassDay";
import { useDialog } from "@/hooks/useDialog";
import { clockInput, firstGap, makeSlot, overlaps, planHabitId, type Commitment, type DayHabit, type DayTask } from "@/lib/compassDay";
import { localToday } from "@/lib/dates";
import { otherSuggestions, waveReason, type WavePick } from "@/lib/dayWaves";
import { formatDueChip } from "@/lib/parseWhen";

type Linked = { kind: "task"; task: DayTask } | { kind: "habit"; habit: DayHabit };

export type ScheduleTarget =
  | { kind: "event" }
  | { kind: "edit"; item: Extract<Commitment, { kind: "plan" }> }
  | Linked
  | WavePick;

export default function DaySchedule({ day, target, close, saved }: {
  day: CompassDayData; target: ScheduleTarget; close: () => void; saved: (message: string) => void;
}) {
  const edit = target.kind === "edit" ? target.item : undefined;
  const wave = target.kind === "wave" ? target : undefined;
  const [linked, setLinked] = useState<Linked | undefined>(
    target.kind === "task" || target.kind === "habit" ? target : undefined);
  const task = linked?.kind === "task" ? linked.task : undefined;
  const habit = linked?.kind === "habit" ? linked.habit : undefined;
  const editHabit = edit && planHabitId(edit.plan);
  const [suggestion, setSuggestion] = useState<{ start: number; want: string }>();
  const { now, date, schedule, calendarReady } = day;
  const [moving] = useState(() => target.kind === "task" ? schedule.movable.get(target.task.id) : undefined);
  const original = edit?.plan ?? moving;
  const fmt = useTimeFormat();
  const { profile } = useTester();
  const save = useDayWrite(day.testerId, "plans");
  const [remove, setRemove] = useState(false);
  const [opened] = useState(date);
  // A tab left open at breakfast may still be open at lunch. Keep checking
  // while the editor is up, without moving the time someone has typed.
  const { plans, events, google, connected, tasks, habits } = day;
  const linkTasks = tasks.isSuccess ? schedule.unscheduled : [];
  const linkHabits = habits.isSuccess ? habits.data.filter(h => !h.doneToday && !day.habitTimes.has(h.id)) : [];
  useEffect(() => {
    if (save.isPending || document.hidden) return;
    for (const query of [plans, google, connected && events, (task || edit) && tasks, habit && habits]) {
      if (query && query.isSuccess && !query.isFetching && now - query.dataUpdatedAt > 60_000)
        void query.refetch({ cancelRefetch: false });
    }
  }, [now, save.isPending, connected, plans, google, events, tasks, task, edit, habit, habits]);
  const checking = !save.isPending && (plans.isFetching || google.isFetching ||
    (connected && events.isFetching) || (!!task && tasks.isFetching) || (!!habit && habits.isFetching));
  const { ref, props } = useDialog(() => { if (!save.isPending) close(); },
    moving ? "Move to today" : edit ? "Change calendar event" : "Add to Compass calendar");
  const [name, setName] = useState(edit?.title ?? "");
  const title = task?.title ?? habit?.name ?? wave?.title ?? (edit && (edit.tasks.length || editHabit) ? edit.title : name.trim());
  const [duration, setDuration] = useState(String(edit ? Math.round((edit.end - edit.start) / 60_000)
    : moving ? Math.round((Date.parse(moving.endTime) - Date.parse(moving.startTime)) / 60_000)
    : wave?.minutes ?? task?.estMinutes ?? 30));
  const busy = schedule.busy.filter(item => item.key !== edit?.key);
  const minutes = Number(duration);
  const want = wave?.want ?? suggestion?.want;
  const rest = linked ? taskHours(date, profile?.chronotype, want).rest : [];
  // A time field can't distinguish the two 1:30s on a fall-back day.
  // Keep the actual instant behind every proposed time, including gaps.
  const [startInput, setStartInput] = useState<{ time: string; instant?: number }>(() => {
    const start = edit?.start ?? wave?.start ?? firstGap(now + 60_000, schedule.bounds.end, minutes, [...busy, ...rest]);
    return start == null ? { time: "" } : { time: clockInput(start), instant: start };
  });
  function changeTime(value: string | number, activity?: string) {
    const instant = typeof value === "number" ? value : undefined;
    setStartInput({ time: typeof value === "number" ? clockInput(value) : value, instant });
    setSuggestion(instant != null && activity ? { start: instant, want: activity } : undefined);
  }
  const { time, instant } = startInput;
  const slot = makeSlot(date, time, minutes, instant ?? edit?.start);
  const collision = slot && busy.find(item => overlaps(item, slot));
  const nextGap = collision && firstGap(Math.max(now + 60_000, collision.end), schedule.bounds.end, minutes, [...busy, ...rest]);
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
    (moving && task && !schedule.movable.has(task.id)));
  const stale = save.isPending ? null : opened !== date ? "Reopen the calendar to choose a time for the new day."
    : changed ? "This event changed while you were here."
    : taskChanged ? "This task changed while you were here."
    : habitChanged ? "This habit changed while you were here."
    : null;
  const error = stale || (checking ? "Checking the calendar…"
    : !calendarReady ? "Check the calendar connection before adding a time."
    : task && tasks.isError ? "Refresh your tasks before adding a time."
    : habit && !habits.isSuccess ? "Refresh your habits before adding a time."
    : !time ? "Choose a start time."
    : !slot ? "Choose a time and length that fit today."
    : slot.start !== edit?.start && slot.start < now - 60_000 ? "Choose a time that hasn’t passed."
    : collision ? "This overlaps " + collision.title + "."
    : null);
  const path = "/api/planning/windows" + (original ? "/" + original.id : "");
  const editableName = target.kind === "event" || (edit && !edit.tasks.length && !editHabit);
  const action = moving ? "Move to today" : edit ? "Save changes" : "Add to Compass calendar";
  return (
    <div className="cd-backdrop" onClick={e => { if (e.target === e.currentTarget && !save.isPending) close(); }}>
      <div className="cd-dialog" ref={ref} {...props}>
        <form onSubmit={event => {
          event.preventDefault();
          if (error || !slot || !title || save.isPending || remove || localToday() !== date) return;
          save.mutate({
            url: path, method: original ? "PATCH" : "POST", version: original?.updatedAt,
            onCreated: want && day.waves.state === "ready" ? id => day.waves.remember(id, want) : undefined,
            body: {
              title: moving ? undefined : title,
              taskId: original ? undefined : task?.id, habitId: habit?.id,
              windowType: original ? undefined : task?.bestWindowType || habit?.bestWindowType || "planning",
              startTime: new Date(slot.start).toISOString(), endTime: new Date(slot.end).toISOString(),
            },
          }, { onSuccess: () => saved(title + " is on your Compass calendar at " + fmt(new Date(slot.start)) + ".") });
        }}>
          <h2>{editableName ? edit ? "Edit event" : "New event" : wave?.title ?? edit?.tasks[0]?.title ?? title}</h2>
          {moving && <p className="cd-note">Move “{moving.title}” from {new Date(moving.startTime)
            .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} to today
            without changing the due date.</p>}
          {editableName &&
            <label>Event name<input required value={name} onChange={e => setName(e.target.value)} /></label>}
          {wave && <p className="cd-note">{waveReason(wave.wave.reason)}
            {wave.step && <small>To start, {wave.step}.</small>}
          </p>}
          <div className="cd-fields">
            <label>Start time<input required type="time" value={time} onChange={e => changeTime(e.target.value)} /></label>
            <label>Minutes<input required type="number" min="1" max="1500" value={duration} onChange={e => { setDuration(e.target.value); setSuggestion(undefined); }} /></label>
          </div>
          {(target.kind === "task" || target.kind === "habit") &&
            <DayTaskTime day={day} minutes={minutes} selected={suggestion}
              choose={changeTime} />}
          {wave && (linkTasks.length > 0 || linkHabits.length > 0 || linked) && (
            <label>Link a task or habit (optional)
              <select value={task ? "task:" + task.id : habit ? "habit:" + habit.id : ""} onChange={e => {
                const value = e.target.value;
                const t = linkTasks.find(t => value === "task:" + t.id);
                const h = linkHabits.find(h => value === "habit:" + h.id);
                setLinked(t ? { kind: "task", task: t } : h ? { kind: "habit", habit: h } : undefined);
              }}>
                <option value="">No link</option>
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
          <div role="status">
            {error ? <p>{error}</p> : slot && (
              <>
                <p>{wave && linked && <>“{title}” · </>}Today from {fmt(new Date(slot.start))} to {fmt(new Date(slot.end))}</p>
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
          {save.isError && !stale && <p role="alert">Compass couldn’t confirm the change, so check your calendar before trying again.</p>}
          {(!remove || stale) && (
            <div className="cd-actions">
              <button type="button" disabled={save.isPending} onClick={close}>Cancel</button>
              <button type="submit" className="cd-solid" disabled={!!error || !title || save.isPending || checking}>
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
