import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FiChevronRight, FiList, FiMoreHorizontal } from "react-icons/fi";
import { useCompassDay } from "@/hooks/useCompassDay";
import { useVisitDraft } from "@/hooks/useWaveVisit";
import { daySchedule } from "@/lib/compassDay";
import { localDateStr } from "@/lib/dates";
import { useTimeFormat } from "@/contexts/preferences-context";
import DaySky from "@/components/DaySky";
import DayAgenda from "@/components/DayAgenda";
import { DayTasks, DayEditTask, DayHabits } from "@/components/DayLists";
import DaySchedule, { type Linked, type ScheduleTarget } from "@/components/DaySchedule";
import { Planner } from "./secondaryViews";
import { useTester } from "@/contexts/tester-context";
import "./CompassHome.css";

type Props = {
  testerId: string;
  onCalendar: () => void;
  onNow: () => void;
  onWork: (tab: "tasks" | "habits") => void;
  onCapture: () => void;
  onSpread?: () => void;
  children?: ReactNode;
  examples?: ReactNode;
  searchOpen?: boolean;
};

function focusBooking(id: number) {
  requestAnimationFrame(() => {
    const row = document.getElementById("plan-" + id);
    const disclosure = row?.closest("details");
    if (disclosure) disclosure.open = true;
    row?.scrollIntoView({ block: "center" });
    row?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  });
}

/** Shared by the timing and workspace shells. The shells own navigation,
 * while this view owns a single local day and its calendar availability. */
