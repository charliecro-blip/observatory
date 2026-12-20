import { useEffect, useState, type ReactNode } from "react";
import { FiChevronRight, FiList, FiMoreHorizontal } from "react-icons/fi";
import { useCompassDay } from "@/hooks/useCompassDay";
import { useTimeFormat } from "@/contexts/preferences-context";
import DaySky from "@/components/DaySky";
import DayAgenda from "@/components/DayAgenda";
import { DayTasks, DayEditTask, DayHabits } from "@/components/DayLists";
import DaySchedule, { type ScheduleTarget } from "@/components/DaySchedule";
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

/** Shared by the timing and workspace shells. The shells own navigation,
 * while this view owns a single local day and its calendar availability. */
export default function CompassHome({
  testerId, children, examples, onNow, onCalendar, onWork, onCapture, onSpread, searchOpen,
}: Props) {
  const day = useCompassDay(testerId);
  const { lat, lon } = useTester();
  const fmt = useTimeFormat();
  const [target, setTarget] = useState<ScheduleTarget | null>(null);
  const [saved, setSaved] = useState("");
  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(""), 7_000);
    return () => window.clearTimeout(timer);
  }, [saved]);
  const [actions, setActions] = useState(!!searchOpen);
  const [find, setFind] = useState(!!searchOpen);
  const [compare, setCompare] = useState(false);
  const [planOpen, setPlanOpen] = useState(() => {
    try { return !!localStorage.getItem("compass-planner-draft-" + testerId); } catch { return false; }
  });
  let searchedBefore = false;
  try { searchedBefore = localStorage.getItem("compass-has-searched") === "true"; } catch { /* private mode */ }
  const chosen = (day.plans.data ?? []).filter(p => !p.adHoc);
  const upcoming = chosen.filter(p => Date.parse(p.startTime) >= day.schedule.bounds.end)
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime)).slice(0, 3);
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
          <div role="status" className="cd-saved">{saved}</div>
          <div className="cd-columns">
            <DayAgenda day={day} onCalendar={onCalendar} open={open} compare={compare} onCompare={setCompare} />
            <div className="cd-lists">
              <DayTasks day={day} onOpen={() => onWork("tasks")} onSchedule={task => open({ kind: "task", task })} />
              <DayHabits day={day} onOpen={() => onWork("habits")} onSchedule={habit => open({ kind: "habit", habit })} />
            </div>
          </div>
          {upcoming.length > 0 && (
            <details className="cd-next">
              <summary>Coming up in Compass</summary>
              <ol>
                {upcoming.map(p => {
                  const start = new Date(p.startTime);
                  return <li key={p.id}>
                    <time dateTime={p.startTime}>{start.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · {fmt(start)}</time>
                    <span>{p.title}</span>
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
          saved={message => { setTarget(null); setSaved(message); }} />}
      </div>
      <div id="day-planner">{planOpen && <Planner testerId={testerId} lat={lat} lon={lon} embedded />}</div>
    </>
  );
}
