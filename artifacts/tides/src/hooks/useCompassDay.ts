import { useEffect, useState } from "react";
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTester } from "@/contexts/tester-context";
import { daySchedule, nextHabitTimes, type DayHabit, type DayTask } from "@/lib/compassDay";
import { localDateStr, localDayRange } from "@/lib/dates";
import { WINDOW_KEY_ROOTS } from "@/lib/invalidateWindows";
import { jsonArray } from "@/lib/jsonArray";
import { loadCalendarPlans, useWaveVisit } from "./useWaveVisit";
import { useDayWaves } from "./useDayWaves";
import { useGCalEvents, useGCalStatus } from "./useTides";

// A background tab can miss local midnight. Always re-read the clock on return.
function useDayClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 30_000);
    window.addEventListener("focus", tick);
    window.addEventListener("pageshow", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
      window.removeEventListener("pageshow", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

export function useCompassDay(testerId: string) {
  const { lat, lon } = useTester();
  const now = useDayClock();
  // An edit can move a task between lists, so its dialog lives above both.
  const [editingTask, editTask] = useState<DayTask | null>(null);
  const date = localDateStr(new Date(now));
  const range = localDayRange(date);
  const headers = { "x-tester-id": testerId };
  const tasks = useQuery({
    queryKey: ["tasks", testerId, "all"],
    queryFn: async () => jsonArray<DayTask>(await fetch("/api/tasks", { headers })),
    staleTime: 0, refetchOnWindowFocus: true,
  });
  const habits = useQuery({
    queryKey: ["habits", testerId, date, lat, lon],
    queryFn: async () => jsonArray<DayHabit>(await fetch(
      "/api/habits?today=" + date + "&lat=" + lat + "&lon=" + lon, { headers })),
    staleTime: 0, refetchOnWindowFocus: true,
  });
  // The saved calendar includes blocks begun yesterday that run into today.
  // The date-scoped endpoint only returns blocks which START today.
  const plans = useQuery({
    queryKey: ["timing-saved", testerId],
    queryFn: ({ signal }) => loadCalendarPlans(testerId, signal),
    staleTime: 0, refetchOnWindowFocus: true,
  });
  const google = useGCalStatus(testerId);
  const connected = google.data?.connected === true && !google.data.needsReconnect;
  const events = useGCalEvents(testerId, range.from, range.to, connected, google.data?.mode);
  const changing = useIsMutating({ mutationKey: ["gcal-connection", testerId] }) > 0;
  const schedule = daySchedule(date, tasks.data ?? [], plans.data ?? [], connected ? events.data?.events ?? [] : [], plans.isSuccess);
  const habitTimes = nextHabitTimes(schedule.timed, now);
  const calendarPending = changing || plans.isPending || google.isPending || (connected && events.isPending);
  const calendarReady = !calendarPending && !schedule.invalid && !plans.isError && !google.isError
    && !google.data?.needsReconnect && (!connected || !events.isError);
  const waves = useDayWaves(testerId, date, now, plans.data ?? [], schedule.busy, calendarReady);
  const visit = useWaveVisit(testerId, date, calendarReady, connected, plans.data,
    Math.min(plans.dataUpdatedAt, google.dataUpdatedAt), waves.linksForDate);
  return { testerId, date, now, visit, tasks, editingTask, editTask, habits, habitTimes, plans, google, connected, events, schedule, calendarPending, calendarReady, waves };
}

export type CompassDayData = ReturnType<typeof useCompassDay>;

export class CalendarConflict extends Error {}

interface Write {
  url: string;
  method: "POST" | "PATCH" | "DELETE";
  body?: object;
  version?: string;
  onCreated?: (id: number) => void;
}

const refreshKeys = {
  tasks: ["tasks", "tasks-today", "calendar-tasks", "shape-day", "shape-week", "needs-resolution"],
  habits: ["habits", "calendar-habits"],
  plans: [...WINDOW_KEY_ROOTS,
    "planning-windows-today", "tasks", "calendar-tasks", "tasks-today", "shape-day", "shape-week"],
};

/** Mutations stay pending until every currently displayed list has reloaded.
 * A failed status must never turn a checkbox green. */
export function useDayWrite(testerId: string, target: keyof typeof refreshKeys, recordId?: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ["day-write", testerId, target, recordId],
    mutationFn: async ({ url, method, body, version, onCreated }: Write) => {
      const response = await fetch(url, {
        method, headers: {
          "x-tester-id": testerId, "Content-Type": "application/json",
          ...(version && { "If-Match": '"' + version + '"' }),
        },
        body: body && JSON.stringify(body),
      });
      if (response.status === 409 && target === "plans") throw new CalendarConflict();
      if (!response.ok) throw new Error("Compass write failed (" + response.status + ")");
      if (onCreated) {
        const row = await response.json();
        if (!Number.isSafeInteger(row?.id) || row.id < 1) throw new Error("Missing calendar id");
        onCreated(row.id);
      }
    },
    onSettled: async () => {
      const keys = [...refreshKeys[target], "logs-day", "momentum", "north-stars"];
      await Promise.all(keys.map(root => qc.invalidateQueries({ queryKey: [root] })));
    },
  });
}