export default function CompassHome({
  testerId, children, examples, onNow, onCalendar, onWork, onCapture, onSpread, searchOpen,
}: Props) {
  const day = useCompassDay(testerId);
  const qc = useQueryClient();
  const firstItems = ["unconfirmed-first-items", testerId];
  const { data: unconfirmed } = useQuery<string[]>({
    queryKey: firstItems, enabled: false, initialData: [],
  });
  const { lat, lon } = useTester();
  const fmt = useTimeFormat();
  const [target, setTarget] = useState<ScheduleTarget | null>(null);
  const { arrival } = day.visit;
  const [saved, setSaved] = useState("");
  const [recentId, setRecentId] = useState<number>();
  const [returnNote, setReturnNote] = useState("");
  const arrived = useRef(false);
  const enabled = useRef(false);
  // Neither the caller's title nor the activity label can identify a task.
  // Wait for current links, and never move an item booked in another tab.
  useEffect(() => {
    if (!arrival || arrived.current) return;
    const { proposal, resume, expired, booked } = arrival;
    if (arrival.enable && !enabled.current) {
      enabled.current = true;
      day.waves.show(true);
      return;
    }
    const editor = resume?.editor;
    if ((proposal || editor || booked) && (day.tasks.isPending || day.habits.isPending || day.plans.isPending)) return;
    if (!proposal && !editor && (day.calendarPending || day.waves.pending)) return;
    arrived.current = true;
    if (booked) {
      const links = day.waves.linksForDate?.(localDateStr(new Date(booked.start)));
      const plan = day.plans.data?.find(p => !p.adHoc && links?.[p.id] === booked.want &&
        Date.parse(p.startTime) === booked.start && Date.parse(p.endTime) === booked.end);
      if (plan) {
        setRecentId(plan.id);
        focusBooking(plan.id);
      } else setReturnNote("That appointment changed while you were away. Check your calendar for the latest time.");
      return;
    }
    let prior: Linked | undefined;
    if (editor && (!proposal || proposal.want === editor.want)) {
      if (editor.kind === "task") {
        const task = day.tasks.data?.find(t => t.id === editor.id && t.done !== "true");
        if (task && (task.planningWindowId ?? null) === editor.windowId &&
          (day.schedule.movable.has(task.id) || day.schedule.unscheduled.includes(task)))
          prior = { kind: "task", task };
      } else if (editor.kind === "habit") {
        const habit = day.habits.data?.find(h => h.id === editor.id);
        if (habit && (!habit.doneToday || (proposal && localDateStr(new Date(proposal.start)) !== day.date)))
          prior = { kind: "habit", habit };
      }
    }
    if (proposal) {
      const same = editor?.kind !== "event" && editor?.want === proposal.want;
      setTarget({ kind: "review", proposal, prior, lost: same && !prior, draft: arrival.draft });
    } else if (editor?.kind === "event") {
      setTarget({ kind: "event", resume: editor });
    } else if (prior) {
      setTarget({ ...prior, resume: editor });
    } else if (expired || editor) {
      setReturnNote(expired ? "That Astrowaves visit has ended. Choose a time again to review it here."
        : "That item is no longer available to schedule. Check your day for changes.");
    } else if (resume || arrival.openWaves) {
      const id = (arrival.enable || arrival.openWaves) && day.waves.state === "ready"
        ? "day-suggestions" : resume?.anchor ?? "day-waves";
      const origin = resume?.origin;
      const wave = origin?.startsWith("wave-") ? document.getElementById(origin) : null;
      const anchor = wave ?? document.getElementById(id) ?? document.getElementById("day-waves");
      const details = wave?.querySelector("details");
      if (details) details.open = true;
      const link = Array.from(anchor?.querySelectorAll<HTMLElement>("[data-waves-view]") ?? [])
        .find(node => node.dataset.wavesView === (wave ? "wave" : origin));
      anchor?.scrollIntoView({ block: wave ? "center" : "start" });
      (link ?? anchor?.querySelector<HTMLElement>("button, a"))?.focus({ preventScroll: true });
    }
  }, [arrival, day]);
  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(""), 7_000);
    return () => window.clearTimeout(timer);
  }, [saved]);
  const [actions, setActions] = useState(!!searchOpen);
  const [find, setFind] = useState(!!searchOpen);
  const [compare, setCompare] = useState(!!arrival?.resume?.drafts.compare);
  useVisitDraft("compare", compare);
  const [planOpen, setPlanOpen] = useState(() => {
    try { return !!localStorage.getItem("compass-planner-draft-" + testerId); } catch { return false; }
  });
  let searchedBefore = false;
  try { searchedBefore = localStorage.getItem("compass-has-searched") === "true"; } catch { /* private mode */ }
  const chosen = (day.plans.data ?? []).filter(p => !p.adHoc);
  const upcoming = chosen.filter(p => Date.parse(p.startTime) >= day.schedule.bounds.end)
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime)).filter((p, i) => i < 3 || p.id === recentId);
  const recentIsAhead = upcoming.some(item => item.id === recentId);
  const holding = day.schedule.unscheduled.length;
  const open = (item: ScheduleTarget) => { setTarget(item); setSaved(""); };

  const hasPicks = !!day.waves.choices?.picks.length;
  return (
    <>
      <div className="compass-day" id="day-top">
        <DaySky testerId={testerId} date={day.date} now={day.now} />
        <div className="cd-paper">
          <nav className="cd-jumps" aria-label="Today">
            <a href="#day-calendar" onClick={() => setCompare(false)}>Calendar</a>
            <a href="#day-tasks">Tasks</a>
            <a href="#day-habits">Habits</a>
            <a href={day.waves.state === "ready" ? "#day-suggestions" : "#day-waves"}
              onClick={() => setCompare(hasPicks)}>Astrowaves</a>
            <button type="button" className="cd-more" aria-label="More day actions"
              aria-expanded={actions} aria-controls="day-actions" onClick={() => {
                setActions(!actions);
                if (!actions) requestAnimationFrame(() =>
                  document.getElementById("day-actions")?.scrollIntoView({ block: "nearest" }));
              }}>
              <FiMoreHorizontal aria-hidden />
            </button>
          </nav>
          <div id="day-actions" className="cd-quick" data-open={actions}>
            <button type="button" onClick={onCapture}><FiList aria-hidden /> Add a list</button>
            {children && <button type="button" onClick={() => setFind(value => !value)}
              aria-expanded={find} aria-controls="day-search">Find a time <FiChevronRight aria-hidden /></button>}
            <button type="button" onClick={onNow}>What to do now <FiChevronRight aria-hidden /></button>
          </div>
          {children && <section className="compass-home-search" id="day-search"
            aria-labelledby="compass-request-title" hidden={!find}>
            <h2 id="compass-request-title">What are you making time for?</h2>
            {children}
            {!searchedBefore && day.plans.isSuccess && !chosen.length && examples}
          </section>}
          {unconfirmed.length > 0 && <div className="cd-saved" role="alert">
            <p>Compass couldn’t confirm these items. Check your lists before adding them again.</p>
            <ul>{unconfirmed.map((text, i) => <li key={i}>{text}</li>)}</ul>
            <button type="button" onClick={() => qc.setQueryData(firstItems, [])}>Dismiss</button>
          </div>}
          {returnNote && <p className="cd-saved" role="status">{returnNote}{" "}
            <button type="button" onClick={() => setReturnNote("")}>Dismiss</button>
          </p>}
          <div role="status" id="day-saved" className="cd-saved">{saved}</div>
          <div className="cd-columns">
            <DayAgenda day={day} onCalendar={onCalendar} open={open} compare={compare} onCompare={setCompare} />
            <div className="cd-lists">
              <DayTasks day={day} onOpen={() => onWork("tasks")} onSchedule={task => open({ kind: "task", task })} />
              <DayHabits day={day} onOpen={() => onWork("habits")} onSchedule={habit => open({ kind: "habit", habit })} />
              {day.tasks.isSuccess && !day.tasks.data.length && day.habits.isSuccess && !day.habits.data.length &&
                !unconfirmed.length && <p className="cd-restore-hint">
                  Have lists in another Compass account?{" "}<a href="/?restore">Restore with your key</a>
                </p>}
            </div>
          </div>
          {upcoming.length > 0 && (
            <details className="cd-next" open={recentIsAhead}>
              <summary>Coming up in Compass</summary>
              <ol>
                {upcoming.map(p => {
                  const start = new Date(p.startTime);
                  const date = localDateStr(start);
                  const { timed: [item], bounds } = daySchedule(date, day.tasks.data ?? [], [p], []);
                  return <li key={p.id} id={"plan-" + p.id} data-recent={p.id === recentId}>
                    <time dateTime={p.startTime}>{start.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · {fmt(start)}</time>
                    {item?.kind === "plan" && day.tasks.isSuccess && item.end <= bounds.end
                      ? <button type="button" aria-label={"Edit event " + p.title}
                          onClick={() => open({ kind: "edit", item })}>{p.title}</button>
                      : <span>{p.title}</span>}
                  </li>;
                })}
              </ol>
            </details>
          )}
          <div className="cd-week">
            <button type="button" aria-expanded={planOpen} aria-controls="day-planner" onClick={() => setPlanOpen(v => !v)}>
              Plan a few things <FiChevronRight aria-hidden />
            </button>
            {!!holding && onSpread && <button type="button" onClick={onSpread}>Spread tasks across the week <FiChevronRight aria-hidden /></button>}
          </div>
        </div>
        {day.editingTask && <DayEditTask day={day} task={day.editingTask} saved={setSaved} />}
        {target && <DaySchedule day={day} target={target} close={() => setTarget(null)}
          saved={(message, id) => {
            setTarget(null);
            setSaved(message);
            setRecentId(id);
            setCompare(false);
            if (id) focusBooking(id);
            else requestAnimationFrame(() => document.getElementById("day-saved")?.scrollIntoView({ block: "center" }));
          }} />}
      </div>
      <div id="day-planner">{planOpen && <Planner testerId={testerId} lat={lat} lon={lon} embedded />}</div>
    </>
  );
}
