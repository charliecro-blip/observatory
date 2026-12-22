import { useRef, useState } from "react";
import { useIsMutating } from "@tanstack/react-query";
import { useTimeFormat } from "@/contexts/preferences-context";
import { FiCheck, FiChevronRight, FiClock, FiPlus } from "react-icons/fi";
import { useVisitDraft } from "@/hooks/useWaveVisit";
import { useDayWrite, type CompassDayData } from "@/hooks/useCompassDay";
import { formatDueChip, parseWhen } from "@/lib/parseWhen";
import { useDialog } from "@/hooks/useDialog";
import { addDaysLocal, localDateStr } from "@/lib/dates";
import type { DayTask, DayHabit } from "@/lib/compassDay";

export function DayCheck({ name, done, pending, onClick }: {
  name: string; done: boolean; pending: boolean; onClick: () => void;
}) {
  return (
    <button type="button" className="cd-check" aria-pressed={done}
      aria-label={name} disabled={pending} onClick={onClick}>
      <span>{done && <FiCheck aria-hidden />}</span>
    </button>
  );
}

export function TaskLine({ task, day, onSchedule, timed }: {
  task: DayTask; day: CompassDayData; onSchedule?: (task: DayTask) => void; timed?: boolean;
}) {
  const setDone = useDayWrite(day.testerId, "tasks");
  const done = task.done === "true";
  const attached = task.planningWindowId && day.schedule.blocks.get(task.planningWindowId);
  const canMove = day.schedule.movable.has(task.id);
  return (
    <div className="cd-item" data-done={done}>
      <DayCheck name={task.title} done={done} pending={setDone.isPending}
        onClick={() => setDone.mutate({
          url: "/api/tasks/" + task.id, method: "PATCH", body: { done: !done },
        })} />
      <div className="cd-item-text">
        <button type="button" className="cd-title" aria-label={"Edit task " + task.title}
          title="Edit task" onClick={() => day.editTask(task)}>{task.title}</button>
        {!done && task.nextStep && <small>{task.nextStep}</small>}
        {!done && task.dueDate === day.date && task.originalDueDate && task.originalDueDate < day.date &&
          <small>Carried from {formatDueChip(task.originalDueDate, day.date)}</small>}
        {timed && task.dueDate === day.date && <small>Due today</small>}
        {!timed && attached && <small>Scheduled {formatDueChip(localDateStr(new Date(attached.startTime)), day.date)}</small>}
        {task.dueDate && (task.dueDate < day.date || (timed && task.dueDate !== day.date)) &&
          <small>Due {formatDueChip(task.dueDate, day.date)}</small>}
        {setDone.isError && <p role="alert">Couldn’t update this task.</p>}
      </div>
      {!done && (!attached || canMove) && onSchedule && day.plans.isSuccess && (
        <button className="cd-icon" type="button" onClick={() => onSchedule(task)}
          aria-label={canMove ? "Move " + task.title + " to today" : "Schedule " + task.title}
          title={canMove ? "Move to today" : "Schedule today"}>
          <FiClock aria-hidden />
        </button>
      )}
    </div>
  );
}

