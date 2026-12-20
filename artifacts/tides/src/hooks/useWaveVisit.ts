import { useEffect, useRef, useState } from "react";
import { storedTesterId } from "@/lib/tester-profile";
import { addDaysLocal, localDayRange } from "@/lib/dates";
import type { DayPlan } from "@/lib/compassDay";
import {
  VISIT_DAYS, WAVES_URL, clearArrival, prepareVisit, readArrival, weekAvailability,
  type DayDrafts, type ResumeDay, type ResumeEditor, type ReviewDraft, type WaveDestination,
} from "@/lib/waveVisit";
import { jsonArray } from "@/lib/jsonArray";
import { loadGCalEvents, loadGCalStatus } from "./useTides";

export async function loadCalendarPlans(testerId: string, signal?: AbortSignal) {
  return jsonArray<DayPlan>(await fetch("/api/planning/windows", { headers: { "x-tester-id": testerId }, signal }));
}

const leaving = "compass:opening-astrowaves";

// Only collect drafts on an intentional trip. Typing elsewhere in the app
// should never write a draft to storage or send it to Astrowaves.
export function useVisitDraft<K extends keyof DayDrafts>(key: K, value: DayDrafts[K]) {
  useEffect(() => {
    const take = (event: Event) => { (event as CustomEvent<DayDrafts>).detail[key] = value; };
    window.addEventListener(leaving, take);
    return () => window.removeEventListener(leaving, take);
  }, [key, value]);
}

export function useWaveVisit(owner: string, date: string, ready: boolean, connected: boolean,
  plans: DayPlan[] | undefined, lastRead: number, linksForDate?: (key: string) => Record<number, string>) {
  const [arrival] = useState(() => readArrival(owner));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    clearArrival();
    // A browser Back from /waves may revive the entire page from memory.
    // In that case the editor is still open and its inputs are already here.
    function restore(event: PageTransitionEvent) {
      if (event.persisted) { setBusy(false); pending.current = null; clearArrival(); }
    }
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pageshow", restore);
      pending.current?.abort();
    };
  }, [owner]);

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
  }

  async function open(destination: WaveDestination, editor?: ResumeEditor, review?: ReviewDraft) {
    if (pending.current) return;
    const request = new AbortController();
    pending.current = request;
    setBusy(true);
    setFailed(false);
    // Fetch a week only on demand. Keep today's normal calendar query small.
    // If the week can't be read, don't claim availability in Astrowaves.
    let calendar = null;
    if (ready && plans) {
      const timeout = setTimeout(() => request.abort(), 5000);
      try {
        // A dashboard can be open from breakfast to dinner. Refresh stale
        // Compass plans and connection status before promising a free week.
        const stale = Date.now() - lastRead >= 60_000;
        const [windows, status] = stale
          ? await Promise.all([loadCalendarPlans(owner, request.signal), loadGCalStatus(owner, request.signal)])
          : [plans, { connected, needsReconnect: false }];
        if (!status.needsReconnect) {
          const events = status.connected ? (await loadGCalEvents(owner, localDayRange(date).from,
            localDayRange(addDaysLocal(date, VISIT_DAYS - 1)).to, request.signal)).events : [];
          if (events.length < 500) calendar = weekAvailability(date, windows, events, linksForDate);
        }
      } catch { request.abort(); /* Calendar confirmation still happens on return. */ }
      finally { clearTimeout(timeout); }
    }
    if (pending.current !== request) return;
    if (storedTesterId() !== owner) { cancel(); setFailed(true); return; }
    const drafts: DayDrafts = {};
    window.dispatchEvent(new CustomEvent(leaving, { detail: drafts }));
    const resume: ResumeDay = {
      owner, sent: Date.now(), date, drafts, editor, review,
      origin: destination.view === "wave" ? "wave-" + destination.waveId.split(":")[0] : destination.view,
      setup: destination.view === "setup",
      anchor: editor?.kind === "event" ? "day-calendar" :
        editor ? (editor.kind === "task" ? "day-tasks" : "day-habits") :
        destination.view === "setup" ? "day-waves" : "day-suggestions",
    };
    try {
      prepareVisit(sessionStorage, resume, destination, calendar);
      history.replaceState({ ...history.state, compassVisit: resume.sent }, "");
      location.assign(WAVES_URL);
    } catch {
      cancel();
      setFailed(true);
    }
  }
  return { open, cancel, busy, failed, arrival };
}
export type WaveVisit = ReturnType<typeof useWaveVisit>;
