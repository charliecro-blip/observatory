import { useEffect, useMemo, useState } from "react";
import { FiChevronRight } from "react-icons/fi";
import { useTimeFormat } from "@/contexts/preferences-context";
import { useTester } from "@/contexts/tester-context";
import type { CompassDayData } from "@/hooks/useCompassDay";
import type { Interval } from "@/lib/compassDay";
import type { ScheduleInput } from "@/lib/waveVisit";
import AstrowavesLink, { VisitStatus } from "./AstrowavesLink";
import { waveReason, windDownHours } from "@/lib/dayWaves";
import { rescheduleSearch, runWaveJob, taskSearch, type ActivityOption, type SavedActivity, type TaskTime } from "@/lib/dayWaveSearch";

const notes = {
  "too-short": "There isn’t enough time left today.",
  asleep: "This activity won’t fit within today’s waking hours.",
  busy: "Your calendar has no opening that long today.",
  quiet: "No time stands out for this activity today.",
};
const windDownNotes = {
  ...notes,
  asleep: "Astrowaves suggests this activity only if it ends at least two hours before bed.",
  busy: "Astrowaves couldn’t find a free time that ends at least two hours before bed.",
};

export default function DayTaskTime({ day, minutes, selected, choose, editor, initialWant, blocked, activity }: {
  editor?: ScheduleInput; initialWant?: string;
  blocked: Interval[]; activity?: SavedActivity;
  day: CompassDayData; minutes: number;
  selected?: { start: number; want: string };
  choose: (start: number, want: string) => void;
}) {
  const { profile, lat, lon, locationKnown } = useTester();
  const fallback = !locationKnown && day.waves.clock;
  const fmt = useTimeFormat();
  const [open, setOpen] = useState(!!initialWant);
  const [activities, setActivities] = useState<ActivityOption[] | null>();
  const [chosen, setWant] = useState(initialWant ?? "");
  const want = activity?.want ?? chosen;
  const messages = windDownHours(want) ? windDownNotes : notes;
  const [retry, setRetry] = useState(0);
  const [answer, setAnswer] = useState<{ request: object; result: TaskTime | null }>();
  const canCheck = open && day.calendarReady;
  useEffect(() => {
    if (!canCheck || activities || activity) return;
    return runWaveJob<ActivityOption[]>({ mode: "activities" }, setActivities);
  }, [canCheck, activities, activity, retry]);

  const busy = JSON.stringify(blocked.map(({ start, end }) => ({ start, end })));
  const valid = minutes > 0 && Number.isInteger(minutes);
  const minute = Math.floor(day.now / 60_000);
  const request = useMemo(() => {
    if (!canCheck || !want || !valid) return null;
    if (activity) return rescheduleSearch(day.date, Date.now(), minutes, JSON.parse(busy), activity);
    if (locationKnown) return taskSearch(day.date, Date.now(), want, minutes, lat, lon, JSON.parse(busy), profile?.chronotype);
    if (fallback) return rescheduleSearch(day.date, Date.now(), minutes, JSON.parse(busy), { ...fallback, want, flavor: undefined });
    return null;
  }, [canCheck, activity, locationKnown, fallback, day.date, minute, want, valid, minutes, lat, lon, busy, profile?.chronotype, retry]);
  useEffect(() => {
    if (!request || "note" in request) return;
    return runWaveJob<TaskTime>(request, result => setAnswer({ request, result }));
  }, [request]);
  const result: TaskTime | null | undefined = request?.note ? { note: request.note } : request && request === answer?.request ? answer.result : undefined;
  const pick = result && "pick" in result ? result.pick : null;
  const matches = pick && selected?.start === +pick.start && selected.want === want;
  const city = activity ? activity.city : fallback ? fallback.city : profile?.locationLabel;

  return (
    <div className="cd-suggest">
      <button type="button" aria-expanded={open} aria-controls="day-check-wave" onClick={() => setOpen(value => !value)}>
        Check with Astrowaves <FiChevronRight aria-hidden />
      </button>
      <div id="day-check-wave" hidden={!open}>
        {!day.calendarReady ? <p>Compass needs your calendar to check a time.</p>
          : !activity && activities && (
            <label>What kind of activity?
              <select value={want} onChange={e => setWant(e.target.value)}>
                <option value="">Choose an activity</option>
                {activities.map(a => <option key={a.want} value={a.want}>{a.name}</option>)}
              </select>
            </label>
          )}
        {canCheck && <div role="status">
          {(!activity && activities === null) || result === null ? (
            <p>Couldn’t check Astrowaves. <button type="button" onClick={() => setRetry(n => n + 1)}>Try again</button></p>
          ) : (!activity && !activities) || (request && !result) ? <p>Checking times…</p>
            : result && "note" in result ? <p>{messages[result.note]}</p>
            : pick && (
              <>
                <p>{fmt(pick.start)} to {fmt(pick.end)}{city && " · " + city}</p>
                <small>{waveReason(pick.why[0])}</small>
                {matches ? <small>Selected as your start time</small> :
                  <button type="button" onClick={() => choose(+pick.start, want)}>Use {fmt(pick.start)}</button>}
              </>
            )}
        </div>}
        {canCheck && fallback && !activity && <small>
          Using {fallback.city || "your location"} and your waking hours from Astrowaves.
        </small>}
        {canCheck && !locationKnown && !activity && !fallback && <small>
          Pick a city in Astrowaves, or save your location in Compass Settings to check times here.
        </small>}
        {editor && canCheck && want && valid && minutes <= 1440 && (
          <div className="cd-more-times">
            <AstrowavesLink visit={day.visit} to={{ view: "find", want, minutes, oneOff: true }}
              editor={{ ...editor, want, selected: selected?.want === want && selected.start === editor.instant }}>
              {day.waves.state === "ready" ? "Compare times in Astrowaves" : "Open Astrowaves for more times"}
            </AstrowavesLink>
            <small>Your {editor.kind} stays in Compass while you compare times for this activity.</small>
            <VisitStatus visit={day.visit} />
          </div>
        )}
      </div>
    </div>
  );
}
