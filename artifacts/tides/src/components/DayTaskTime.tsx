import { useEffect, useMemo, useState } from "react";
import { FiChevronRight } from "react-icons/fi";
import { useTimeFormat } from "@/contexts/preferences-context";
import { useTester } from "@/contexts/tester-context";
import type { CompassDayData } from "@/hooks/useCompassDay";
import { waveReason } from "@/lib/dayWaves";
import { runWaveJob, taskSearch, type ActivityOption, type TaskTime } from "@/lib/dayWaveSearch";

const notes = {
  "too-short": "There isn’t enough time left today.",
  asleep: "This activity won’t fit within today’s waking hours.",
  busy: "Your calendar has no opening that long today.",
  quiet: "No time stands out for this activity today.",
};

export default function DayTaskTime({ day, minutes, selected, choose }: {
  day: CompassDayData; minutes: number;
  selected?: { start: number; want: string };
  choose: (start: number, want: string) => void;
}) {
  const { profile, lat, lon, locationKnown } = useTester();
  const fmt = useTimeFormat();
  const [open, setOpen] = useState(false);
  const [activities, setActivities] = useState<ActivityOption[] | null>();
  const [want, setWant] = useState("");
  const [retry, setRetry] = useState(0);
  const [answer, setAnswer] = useState<{ request: object; result: TaskTime | null }>();
  const canCheck = open && locationKnown && day.calendarReady;
  useEffect(() => {
    if (!canCheck || activities) return;
    return runWaveJob<ActivityOption[]>({ mode: "activities" }, setActivities);
  }, [canCheck, activities, retry]);

  const busy = JSON.stringify(day.schedule.busy.map(({ start, end }) => ({ start, end })));
  const valid = minutes > 0 && Number.isInteger(minutes);
  const minute = Math.floor(day.now / 60_000);
  const request = useMemo(() => canCheck && want && valid
    ? taskSearch(day.date, Date.now(), want, minutes, lat, lon, JSON.parse(busy), profile?.chronotype)
    : null, [canCheck, day.date, minute, want, valid, minutes, lat, lon, busy, profile?.chronotype, retry]);
  useEffect(() => {
    if (!request || "note" in request) return;
    return runWaveJob<TaskTime>(request, result => setAnswer({ request, result }));
  }, [request]);
  const result: TaskTime | null | undefined = request?.note ? { note: request.note } : request && request === answer?.request ? answer.result : undefined;
  const pick = result && "pick" in result ? result.pick : null;
  const matches = pick && selected?.start === +pick.start && selected.want === want;

  return (
    <div className="cd-suggest">
      <button type="button" aria-expanded={open} aria-controls="day-check-wave" onClick={() => setOpen(value => !value)}>
        Check with Astrowaves <FiChevronRight aria-hidden />
      </button>
      <div id="day-check-wave" hidden={!open}>
        {!locationKnown ? <p>Set your location in Compass Settings to check the sky here.</p>
          : !day.calendarReady ? <p>Compass needs your calendar to check a time.</p>
          : activities && (
            <label>What kind of activity?
              <select value={want} onChange={e => setWant(e.target.value)}>
                <option value="">Choose an activity</option>
                {activities.map(a => <option key={a.want} value={a.want}>{a.name}</option>)}
              </select>
            </label>
          )}
        {canCheck && <div role="status">
          {activities === null || result === null ? (
            <p>Couldn’t check Astrowaves. <button type="button" onClick={() => setRetry(n => n + 1)}>Try again</button></p>
          ) : !activities || (request && !result) ? <p>Checking times…</p>
            : result && "note" in result ? <p>{notes[result.note]}</p>
            : pick && (
              <>
                <p>{fmt(pick.start)} to {fmt(pick.end)}{profile?.locationLabel && " · " + profile.locationLabel}</p>
                <small>{waveReason(pick.why[0])}</small>
                {matches ? <small>Selected as your start time</small> :
                  <button type="button" onClick={() => choose(+pick.start, want)}>Use {fmt(pick.start)}</button>}
              </>
            )}
        </div>}
      </div>
    </div>
  );
}