export function DayEditTask({ day, task, saved }: {
  day: CompassDayData; task: DayTask; saved: (message: string) => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [due, setDue] = useState(task.dueDate ?? "");
  const [estimate, setEstimate] = useState(task.estMinutes?.toString() ?? "");
  const update = useDayWrite(day.testerId, "tasks");
  const close = () => { if (!update.isPending) day.editTask(null); };
  const { ref, props } = useDialog(close, "Edit task");
  const current = day.tasks.data?.find(t => t.id === task.id);
  const changed = !update.isPending && (!current || current.title !== task.title ||
    current.dueDate !== task.dueDate || current.estMinutes !== task.estMinutes);
  const plan = task.planningWindowId && day.schedule.blocks.get(task.planningWindowId);
  const canSave = title.trim() && !changed && !update.isPending;
  return (
    <div className="cd-backdrop" onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="cd-dialog" ref={ref} {...props}>
        <form onSubmit={event => {
          event.preventDefault();
          if (!canSave) return;
          update.mutate({
            url: "/api/tasks/" + task.id, method: "PATCH",
            body: { title: title.trim(), dueDate: due || null, estMinutes: estimate ? Number(estimate) : null },
          }, { onSuccess: () => {
            day.editTask(null);
            saved(title.trim() + (due ? " · Due " + formatDueChip(due, day.date) : " · No due date"));
          } });
        }}>
          <h2>Edit task</h2>
          <label>Task name<input required value={title} onChange={e => setTitle(e.target.value)} /></label>
          <div>
            <label>Due date<input type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
            <div className="cd-date-actions">
              <button type="button" onClick={() => setDue(day.date)}>Today</button>
              <button type="button" onClick={() => setDue(addDaysLocal(day.date, 1))}>Tomorrow</button>
              <button type="button" onClick={() => setDue("")}>No date</button>
            </div>
          </div>
          <label>Estimated minutes (optional)
            <input type="number" min="1" value={estimate} onChange={e => setEstimate(e.target.value)} />
          </label>
          {!!plan && <p className="cd-note">Your calendar still shows “{plan.title}” on {new Date(plan.startTime)
            .toLocaleDateString("en-US", { month: "long", day: "numeric" })}.</p>}
          {changed && <p role="alert">This task changed while you were here.</p>}
          {update.isError && <p role="alert">Couldn’t save your changes.</p>}
          <div className="cd-actions">
            <button type="button" disabled={update.isPending} onClick={close}>Cancel</button>
            <button type="submit" className="cd-solid" disabled={!canSave}>
              {update.isPending ? "Saving…" : "Save task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AddTask({ day }: { day: CompassDayData }) {
  const draft = day.visit.arrival?.resume?.drafts.task;
  const [text, setText] = useState(draft?.text ?? "");
  const [useDate, setUseDate] = useState(draft?.useDate ?? true);
  useVisitDraft("task", text ? { text, useDate } : undefined);
  const [saved, setSaved] = useState<{ text: string; today: boolean }>();
  const add = useDayWrite(day.testerId, "tasks");
  const parsed = parseWhen(text.trim(), day.date);
  const detected = parsed.title.trim() && parsed.dueDate;
  const dueDate = useDate && detected || day.date;
  const title = useDate && detected ? parsed.title.trim() : text.trim();
  return (
    <form data-tour="day-tasks" className="cd-task-add" onSubmit={e => {
      e.preventDefault();
      if (!title || add.isPending) return;
      add.mutate({ url: "/api/tasks", method: "POST", body: { title, dueDate } }, {
        onSuccess: () => {
          setText("");
          setUseDate(true);
          setSaved({ text: title + " · Due " + formatDueChip(dueDate, day.date), today: dueDate === day.date });
        },
      });
    }}>
      <div>
        <input value={text} aria-label="New task" placeholder="Add a task for today" disabled={add.isPending}
          onChange={e => { setText(e.target.value); setUseDate(true); setSaved(undefined); }} />
        <button type="submit" className="cd-icon" disabled={add.isPending || !title} aria-label="Add task"><FiPlus aria-hidden /></button>
      </div>
      {detected && (
        <label className="cd-confirm-date">
          <input type="checkbox" checked={useDate} onChange={e => setUseDate(e.target.checked)} />
          Due {formatDueChip(parsed.dueDate!, day.date)}
        </label>
      )}
      <span role="status" className={saved?.today ? "cd-sr" : undefined}>{saved?.text}</span>
      {add.isError && <p role="alert">Couldn’t save this task.</p>}
    </form>
  );
}

export function DayTasks({ day, onOpen, onSchedule }: {
  day: CompassDayData; onOpen: () => void; onSchedule: (task: DayTask) => void;
}) {
  const { tasks, schedule } = day;
  const { due, backlog, finished, previous, hasTimedTasks, expandOpenTasks } = schedule;
  const loose = [...backlog.overdue, ...backlog.undated];
  return (
    <section id="day-tasks" className="cd-section" aria-labelledby="day-tasks-title">
      <div className="cd-heading">
        <h2 id="day-tasks-title">Tasks</h2>
        <button type="button" onClick={onOpen}>All tasks <FiChevronRight aria-hidden /></button>
      </div>
      <AddTask day={day} />
      {tasks.isPending && <p role="status">Loading tasks…</p>}
      {tasks.isError && <p role="alert">Couldn’t refresh tasks. <button onClick={() => tasks.refetch()}>Try again</button></p>}
      {tasks.isSuccess && !due.length && (
        <p className="cd-note">{hasTimedTasks ? "Scheduled tasks are on the calendar." : "No tasks due today."}</p>
      )}
      {due.map(t => <TaskLine key={t.id} day={day} task={t} onSchedule={onSchedule} />)}
      {finished.length > 0 && (
        <details className="cd-backlog">
          <summary>Also finished today · {finished.length}</summary>
          {finished.map(t => <TaskLine key={t.id} day={day} task={t} />)}
        </details>
      )}
      {previous.length > 0 && (
        <details className="cd-backlog" open={expandOpenTasks}>
          <summary>Open tasks from earlier days · {previous.length}</summary>
          {previous.map(t => <TaskLine key={t.id} day={day} task={t} onSchedule={onSchedule} />)}
        </details>
      )}
      {loose.length > 0 && (
        <details className="cd-backlog" open={expandOpenTasks}>
          <summary>{backlog.overdue.length && backlog.undated.length ? "Past due and undated" :
            backlog.overdue.length ? "Past due" : "No due date"} · {loose.length}</summary>
          {loose.map(t => <TaskLine key={t.id} day={day} task={t} onSchedule={onSchedule} />)}
        </details>
      )}
    </section>
  );
}

export function HabitLine({ habit, day, onSchedule, timed }: {
  habit: DayHabit; day: CompassDayData; onSchedule?: (habit: DayHabit) => void; timed?: boolean;
}) {
  const fmt = useTimeFormat();
  const booked = day.habitTimes.get(habit.id);
  const log = useDayWrite(day.testerId, "habits", habit.id);
  // The calendar and the habit list both edit the same log. Disable
  // both controls through the refetch, particularly for daily counts.
  const pending = useIsMutating({ mutationKey: ["day-write", day.testerId, "habits", habit.id] }) > 0;
  const count = habit.countToday || 0;
  const several = habit.cadence === "several";
  const done = habit.doneToday;
  const toggle = (remove: boolean) => {
    if (pending) return;
    const url = "/api/habits/" + habit.id + "/log";
    log.mutate(remove
      ? { url: url + "?date=" + day.date, method: "DELETE" }
      : { url, method: "POST", body: { date: day.date } });
  };
  return (
    <div className="cd-item" data-done={done}>
      <DayCheck name={several && !done ? "Log one more for " + habit.name : habit.name}
        done={done} pending={pending} onClick={() => toggle(done)} />
      <div className="cd-item-text">
        <span className="cd-title">{habit.name}</span>
        {timed ? <small>Habit</small> : booked != null && <small>On your calendar at {fmt(new Date(booked))}</small>}
        {several && <small role="status">{count} of {habit.targetPerDay} today</small>}
        {!timed && (habit.cadence === "weekly" || habit.cadence === "most_days") && !!habit.windowTarget &&
          <small>{habit.windowDone} of {habit.windowTarget} in the past week</small>}
        {!timed && habit.cadence === "occasional" && <small>As needed</small>}
        {!done && habit.minimumViable && <small>{habit.minimumViable}</small>}
        {log.isError && <p role="alert">Couldn’t update this habit.</p>}
      </div>
      {several && count > 0 && !done &&
        <button type="button" onClick={() => toggle(true)} disabled={pending}
          aria-label={"Undo the last entry for " + habit.name}>Undo</button>}
      {!done && booked == null && onSchedule && day.plans.isSuccess &&
        <button className="cd-icon" type="button" disabled={pending} onClick={() => onSchedule(habit)}
          aria-label={"Schedule " + habit.name} title="Schedule today">
          <FiClock aria-hidden />
        </button>}
    </div>
  );
}

function NewHabit({ day, close, resume }: { day: CompassDayData; close: () => void; resume: boolean }) {
  const draft = resume ? day.visit.arrival?.resume?.drafts.habit : undefined;
  const [name, setName] = useState(draft?.name ?? "");
  const [cadence, setCadence] = useState<DayHabit["cadence"]>(draft?.cadence ?? "daily");
  const [target, setTarget] = useState(draft?.target ?? "2");
  useVisitDraft("habit", { name, cadence, target });
  const create = useDayWrite(day.testerId, "habits");
  const weekly = cadence === "weekly";
  return (
    <form id="day-new-habit" className="cd-new-habit" onSubmit={event => {
      event.preventDefault();
      if (!name.trim() || create.isPending) return;
      create.mutate({
        url: "/api/habits", method: "POST",
        body: {
          name: name.trim(), cadence,
          targetPerDay: cadence === "several" ? Number(target) : undefined,
          targetPerWeek: weekly ? Number(target) : undefined,
        },
      }, { onSuccess: close });
    }} onKeyDown={event => {
      if (event.key === "Escape" && !create.isPending) close();
    }}>
      <label>Habit name
        <input required autoFocus={!resume} value={name} onChange={e => setName(e.target.value)} />
      </label>
      <label>How often?
        <select value={cadence} onChange={e => {
          setCadence(e.target.value as DayHabit["cadence"]);
          setTarget(e.target.value === "weekly" ? "3" : "2");
        }}>
          <option value="daily">Every day</option>
          <option value="several">Several times a day</option>
          <option value="most_days">Most days</option>
          <option value="weekly">A few days a week</option>
          <option value="occasional">As needed</option>
        </select>
      </label>
      {(weekly || cadence === "several") && (
        <label>{weekly ? "Days per week" : "Times per day"}
          <input required type="number" min={weekly ? 1 : 2} max={weekly ? 7 : undefined}
            value={target} onChange={e => setTarget(e.target.value)} />
        </label>
      )}
      {create.isError && <p role="alert">Couldn’t save this habit.</p>}
      <div className="cd-actions">
        <button type="button" onClick={close} disabled={create.isPending}>Cancel</button>
        <button type="submit" className="cd-solid" disabled={!name.trim() || create.isPending}>
          {create.isPending ? "Saving…" : "Save habit"}
        </button>
      </div>
    </form>
  );
}

export function DayHabits({ day, onOpen, onSchedule }: {
  day: CompassDayData; onOpen: () => void; onSchedule: (habit: DayHabit) => void;
}) {
  const { habits } = day;
  const [adding, setAdding] = useState<"resume" | boolean>(day.visit.arrival?.resume?.drafts.habit ? "resume" : false);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = habits.data ?? [];
  return (
    <section id="day-habits" className="cd-section" aria-labelledby="day-habits-title">
      <div className="cd-heading" data-tour="day-habits">
        <h2 id="day-habits-title">Habits</h2>
        <div className="cd-tools">
          <button type="button" onClick={onOpen}>All habits <FiChevronRight aria-hidden /></button>
          <button type="button" className="cd-icon" ref={trigger} onClick={() => setAdding(true)}
            aria-label="Add a habit" title="New habit" aria-expanded={!!adding} disabled={!!adding}>
            <FiPlus aria-hidden />
          </button>
        </div>
      </div>
      {adding && <NewHabit day={day} resume={adding === "resume"} close={() => {
        setAdding(false);
        requestAnimationFrame(() => trigger.current?.focus());
      }} />}
      {habits.isPending && <p role="status">Loading habits…</p>}
      {habits.isError && <p role="alert">Couldn’t refresh habits. <button onClick={() => habits.refetch()}>Try again</button></p>}
      {habits.isSuccess && !items.length && !adding && <p className="cd-note">You haven’t added any habits yet.</p>}
      {items.map(h => <HabitLine key={h.id} habit={h} day={day} onSchedule={onSchedule} />)}
    </section>
  );
}
