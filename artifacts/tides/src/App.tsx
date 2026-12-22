import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ApiErrorBanner } from "@/components/ApiError";
import { TesterProvider, useTester } from "@/contexts/tester-context";
import { CHRONOTYPE_OPTIONS } from "@/lib/tester-profile";
import type { ChronotypeProfile, Weekday, FreeWindow } from "@/lib/tester-profile";
import { PreferencesProvider, usePreferences } from "@/contexts/preferences-context";
import { RHYTHMS, TRIM_FOLDS, type Rhythm } from "@/lib/preferences";
import { ThemeProvider, useTheme } from "@/contexts/theme-context";
import { EntitlementsProvider } from "@/contexts/entitlements-context";
import { useIsMobile, getForceMobile, setForceMobile } from "@/hooks/useIsMobile";
import { Calendar, Home, Launch, Log, MobileInstruments, Planets, Rail, Settings } from "@/pages/secondaryViews";
import SpotlightTour, { useDayTour } from "@/components/SpotlightTour";
import { Guide } from "@/components/Guide";
import AccountMenu from "@/components/AccountMenu";
import { tourPending } from "@/lib/tour";
import { applyTextScale } from "@/lib/textScale";
import { SessionTimer } from "@/components/SessionTimer";
import MomentAdvisor from "@/components/MomentAdvisor";
import { useTidesNow, useTidesWeek } from "@/hooks/useTides";
import { logEvent } from "@/lib/analytics";
import FeedbackDoor from "@/components/FeedbackDoor";
import { ELEMENT_COLORS } from "@/lib/elements";
import { PLANET_COLORS } from "@/lib/planetColors";
import { parseWhen, formatDueChip } from "@/lib/parseWhen";
import { localDateStr } from "@/lib/dates";
import { localToday, addDaysLocal } from "@/lib/dates";
import { clearArrival, readArrival, type WaveProposal } from "@/lib/waveVisit";
import CompassHome from "@/pages/CompassHome";
import RestoreAccount from "@/pages/RestoreAccount";
import { savedAccounts } from "@/lib/accountSync";
import WelcomeDay from "@/components/WelcomeDay";
import FindTime from "@/pages/FindTime";
import { useDialog } from "@/hooks/useDialog";

import { WorkPage, QuickCapture, type WorkTab } from "@/pages/Workspace";


/**
 * Measured 2026-08-02: a single cold load fired **27 API requests across 20
 * distinct paths**, seven of them duplicated. Production TTFB is ~0.5s on
 * every endpoint — even `/api/healthz`, which does no work — so the cost is
 * per-REQUEST, not per-byte (payloads are already gzipped: the day payload is
 * 9.4 KB on the wire). With ~6 connections per host that's several round-trip
 * waves before the page settles.
 *
 * The client was constructed with no defaults at all, which means React
 * Query's own: `staleTime: 0` (every component that mounts re-fetches, even
 * if an identical query resolved a second ago) and `retry: 3` (a 404 or a 503
 * from an unconfigured integration is attempted four times).
 *
 * These defaults are chosen for data that describes the SKY: it changes on
 * the scale of minutes, so a minute of staleness is invisible to the user and
 * removes a whole class of redundant fetches. Individual queries that need
 * fresher data still override staleTime themselves.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      /**
       * FAIL LOUDLY, NEVER PAUSE SILENTLY.
       *
       * react-query's default `networkMode: "online"` consults its own
       * onlineManager before fetching or retrying; if that reports offline,
       * the query PAUSES — `status: "pending"` indefinitely, `isError` never
       * fires, and every error branch in the app keyed on `isError` becomes
       * unreachable in the one situation it was written for. Home's outage
       * state was measured unreachable this way: `fetchStatus: "paused"`,
       * `failureCount: 1`, spinner forever, while a hand-rolled fetch to the
       * same URL answered 500 in 12ms.
       *
       * "always" lets the fetch run and FAIL, which reaches the error states
       * the app has spent weeks building. This is the house rule — "a failed
       * request stops looking like an empty life" — applied to the transport:
       * a browser that thinks it is offline is a hypothesis, and an actual
       * failed request is the fact. The retry policy below still bounds the
       * cost at one retry.
       */
      networkMode: "always",
      // A 4xx is a fact about the request, not a transient failure — retrying
      // a missing natal chart three more times cannot make it exist. Retry
      // only genuine server/network errors, and only once.
      retry: (failureCount, error: unknown) => {
        const status = (error as { status?: number })?.status;
        if (typeof status === "number" && status >= 400 && status < 500) return false;
        return failureCount < 1;
      },
      // Coming back to the tab shouldn't re-run twenty queries; staleTime
      // already governs when the data is genuinely old enough to refresh.
      refetchOnWindowFocus: false,
    },
    // Mutations pause the same way, and a paused mutation is worse: the user
    // acted, the write is parked, and the ✓ they are waiting for never comes —
    // with no error either. The write-status sprint made every mutation check
    // `r.ok`; that check can only run if the request is allowed to happen.
    mutations: {
      networkMode: "always",
    },
  },
});

type View = "day"|"home"|"calendar"|"work"|"launch"|"log"|"planets"|"settings";

// Primary tabs = the loop (owner 2026-07-29: Compass is an enchanted
// productivity app — the nav carries only the daily journey). Today is the
// tide you're in; Calendar is time's whole home (grid + 30-day water strip +
// Log as sub-tab); Aims is where you steer (Guiding Stars → Tasks + Habits);
// Plan is scheduling/electional. Everything else is enchantment content
// reached in context, not by tab: Planets (like Settings) is a destination
// you land on from teachable moments, Log flavor stamps, and the reference
// that lives on it (the Almanac tab is retired; its wave chart moved to
// Calendar, its reference moved to Planets).
// Order mirrors the journey (game plan §8D, owner-ratified 2026-08-01):
// orient → act/schedule → connect to direction → inspect the wider timeline.
// "Stars" over "Aims": the feature is called Guiding Stars everywhere else,
// and one name per concept is the terminology rule (GPT audit §11).
// 2026-08-04: Home leads — the homepage became the dashboard centred on the
// Compass and the to-do dump, and Today kept the narrower job of laying the
// day out in time.
//
// Today is the same day in both shells. The former Home dashboard remains
// available as Overview for its longer readings and work in progress.
const TOP_TABS: {id:View; label:string; zoom?:boolean}[] = [
  {id:"day",      label:"Today"},
  {id:"home",     label:"Overview"},
  {id:"calendar", label:"Calendar", zoom:true},
  {id:"work",     label:"Stars"},
  {id:"launch",   label:"Plan"},
  {id:"log",      label:"Log"},
];

// Structured election context handed from Auspice's picker into Ask. The
// windows are facts from the deterministic engine; the note is the user's own.
export interface AskElectionContext {
  activity: string;
  note?: string;
  windows: { label: string; tier?: string; why?: string }[];
  /**
   * The pick the question is ABOUT, when the ask came from a surface that
   * was showing one (Home's loop, most of all). Handed to the advisor AS
   * the strongest fit. The seed question
   * names an item, and answering about a different engine's pick is the
   * two-authorities bug wearing a chat interface (owner caught it live,
   * 2026-08-18: asked about one title, answered about another).
   */
  subject?: { title: string; why?: string; when?: string; kind?: string };
}


// ── Onboarding ────────────────────────────────────────────────────────────────

/**
 * FIRST RUN, 2026-08-24.
 *
 * The sequence was: intro, name, how-much-astrology, working rhythm, birth
 * date, birth time, birth place, a DST question, chronotype, free windows —
 * ten answers before anyone had seen the product do anything. That is a lot of
 * trust to ask for before delivering any, and it front-loads the two questions
 * (chart, chronotype) that only make sense once you want the thing they
 * improve.
 *
 * It is now: your name, how Compass should meet you, and three real things you
 * are holding. Then the app. The third is the point — Compass is empty until
 * it knows what you are carrying, and every screen before that is a screen
 * spent describing a product the person has not used.
 *
 * `birth` and `chronotype` survive as steps because they are the CONTEXTUAL
 * asks: the shell enters this modal at `birth` when someone wants a chart, and
 * chronotype belongs at the moment scheduling first needs to know when you are
 * awake. Neither is in the first run any more.
 */
type OnboardStep = "name" | "meet" | "hold" | "birth" | "chronotype" | "done";

function OnboardingModal({ onComplete, existingTesterId, startAt, proposal, restoringAccount, onSample, openWaves }: {
  openWaves?: boolean;
  onSample?: () => void;
  restoringAccount?: boolean;
  proposal?: WaveProposal;
  /** `holding` is the three-things capture; empty when skipped. */
  onComplete: (name: string, holding?: string[], starters?: boolean) => void | Promise<void>;
  existingTesterId?: string | null;
  /** Where to enter. Absent = the first run. `birth` and `chronotype` are
   *  the contextual asks, opened by the shell at the moment each becomes
   *  worth answering rather than before anyone has used the thing it
   *  improves. */
  startAt?: OnboardStep;
}) {
  const { updateChronotype, restoreFromCode } = useTester();
  // THROUGH THE PROVIDER, not around it. This modal renders inside Shell,
  // which is inside PreferencesProvider, so the provider's state was already
  // loaded before any intake answer was written. The old path wrote straight
  // to localStorage on the claim that the provider "mounted after
  // onboarding" — it no longer does, so "The full chart" chosen here showed
  // as "medium" until the next reload (found 2026-08-21 while adding the
  // rhythm question, which failed the same way).
  const { updateDisplay } = usePreferences();
  const [step, setStep] = useState<OnboardStep>(startAt ?? "name");
  const [name, setName] = useState("");
  const question = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!question.current) return;
    question.current.focus({ preventScroll: true });
    question.current.closest("main")?.scrollIntoView({ block: "start" });
  }, [step]);
  // How much astrology to show — the intake question (owner 2026-07-22).
  // Default "medium" is the friendlier middle for the glaze-over majority.
  const [astroDetail, setAstroDetailState] = useState<"minimal" | "medium" | "full">("medium");
  const chooseAstroDetail = (lvl: "minimal" | "medium" | "full") => { logEvent("onboard_astro_detail", { level: lvl }); setAstroDetailState(lvl); updateDisplay({ astroDetail: lvl }); };
  // How Compass meets you — the free half of the working-rhythm idea, asked
  // here so the first Home a person sees is shaped for them rather than for
  // the owner (DESIGN-WORKING-RHYTHM-2026-08-21 §5, §6). Shipped 2026-08-21.
  const [rhythm, setRhythmState] = useState<Rhythm>("tide");
  const chooseRhythm = (r: Rhythm) => { logEvent("onboard_rhythm", { rhythm: r }); setRhythmState(r); updateDisplay({ rhythm: r, collapsedModules: TRIM_FOLDS[r] }); };
  // Returning-user path: restore an existing identity from its account key
  // instead of creating a fresh one.
  // The three lines are held here, not saved as they are typed: the account
  // does not exist until the run finishes, and a half-created account holding
  // one task is a worse state than none.
  const [holding, setHolding] = useState<string[]>(["", "", ""]);
  const [starters, setStarters] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(false);
  const submitting = useRef(false);
  const [showRestore, setShowRestore] = useState(!!restoringAccount);
  const [restoreCode, setRestoreCode] = useState("");
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  async function handleRestore() {
    if (restoring || creating || !restoreCode.trim()) return;
    setRestoring(true);
    setRestoreError(null);
    const result = await restoreFromCode(restoreCode.trim());
    setRestoring(false);
    if (!result.ok) setRestoreError(result.message ?? "Couldn't restore that key.");
  }
  // Chart entry is only offered after signup, from an existing account.
  const createdTesterId = existingTesterId;

  // Birth form state
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  // "I don't know my birth time" — computes a planets-only "timeless" chart
  // instead of inventing an Ascendant/houses off a noon guess.
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [birthPlace, setBirthPlace] = useState("");
  const [birthLat, setBirthLat] = useState<number | null>(null);
  const [birthLon, setBirthLon] = useState<number | null>(null);
  const [utcOffset, setUtcOffset] = useState<number>(-new Date().getTimezoneOffset() / 60);
  // The geocoder supplies the STANDARD-time offset. Births during daylight
  // saving need +1 or the whole chart shifts by about one house — a silent
  // trap for roughly half of all birthdays. Auto-suggested from birth month +
  // hemisphere; the user can always override.
  const [dstAtBirth, setDstAtBirth] = useState(false);
  const [dstTouched, setDstTouched] = useState(false);

  function suggestDst(dateStr: string, lat: number | null) {
    if (dstTouched || !dateStr || lat == null) return;
    const month = parseInt(dateStr.split("-")[1] ?? "0", 10);
    const northernSummer = month >= 4 && month <= 9 && lat >= 24;
    const southernSummer = (month >= 10 || month <= 3) && lat <= -24;
    setDstAtBirth(northernSummer || southernSummer);
  }
  const [locationResults, setLocationResults] = useState<any[]>([]);
  const [locationSearch, setLocationSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [birthSaveError, setBirthSaveError] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Chronotype form state — a lightweight v1: one weekday window + one weekend
  // window (applied across their respective days), rather than a full 7-day
  // editor. Per-day fine-tuning can be added to Settings later.
  const [chronoProfile, setChronoProfile] = useState<ChronotypeProfile | null>(null);
  const [chronoDescription, setChronoDescription] = useState("");
  const [weekdayStart, setWeekdayStart] = useState("18:00");
  const [weekdayEnd, setWeekdayEnd] = useState("22:00");
  const [weekendStart, setWeekendStart] = useState("09:00");
  const [weekendEnd, setWeekendEnd] = useState("21:00");
  // Solar profile — typical wake/sleep, so the tide chart can shade the
  // user's personal night and best-times can skip sleeping hours.
  const [wakeTime, setWakeTime] = useState("07:00");
  const [sleepTime, setSleepTime] = useState("23:00");
  // The exact times / free windows / description are fine-tuning behind a
  // disclosure — picking a rhythm group already answers the question.
  const [chronoDetail, setChronoDetail] = useState(false);

  function buildFreeWindows(): Record<Weekday, FreeWindow> {
    const weekdayWin: FreeWindow = { start: weekdayStart, end: weekdayEnd, flexibility: "flex" };
    const weekendWin: FreeWindow = { start: weekendStart, end: weekendEnd, flexibility: "flex" };
    return { mon: weekdayWin, tue: weekdayWin, wed: weekdayWin, thu: weekdayWin, fri: weekdayWin, sat: weekendWin, sun: weekendWin };
  }

  function handleChronotypeSubmit(e: React.FormEvent) {
    e.preventDefault();
    onComplete(name.trim() || "Observer");
    // Submitting without picking a group used to save NOTHING — the same hole
    // as skipping. Store the defaults instead, flagged `assumed` so the app
    // never treats its own guess as the user's word (this is what keeps the
    // dead-of-night floor in force for them).
    updateChronotype({
      profile: chronoProfile ?? "steady",
      description: chronoDescription.trim() || undefined,
      freeWindows: buildFreeWindows(),
      wakeTime, sleepTime,
      ...(chronoProfile ? {} : { assumed: true as const }),
      updatedAt: new Date().toISOString(),
    });
  }

  // Skipping keeps the FORM'S DEFAULTS (07:00–23:00) rather than storing
  // nothing. Chronotype is load-bearing — ritual timing, the planner's waking
  // hours, and the sleep shading on the tide chart all read it — and with no
  // record at all `sleepIntervals` returns [], so the planner will happily
  // propose a 3am window. A typical rhythm is a far better prior than none,
  // and Settings still owns the real answer whenever they want to give it.
  function handleChronotypeSkip() {
    onComplete(name.trim() || "Observer");
    updateChronotype({
      profile: chronoProfile ?? "steady",
      freeWindows: buildFreeWindows(),
      wakeTime, sleepTime,
      assumed: true,   // not user-stated — never present this as their answer
      updatedAt: new Date().toISOString(),
    });
  }

  function handleNameSubmit(e: React.FormEvent) {
    e.preventDefault();
    // A visitor from Astrowaves has already chosen what to do.
    // Leave setup questions for later and keep any proposed event a draft.
    if (creating || restoring || ((proposal || openWaves) && !name.trim())) return;
    if (proposal || openWaves) { void finishFirstRun(); return; }
    setStep("meet");
  }

  async function searchLocation(q: string) {
    if (q.length < 2) { setLocationResults([]); return; }
    setSearching(true);
    try {
      const r = await fetch(`/api/location-search?q=${encodeURIComponent(q)}`);
      const data = await r.json();
      // Backend returns a bare array of LocationResult
      setLocationResults(Array.isArray(data) ? data : (data.results ?? []));
    } catch {
      setLocationResults([]);
    } finally {
      setSearching(false);
    }
  }

  function handleLocationInput(v: string) {
    setLocationSearch(v);
    setBirthPlace(v);
    setBirthLat(null); setBirthLon(null);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => searchLocation(v), 400);
  }

  function pickLocation(r: any) {
    const label = r.displayName ?? r.formatted ?? r.name ?? locationSearch;
    setBirthPlace(label);
    setBirthLat(r.lat);
    setBirthLon(r.lon);
    setLocationSearch(label);
    setLocationResults([]);
    // Prefer the geocoder's real timezone offset; fall back to a lon-based estimate.
    if (r.utcOffsetStandard != null) setUtcOffset(Math.round(r.utcOffsetStandard));
    else if (r.lon != null) setUtcOffset(Math.round(r.lon / 15));
    suggestDst(birthDate, r.lat ?? null);
  }

  // Was: fire-and-forget — a 429/500 here meant the person finished onboarding
  // believing their chart was saved, and every reading afterward silently said
  // "add your birth details" with no clue why (audit P0 #2). Now returns
  // success so the caller can block advancing and say so.
  async function saveBirthData(): Promise<boolean> {
    if (!createdTesterId || !birthDate || birthLat == null || birthLon == null) return false;
    setSaving(true);
    setBirthSaveError(false);
    try {
      const r = await fetch("/api/natal-chart", {
        method: "POST",
        headers: { "x-tester-id": createdTesterId, "Content-Type": "application/json" },
        body: JSON.stringify({
          birthDate,
          birthTime: timeUnknown ? "12:00" : (birthTime || "12:00"),
          birthPlace,
          birthLat,
          birthLon,
          utcOffset: utcOffset + (!timeUnknown && dstAtBirth ? 1 : 0),
          timeKnown: !timeUnknown && !!birthTime,
        }),
      });
      if (!r.ok) { setBirthSaveError(true); return false; }
      return true;
    } catch {
      setBirthSaveError(true);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleBirthSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (birthDate && birthLat != null) {
      const ok = await saveBirthData();
      if (!ok) return; // stay on this step — don't advance past a save that didn't happen
    }
    logEvent("onboard_chart_added");
    // Contextual now, so this is the end of the errand rather than the middle
    // of a queue. Nothing follows the chart.
    onComplete(name.trim() || "Observer");
  }

  async function finishFirstRun() {
    if (submitting.current) return;
    submitting.current = true;
    setCreating(true);
    setCreateError(false);
    const lines = holding.map(l => l.trim()).filter(Boolean);
    logEvent("onboard_hold", { count: lines.length });
    // Keep the deferred chart question out of the first day.
    try {
      localStorage.setItem("obs_birth_skipped", "1");
      localStorage.setItem("obs_saw_intro", "1");
    } catch { /* private browsing — the prompt reappearing is survivable */ }
    try {
      await onComplete(name.trim() || "Observer", lines, starters);
    } catch {
      submitting.current = false;
      setCreateError(true);
      setCreating(false);
    }
  }

  const retryAccount = createError && <p role="alert" className="cd-signup-error">
    Compass couldn’t open your account. Check your connection and try again.
  </p>;

  function handleSkip() {
    // "Show me today →" skips the CHART, not the rhythm. It used to exit
    // onboarding entirely — which meant the chartless user (the one who most
    // needs behaviour-personalization) was exactly the one who never got asked
    // for wake/sleep, and rituals, re-homing and planner hours all fell back
    // to wall-clock guesses. Chronotype has its own skip; nobody is gated.
    //
    // The flag matters: the shell re-prompts for a chart whenever there is no
    // natal row AND no record of declining. Without it, skipping the chart
    // then finishing the rhythm step bounced straight back to the birth form
    // — an onboarding loop (caught live, first browser run of this change).
    localStorage.setItem("obs_birth_skipped", "1");
    logEvent("onboard_chart_skipped");
    onComplete(name.trim() || "Observer");
  }

  const cardStyle: React.CSSProperties = {
    background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 16,
    padding: "clamp(18px, 6vw, 32px)", maxWidth: 410, width: "100%",
  };

  if (step === "name") return (
    <div style={{ minHeight:"100dvh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", background: "var(--color-background)", padding:"16px" }}>
      <div style={cardStyle}>
        <div style={{ textAlign:"center", marginBottom:proposal ? 12 : 20 }}>
          <div style={{ fontSize:36, fontWeight:400, fontFamily:"var(--font-display)", letterSpacing:"0.01em", color: "var(--color-primary)", marginBottom:6 }}>Compass</div>
          {proposal ? (
            <div className="cd-arrival">
              <h1>{proposal.title}</h1>
              <time dateTime={new Date(proposal.start).toISOString()}>{new Date(proposal.start).toLocaleString("en-US", {
                weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
              })} · {proposal.minutes} min</time>
              <p>Sign in or create an account to check this time against your Compass calendar before you save it.</p>
              {!creating && !restoring && <a href="/waves/index.html?from=review">Back to Astrowaves</a>}
            </div>
          ) : openWaves ? (
            <div className="cd-arrival">
              <h1>Astrowaves on Today</h1>
              <p>After you sign in, you can choose whether to show suggestions from this browser alongside your tasks, habits and calendar.</p>
              {!creating && !restoring && <a href="/waves/index.html" onClick={clearArrival}>Back to Astrowaves</a>}
            </div>
          ) : <div style={{ fontSize:14, color:"var(--text-2)", lineHeight:1.6 }}>{showRestore ? "Restore your calendar, tasks and habits with your account key." : "Plan your day around your calendar, tasks and habits."}</div>}
        </div>
        {!showRestore && <form onSubmit={handleNameSubmit}>
          <label htmlFor="account-name" style={{ display:"block", fontSize:14, color:"var(--text-2)", marginBottom:6, fontWeight:500 }}>Your name</label>
          <input id="account-name" disabled={creating} required={!!proposal || openWaves}
            value={name} onChange={e => setName(e.target.value)}
            placeholder="What should we call you?" autoFocus={!proposal && !openWaves}
            style={{ width:"100%", padding:"10px 13px", borderRadius:9, border:"1px solid var(--color-border)", fontSize:16, marginBottom:16, background: "var(--color-card-2)", boxSizing:"border-box" }}
          />
          {retryAccount}
          <button type="submit" disabled={creating || ((!!proposal || openWaves) && !name.trim())} className="cd-signup-submit">
            {creating ? "Opening Compass…" : proposal ? "Create account and review" : openWaves ? "Create account and open Today" : <>Continue <span aria-hidden="true">→</span></>}
          </button>
        </form>}

        {/* Returning user — restore from account key */}
        {!showRestore ? (
          <button disabled={creating} onClick={() => {
            if (savedAccounts().length && !proposal && !openWaves) { window.location.assign("/?restore"); return; }
            setShowRestore(true); setCreateError(false);
          }} style={{ width:"100%", minHeight:44, marginTop:12, fontSize:14, color:"var(--text-2)", background:"none", border:"none", cursor:"pointer", textDecoration:"underline" }}>
            Restore with my account key
          </button>
        ) : (
          <div style={{ marginTop:14, paddingTop:14, borderTop:"1px solid var(--color-border)" }}>
            <label htmlFor="account-key" style={{ display:"block", fontSize:14, color:"var(--text-2)", marginBottom:6, fontWeight:500 }}>Your account key</label>
            <div className="cd-account-key">
              <input
                id="account-key" type="password" autoComplete="current-password" autoCapitalize="characters" spellCheck={false}
                disabled={restoring} value={restoreCode} onChange={e => { setRestoreCode(e.target.value); setRestoreError(null); }}
                onKeyDown={e => e.key === "Enter" && handleRestore()}
                placeholder="TIDE-XXXX-XXXX" autoFocus
                style={{ flex:1, minWidth:0, padding:"9px 12px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:16, background:"var(--color-card-2)", letterSpacing:"1px", textTransform:"uppercase" }}
              />
              <button onClick={handleRestore} disabled={restoring || !restoreCode.trim()}
                style={{ minHeight:44, padding:"9px 16px", borderRadius:8, border:"none", fontSize:14, fontWeight:600, cursor:"pointer",
                  background: restoreCode.trim() ? "#1a2a3a" : "var(--color-border)", color: restoreCode.trim() ? "#ffffff" : "var(--text-3)" }}>
                {restoring ? "…" : "Restore"}
              </button>
            </div>
            {restoreError && <div role="alert" style={{ fontSize:14, color:"var(--text-2)", marginTop:6 }}>{restoreError}</div>}
            <div style={{ fontSize: 14, color:"var(--text-2)", marginTop:6, lineHeight:1.5 }}>
              Your key is in Settings <span aria-hidden="true">→</span> Account on the device you signed up with.
            </div>
            <button type="button" className="cd-try-waves" disabled={restoring}
              onClick={() => setShowRestore(false)}>Create a new account instead</button>
          </div>
        )}

        {!proposal && onSample && <button type="button" className="cd-try-waves" disabled={restoring} onClick={onSample}>Back to the sample day</button>}
        {!proposal && !openWaves && !onSample && !showRestore && <a className="cd-try-waves" href="/waves/index.html?from=sample" onClick={clearArrival}>Try Astrowaves without an account</a>}
        <div style={{ fontSize:14, color:"var(--text-2)", textAlign:"center", marginTop:10, lineHeight:1.5 }}>
          {!showRestore && "You’ll get an account key to sign in on other devices."}
          {/* The privacy policy has to be reachable from the page a stranger
              lands on, not only from Settings. Google's sensitive-scope review
              asks for exactly this, and Compass asks for a calendar scope; but
              it is also simply where a person deciding whether to hand over
              their birth time and their calendar would look for it. */}
          <div style={{ marginTop: 8 }}>
            <a href="/privacy" aria-label="Compass privacy policy" style={{ color: "var(--color-primary)", textDecoration: "underline" }}>Privacy</a>
          </div>
        </div>
      </div>
    </div>
  );

  // ── 2 · HOW SHOULD COMPASS MEET YOU ──────────────────────────────────────
  // Situations, not traits. People answer "structure or flexibility?"
  // aspirationally and "a free afternoon appears" honestly, and this answer is
  // the only one of the old intake questions that changes what the first Home
  // actually says — which is why it is the one that stayed.
  if (step === "meet") return (
    <main className="cd-first-run">
      <div style={cardStyle}>
        <h1 ref={question} tabIndex={-1}>How do you plan a free afternoon?</h1>
        <p>You can change your answer in Settings.</p>
        <div className="cd-rhythm">
          {RHYTHMS.map(o => (
            <button key={o.key} type="button" onClick={() => chooseRhythm(o.key)} aria-pressed={rhythm === o.key}>
              <strong>{o.label}</strong>
              <span>{o.blurb}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setStep("hold")} className="cd-signup-submit">
          Continue <span aria-hidden="true">→</span>
        </button>
        <button type="button" className="cd-try-waves" onClick={() => setStep("name")}>Back</button>
      </div>
    </main>
  );

  if (step === "hold") return (
    <main className="cd-first-run">
      <div style={cardStyle}>
        <h1 ref={question} tabIndex={-1}>What’s on your list?</h1>
        <p>Write up to three tasks, or leave the list empty. If you include a day like Friday, Compass uses it as the due date.</p>
        <form onSubmit={event => { event.preventDefault(); void finishFirstRun(); }}>
          <fieldset disabled={creating}>
            <legend className="sr-only">First tasks and habits</legend>
            {[0, 1, 2].map(i => (
              <input key={i} value={holding[i] ?? ""} aria-label={"Task " + (i + 1)}
                onChange={e => { const text = e.target.value; setHolding(h => { const n = [...h]; n[i] = text; return n; }); }}
                placeholder={["Write a draft Friday", "Call the dentist", "Pick up the prints"][i]} />
            ))}
            <label>
              <input type="checkbox" checked={starters} onChange={e => setStarters(e.target.checked)} />
              Add two daily habits, “Rise and shine” at sunrise and “Wind down” at sunset.
            </label>
          </fieldset>
          {retryAccount}
          <button type="submit" className="cd-signup-submit" disabled={creating}>
            {creating ? "Opening Compass…" : holding.some(l => l.trim()) || starters ? "Set up my day" : "Start with an empty day"}
          </button>
          <button type="button" className="cd-try-waves" disabled={creating} onClick={() => setStep("meet")}>Back</button>
        </form>
      </div>
    </main>
  );

  if (step === "birth") return (
    <div style={{ height:"100vh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", background: "var(--color-background)", padding:"0 16px", overflowY:"auto" }}>
      <div style={cardStyle}>
        <div style={{ marginBottom:18 }}>
          <div style={{ fontSize:18, fontWeight:700, color: "var(--color-primary)", marginBottom:6 }}>Your daily sky is ready ☾</div>
          <div style={{ fontSize:12, color:"var(--color-muted)", lineHeight:1.65 }}>
            Adding your chart lets Compass show when the wider timing is personally reinforced, and opens your longer cycles. Everything works without it, it is kept private to your account, and you can add it whenever.
          </div>
        </div>

        {/* The astro-detail and working-rhythm questions used to sit here, in
            the middle of the chart form. Rhythm moved to its own first-run
            step, where it is the only intake question that changes what the
            first Home says. Astro-detail left the first run entirely: it asks
            how much of a vocabulary you want before you have met any of it,
            and it lives in Settings, which is where someone goes once the
            answer means something. This screen is now about the chart and
            nothing else. */}

        <form onSubmit={handleBirthSubmit} style={{ display:"flex", flexDirection:"column", gap:14 }}>
          {/* Birth date */}
          <div>
            <div style={{ fontSize:10.5, color:"var(--text-3)", marginBottom:5, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>Date of birth</div>
            <input type="date" value={birthDate} onChange={e => { setBirthDate(e.target.value); suggestDst(e.target.value, birthLat); }}
              style={{ width:"100%", padding:"9px 12px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:13, background: "var(--color-card-2)", boxSizing:"border-box" }}
            />
          </div>

          {/* Birth time */}
          <div>
            <div style={{ fontSize:10.5, color:"var(--text-3)", marginBottom:5, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>
              Time of birth <span style={{ fontWeight:400, textTransform:"none", letterSpacing:0 }}>(needed for your rising sign & houses)</span>
            </div>
            <input type="time" value={birthTime} disabled={timeUnknown} onChange={e => setBirthTime(e.target.value)}
              style={{ width:"100%", padding:"9px 12px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:13, background: "var(--color-card-2)", boxSizing:"border-box", opacity: timeUnknown ? 0.45 : 1 }}
            />
            <label style={{ display:"flex", alignItems:"flex-start", gap:8, marginTop:7, cursor:"pointer" }}>
              <input type="checkbox" checked={timeUnknown}
                onChange={e => setTimeUnknown(e.target.checked)}
                style={{ marginTop:2, accentColor:"#1a2a3a" }} />
              <span style={{ fontSize:11, color:"var(--color-muted)", lineHeight:1.5 }}>
                I don't know my birth time <span style={{ color:"var(--text-3)" }}>— you'll get a chart from your planets and signs; your rising sign, houses, and long cycles need a birth time, so they stay empty until you add one.</span>
              </span>
            </label>
          </div>

          {/* Birth place */}
          <div style={{ position:"relative" }}>
            <div style={{ fontSize:10.5, color:"var(--text-3)", marginBottom:5, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>Place of birth</div>
            <input
              value={locationSearch} onChange={e => handleLocationInput(e.target.value)}
              placeholder="City, country…"
              style={{ width:"100%", padding:"9px 12px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:13, background: "var(--color-card-2)", boxSizing:"border-box" }}
            />
            {locationResults.length > 0 && (
              <div style={{ position:"absolute", top:"100%", left:0, right:0, background: "var(--color-card)", border:"1px solid var(--color-border)", borderRadius:8, boxShadow:"0 4px 16px rgba(0,0,0,0.1)", zIndex:"var(--z-field)", marginTop:2, maxHeight:180, overflowY:"auto" }}>
                {locationResults.map((r, i) => (
                  <button key={i} type="button" onClick={() => pickLocation(r)}
                    style={{ display:"block", width:"100%", padding:"9px 13px", textAlign:"left", border:"none", background:"none", cursor:"pointer", fontSize:12, color:"var(--text-1)", borderBottom:"1px solid var(--color-border)" }}>
                    {r.displayName ?? r.formatted ?? r.name}
                  </button>
                ))}
              </div>
            )}
            {birthLat != null && (
              <div style={{ fontSize:10, color:ELEMENT_COLORS.earth, marginTop:4 }}>✓ Location set · UTC{utcOffset >= 0 ? "+" : ""}{utcOffset}</div>
            )}
          </div>

          {/* UTC offset fine-tune */}
          {birthLat != null && (
            <div>
              <div style={{ fontSize:10.5, color:"var(--text-3)", marginBottom:5, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>UTC offset at birth (standard time)</div>
              <select value={utcOffset} onChange={e => setUtcOffset(Number(e.target.value))}
                style={{ width:"100%", padding:"9px 12px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:13, background: "var(--color-card-2)" }}>
                {Array.from({ length: 27 }, (_, i) => i - 12).map(o => (
                  <option key={o} value={o}>UTC{o >= 0 ? "+" : ""}{o}:00</option>
                ))}
              </select>
              {/* DST only matters when we know the time-of-day. Hidden for a
                  timeless chart (which is computed at noon). */}
              {!timeUnknown && (
                <label style={{ display:"flex", alignItems:"flex-start", gap:8, marginTop:8, cursor:"pointer" }}>
                  <input type="checkbox" checked={dstAtBirth}
                    onChange={e => { setDstAtBirth(e.target.checked); setDstTouched(true); }}
                    style={{ marginTop:2, accentColor:"#1a2a3a" }} />
                  <span style={{ fontSize:11, color:"var(--color-muted)", lineHeight:1.5 }}>
                    Daylight saving time was in effect <span style={{ color:"var(--text-3)" }}>(adds 1 hour — usually true for spring/summer births in the US & Europe)</span>
                  </span>
                </label>
              )}
              {!timeUnknown && (
                <div style={{ fontSize: 11, color:"var(--color-muted)", marginTop:4 }}>
                  Chart will use UTC{(utcOffset + (dstAtBirth ? 1 : 0)) >= 0 ? "+" : ""}{utcOffset + (dstAtBirth ? 1 : 0)}:00
                </div>
              )}
            </div>
          )}

          {birthSaveError && (
            <div style={{ fontSize:11, color:"#a03030", background:"#fdf0ec", border:"1px solid #e8c8c0", borderRadius:8, padding:"8px 12px", marginTop:4 }}>
              Couldn't save your chart — check your connection and try again.
            </div>
          )}
          <div style={{ display:"flex", gap:10, marginTop:4 }}>
            {/* Explore-first is a co-equal path (persona study: the birth-data
                wall costs the growth + skeptic audiences before they see value). */}
            <button type="button" onClick={handleSkip}
              style={{ flex:1, padding:"10px 0", borderRadius:10, border:"1px solid #1a2a3a", background: "var(--color-card)", color:"var(--color-foreground)", fontSize:12.5, cursor:"pointer", fontWeight:600 }}>
              Show me today <span aria-hidden="true">→</span>
            </button>
            <button type="submit" disabled={!birthDate || birthLat == null || saving}
              style={{ flex:1, padding:"10px 0", borderRadius:10, border:"none", cursor: (!birthDate || birthLat == null) ? "default" : "pointer", fontSize:12.5, fontWeight:600,
                background: (!birthDate || birthLat == null) ? "var(--color-border)" : ELEMENT_COLORS.earth,
                color: (!birthDate || birthLat == null) ? "var(--text-3)" : "#ffffff" }}>
              {saving ? "Saving…" : "Add my chart"}
            </button>
          </div>
          <div style={{ fontSize:10, color:"var(--color-muted)", marginTop:8, textAlign:"center" }}>
            You can add or edit your chart anytime in Settings.
          </div>
        </form>
      </div>
    </div>
  );

  if (step === "chronotype") return (
    <div style={{ height:"100vh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", background: "var(--color-background)", padding:"0 16px", overflowY:"auto" }}>
      <div style={cardStyle}>
        <div style={{ marginBottom:24 }}>
          <div style={{ fontSize:18, fontWeight:700, color: "var(--color-primary)", marginBottom:6 }}>Your rhythm</div>
          <div style={{ fontSize:12, color:"var(--color-muted)", lineHeight:1.65 }}>
            When you're usually free and how you naturally run helps Compass suggest timing that actually fits your life, not just the sky.
          </div>
        </div>

        <form onSubmit={handleChronotypeSubmit} style={{ display:"flex", flexDirection:"column", gap:14 }}>
          {/* ONE question. Each group carries its own hours, so picking one is
              a complete answer — the exact times and free windows below are
              fine-tuning, not more of the interview. This step used to ask
              five things (profile, wake/sleep, weekday free, weekend free, a
              description) before anyone had seen the app do anything. */}
          <div>
            <div style={{ fontSize:10.5, color:"var(--text-3)", marginBottom:7, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>When are you usually up?</div>
            <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
              {CHRONOTYPE_OPTIONS.map(o => {
                const on = chronoProfile === o.key;
                return (
                  <button key={o.key} type="button"
                    onClick={() => { setChronoProfile(o.key); setWakeTime(o.wake); setSleepTime(o.sleep); }}
                    style={{
                      padding:"10px 12px", borderRadius:9, textAlign:"left", cursor:"pointer",
                      display:"flex", alignItems:"baseline", gap:9,
                      border: on ? "1.5px solid #1a2a3a" : "1px solid var(--color-border)",
                      background: on ? "#1a2a3a10" : "var(--color-card-2)",
                    }}>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:12.5, fontWeight:600, color:"var(--color-foreground)" }}>{o.label}</div>
                      <div style={{ fontSize:10, color:"var(--text-3)", marginTop:1 }}>{o.desc}</div>
                    </div>
                    {/* Show the hours the choice means — no hidden assumptions. */}
                    <span style={{ fontSize:10, color: on ? "var(--color-primary)" : "var(--text-3)", flexShrink:0, fontVariantNumeric:"tabular-nums" }}>
                      {fmtHour12(o.wake)}–{fmtHour12(o.sleep)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button type="button" onClick={() => setChronoDetail(v => !v)} style={{
            alignSelf:"flex-start", background:"none", border:"none", cursor:"pointer", padding:0,
            fontSize:10.5, color:"var(--text-3)", display:"flex", alignItems:"center", gap:5,
          }}>
            <span aria-hidden="true" style={{ fontSize: 10.5, display:"inline-block", transform: chronoDetail ? "rotate(180deg)" : "none" }}>▾</span>
            Fine-tune the hours
          </button>

          {chronoDetail && (<>
          {/* Solar profile — wake/sleep cycle */}
          <div>
            <div style={{ fontSize:10.5, color:"var(--text-3)", marginBottom:5, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>Usually awake</div>
            <div style={{ display:"flex", gap:8, alignItems:"center" }}>
              <input type="time" value={wakeTime} onChange={e => setWakeTime(e.target.value)}
                style={{ flex:1, padding:"8px 10px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:12.5, background: "var(--color-card-2)" }} />
              <span style={{ color:"var(--text-3)", fontSize:11 }}>to</span>
              <input type="time" value={sleepTime} onChange={e => setSleepTime(e.target.value)}
                style={{ flex:1, padding:"8px 10px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:12.5, background: "var(--color-card-2)" }} />
            </div>
            <div style={{ fontSize: 11, color:"var(--text-3)", marginTop:4, lineHeight:1.4 }}>
              Shapes your tide chart — hours you're asleep are shaded, and timing suggestions skip them.
            </div>
          </div>

          {/* Free windows — weekday + weekend, lightweight v1 */}
          <div>
            <div style={{ fontSize:10.5, color:"var(--text-3)", marginBottom:5, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>Usually free — weekdays</div>
            <div style={{ display:"flex", gap:8, alignItems:"center" }}>
              <input type="time" value={weekdayStart} onChange={e => setWeekdayStart(e.target.value)}
                style={{ flex:1, padding:"8px 10px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:12.5, background: "var(--color-card-2)" }} />
              <span style={{ color:"var(--text-3)", fontSize:11 }}>to</span>
              <input type="time" value={weekdayEnd} onChange={e => setWeekdayEnd(e.target.value)}
                style={{ flex:1, padding:"8px 10px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:12.5, background: "var(--color-card-2)" }} />
            </div>
          </div>
          <div>
            <div style={{ fontSize:10.5, color:"var(--text-3)", marginBottom:5, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>Usually free — weekends</div>
            <div style={{ display:"flex", gap:8, alignItems:"center" }}>
              <input type="time" value={weekendStart} onChange={e => setWeekendStart(e.target.value)}
                style={{ flex:1, padding:"8px 10px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:12.5, background: "var(--color-card-2)" }} />
              <span style={{ color:"var(--text-3)", fontSize:11 }}>to</span>
              <input type="time" value={weekendEnd} onChange={e => setWeekendEnd(e.target.value)}
                style={{ flex:1, padding:"8px 10px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:12.5, background: "var(--color-card-2)" }} />
            </div>
          </div>

          {/* Optional free-text */}
          <div>
            <div style={{ fontSize:10.5, color:"var(--text-3)", marginBottom:5, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.5px" }}>
              In your own words <span style={{ fontWeight:400, textTransform:"none", letterSpacing:0 }}>(optional)</span>
            </div>
            <input value={chronoDescription} onChange={e => setChronoDescription(e.target.value)}
              placeholder="e.g. dead by 10pm, useless before coffee…"
              style={{ width:"100%", padding:"9px 12px", borderRadius:8, border:"1px solid var(--color-border)", fontSize:13, background: "var(--color-card-2)", boxSizing:"border-box" }}
            />
          </div>
          </>)}

          <div style={{ display:"flex", gap:10, marginTop:4 }}>
            <button type="button" onClick={handleChronotypeSkip}
              style={{ flex:1, padding:"10px 0", borderRadius:10, border:"1px solid var(--color-border)", background: "var(--color-card-2)", color:"var(--color-muted)", fontSize:12, cursor:"pointer", fontWeight:500 }}>
              Skip for now
            </button>
            <button type="submit"
              style={{ flex:2, padding:"10px 0", borderRadius:10, border:"none", cursor:"pointer", fontSize:13, fontWeight:600, background:"#1a2a3a", color:"#ffffff" }}>
              Enter Compass
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return null;
}

/** "06:00" → "6am", "00:30" → "12:30am". The rhythm groups show the hours they
 *  mean, and 24h strings are the wrong register for a first-run question. */
function fmtHour12(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 || 12;
  return m ? `${hour}:${String(m).padStart(2, "0")}${suffix}` : `${hour}${suffix}`;
}

// ── Shell ─────────────────────────────────────────────────────────────────────

function Shell() {
  const { profile, isReady, showModal } = useTester();
  const [workspace, setWorkspace] = useState(() => localStorage.getItem("compass_workspace_default") === "true");
  const { data: timing, isLoading: timingLoading } = useQuery<{ enabled: boolean }>({
    queryKey: ["timing-config", profile?.testerId],
    queryFn: async () => {
      const r = await fetch("/api/timing/config", { headers: { "x-tester-id": profile!.testerId } });
      if (!r.ok) return { enabled: false };
      return r.json();
    },
    enabled: !!profile?.testerId && isReady && !showModal,
  });
  const [workspaceEntry, setWorkspaceEntry] = useState<View>("day");
  const [workspaceStar, setWorkspaceStar] = useState<number | null>(null);
  const setDefault = (value: boolean) => { setWorkspace(value); };
  if (profile && isReady && !showModal && timingLoading) return <p role="status" style={{ padding: 32 }}>Opening Compass…</p>;
  if (timing?.enabled && profile && isReady && !showModal) {
    if (!workspace) return <FindTime onWorkspace={(view = "home", starId) => { setWorkspaceStar(starId ?? null); setWorkspaceEntry(view); setDefault(true); }} />;
    return <><div style={{ padding: "8px 16px", background: "var(--color-card)" }}><button onClick={() => setDefault(false)}>Find a time</button></div><WorkspaceShell initialView={workspaceEntry} initialStarId={workspaceStar} /></>;
  }
  return <WorkspaceShell />;
}

function WorkspaceShell({ initialView = "day", initialStarId = null }: { initialView?: View; initialStarId?: number | null }) {
  const { profile, isReady, showModal, createAndApply, lat, lon, locationKnown, sessionBlocked, openModal } = useTester();
  const testerId = profile?.testerId ?? null;
  const [waveEntry] = useState(() => readArrival(testerId ?? ""));
  // The email footer's "change what's sent" link is /?settings=email.
  const [view, setView] = useState<View>(() => new URLSearchParams(location.search).has("settings") ? "settings" : initialView);
  // The Log lives inside Calendar now (owner 2026-07-29): time's home, both
  // directions — the course ahead, the wake behind. This seed deep-links it.
  // Same idea one level down: which sub-tab of Stars to open on arrival.
  const [workSeedTab, setWorkSeedTab] = useState<WorkTab | null>(null);
  // The nav is just the loop — TOP_TABS carries all four core tabs, so the
  // old essential-density "⋯" reveal (which held Log and Planets) is gone.
  // The Log is optional (owner 2026-08-21): off hides the tab, and a view
  // left pointing at it goes home rather than at a tab that is not there.
  const showLog = usePreferences().prefs.display.showLog ?? false;
  const navTabs = showLog ? TOP_TABS : TOP_TABS.filter(t => t.id !== "log");
  useEffect(() => { if (!showLog && view === "log") setView("day"); }, [showLog, view]);
  // Usage analytics: which surface is being used (owner 2026-07-20).
  useEffect(() => { logEvent("view", { view }); }, [view]);
  const [capture, setCapture] = useState(false);

  const { tourArmed, dismissTour } = useDayTour(testerId, view === "day" && isReady && !showModal && !sessionBlocked);
  const [showGuide, setShowGuide] = useState(false);
  // What Home has pointed the session timer at. Cleared the moment the timer
  // takes it, so choosing the same thing twice still opens.
  const [sessionOn, setSessionOn] = useState<{ title: string } | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // "The first session is still happening" — true from the moment an account
  // lands until it completes or skips the walkthrough. Home uses it to hold
  // back the push opt-in: a first screen should be the day, not an ask
  // stacked over it. Reads fresh on every render, and the tour's own onDone
  // re-renders App, so it flips the moment the walkthrough resolves.
  const firstRun = tourArmed || tourPending(testerId);
  // Session timer + Advise trigger live in the global top bar so they are
  // always reachable. The advisor renders here too, above whatever view is
  // showing — it used to live inside Today and drag the reader there, which
  // is the whole reason opening Ask cost you your place.
  const [showAdvisor, setShowAdvisor] = useState(false);
  const [advisorSeed, setAdvisorSeed] = useState<string | null>(null);
  // Structured context that rides into Ask alongside the seed message — the
  // Auspice engine's real candidate windows + the user's own note. Ask treats
  // the windows as given facts (see /api/advise electionContext).
  const [askContext, setAskContext] = useState<AskElectionContext | null>(null);
  // ASK NO LONGER MOVES YOU. Both of these used to setView("today") before
  // opening the panel, because the panel lived inside that page — so tapping
  // "Timing" on Home's Ask card silently threw away the page you were on and
  // landed you somewhere else with a modal over it. The advisor is a modal;
  // it never had any business belonging to a route.
  const askCompass = (seed: string) => { setAskContext(null); setAdvisorSeed(seed); setShowAdvisor(true); };
  const askAboutElection = (ctx: AskElectionContext, seed: string) => {
    setAskContext(ctx); setAdvisorSeed(seed); setShowAdvisor(true);
  };
  // Teachable-moment deep link: "today feels saturnine" → Star Base opens on
  // that planet's page.
  const [visitPlanet, setVisitPlanet] = useState<string | null>(null);
  const goToPlanet = (planet: string) => { setVisitPlanet(planet); setView("planets"); };
  // "Set a Guiding Star in this element" from the Almanac reference (#25):
  // seed the element, jump to Aims, let GuidingStarsHub open its form pre-filled.
  const [starSeedElement, setStarSeedElement] = useState<string | null>(null);
  const startStarInElement = (element: string) => { setStarSeedElement(element); setView("work"); };
  // Morning glance deep-link: tap a star row in the ritual card → that star's
  // game plan in Aims, scrolled into view and briefly highlighted. It rode on
  // Today until 2026-08-19 and went unpassed when the card moved to Home — the
  // row still rendered and tapping it did nothing, which no type could catch.
  const [focusStarId, setFocusStarId] = useState<number | null>(initialStarId);
  const openStar = (goalId: number) => { setFocusStarId(goalId); setView("work"); };
  // Quick-capture "dump & schedule" (#15): hand the raw list to the Plan tab's
  // Planner, which parses and weaves it into good windows.
  const [plannerSeed, setPlannerSeed] = useState<string | null>(null);
  // Set only by the sky-events card, so Plan opens its almanac instead of the
  // collapsed drawer. Cleared on any other navigation — arriving at Plan the
  // ordinary way should look the ordinary way.
  const [openAlmanac, setOpenAlmanac] = useState(false);
  const dumpToPlanner = (text: string) => { setPlannerSeed(text); setCapture(false); setView("launch"); };

  const { data: now, isError: nowError, refetch: refetchNow } = useTidesNow(testerId, lat, lon);
  const { data: week } = useTidesWeek(14, lat, lon);

  // Check if existing user has natal chart — show birth step if not
  const [showBirthPrompt, setShowBirthPrompt] = useState(false);
  const { data: existingChart, isLoading: chartLoading } = useQuery({
    queryKey: ["natal-chart", testerId],
    queryFn: async () => {
      if (!testerId) return null;
      const r = await fetch("/api/natal-chart", { headers: { "x-tester-id": testerId } });
      if (r.status === 404) return null;
      return r.json();
    },
    enabled: !!testerId && isReady && !showModal,
    staleTime: Infinity,
  });

  useEffect(() => {
    // "Skip for now" is remembered — without the flag this re-armed on every
    // load for anyone without a chart, re-onboarding them each visit. Birth
    // data stays one tap away in Settings.
    if (!waveEntry && !chartLoading && existingChart === null && isReady && !showModal
        && !localStorage.getItem("obs_birth_skipped")) {
      setShowBirthPrompt(true);
    }
  }, [chartLoading, existingChart, isReady, showModal, waveEntry]);

  // Fires on Plan, once, for anyone whose waking hours are still assumed.
  const [showChronotypePrompt, setShowChronotypePrompt] = useState(false);
  useEffect(() => {
    if (view !== "launch" || showModal || showBirthPrompt) return;
    if (localStorage.getItem("obs_chronotype_asked")) return;
    if (profile?.chronotype && !profile.chronotype.assumed) return;
    setShowChronotypePrompt(true);
  }, [view, showModal, showBirthPrompt, profile?.chronotype]);

  const [restoringAccount, setRestoringAccount] = useState(false);
  const [sawIntro, setSawIntro] = useState(() => !!localStorage.getItem("obs_saw_intro"));
  // Hooks must run on every render — keep these above the onboarding early-returns,
  // or the hook count changes when a user crosses from onboarding into the app.
  const { theme, toggleTheme } = useTheme();
  const isMobile = useIsMobile();

  if (showModal || !isReady) {
    const incoming = readArrival(testerId ?? "");
    if (!sawIntro && !sessionBlocked && !incoming?.proposal && !incoming?.openWaves) {
      return <WelcomeDay begin={restore => {
        if (restore && savedAccounts().length) { window.location.assign("/?restore"); return; }
        if (restore) logEvent("onboard_skip_to_restore");
        setRestoringAccount(restore);
        setSawIntro(true);
      }} />;
    }
    return <OnboardingModal proposal={incoming?.proposal} openWaves={incoming?.openWaves} restoringAccount={restoringAccount || sessionBlocked}
      onSample={!profile && !incoming?.openWaves ? () => { setSawIntro(false); setRestoringAccount(false); } : undefined}
      onComplete={async (name, holding, starters) => {
      const p = await createAndApply(name);
      // The first read can beat these writes. Refresh the relevant list on
      // success, and leave a visible copy of any unconfirmed item on Today.
      function followFirstSave(list: "habits" | "tasks", text: string, request: Promise<Response>) {
        const key = ["unconfirmed-first-items", p.testerId];
        void request.then(response => {
          if (!response.ok) throw new Error("first-save");
        }).catch(() => {
          queryClient.setQueryData<string[]>(key, previous => [...(previous ?? []), text]);
        }).finally(() => { void queryClient.invalidateQueries({ queryKey: [list, p.testerId] }); });
      }
      // Only assign a deadline when someone actually mentioned one.
      const todayStr = localDateStr();
      for (const raw of holding ?? []) {
        let title = raw, dueDate: string | undefined;
        try {
          const parsed = parseWhen(raw, todayStr);
          if (parsed.title.trim()) title = parsed.title;
          if (parsed.dueDate) dueDate = parsed.dueDate;
        } catch { /* a date guess must never block the add */ }
        followFirstSave("tasks", raw, fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-tester-id": p.testerId },
          body: JSON.stringify(dueDate ? { title, dueDate } : { title }),
        }));
      }
      logEvent("onboard_complete", { held: (holding ?? []).length });
      // Only add examples that somebody explicitly chose.
      if (starters) followFirstSave("habits", "Daily habits · Rise and shine, Wind down", fetch("/api/habits/seed-starters", {
        method: "POST", headers: { "x-tester-id": p.testerId },
      }));
    }} />;
  }

  if (showBirthPrompt && !chartLoading) {
    return (
      <OnboardingModal
        existingTesterId={testerId}
        startAt="birth"
        onComplete={() => { localStorage.setItem("obs_birth_skipped", "1"); setShowBirthPrompt(false); }}
      />
    );
  }

  // ── THE CHRONOTYPE ASK, AT THE MOMENT IT MEANS SOMETHING ─────────────────
  // It used to be the last screen of a first run, asked of someone who had not
  // yet seen Compass place anything. Now it waits for Plan, which is where
  // scheduling first needs to know when you are actually awake — the one room
  // where the answer changes the output rather than filling a field.
  //
  // Asked once. The deferral is recorded, same rule as the chart: a question
  // removed from the first run that re-arms every load has not been moved, it
  // has been relocated to somewhere more annoying.
  if (showChronotypePrompt) {
    return (
      <OnboardingModal
        existingTesterId={testerId}
        startAt="chronotype"
        onComplete={() => {
          try { localStorage.setItem("obs_chronotype_asked", "1"); } catch { /* private mode */ }
          setShowChronotypePrompt(false);
        }}
      />
    );
  }

  // Bottom-bar glyphs for the phone layout.
  const TAB_GLYPHS: Record<string, string> = { day:"☼", home:"◈", calendar:"▦", work:"✦", launch:"▲", log:"❦" };

  return (
    <div style={{
      display:"flex",height:"calc(100dvh / var(--app-zoom, 1))",
      // Mobile preview on desktop: the forced-mobile layout renders in a
      // centered 390px phone frame so the one-page-at-a-time pacing is
      // reviewable from a desk.
      width: (getForceMobile() && window.matchMedia("(min-width: 769px)").matches) ? 390 : "100%",
      margin: (getForceMobile() && window.matchMedia("(min-width: 769px)").matches) ? "0 auto" : undefined,
      boxShadow: (getForceMobile() && window.matchMedia("(min-width: 769px)").matches) ? "0 0 0 1px var(--color-border), 0 12px 48px rgba(0,0,0,0.25)" : undefined,
      background:"var(--color-background)",overflow:"hidden",flexDirection:"column"}}>
      {nowError && <ApiErrorBanner retry={() => refetchNow()} />}
      {/* The one state that needs the person: the server refused this
          device's session and both silent repairs (claim, stored-key
          restore) failed. Everything else about sessions is invisible. */}
      {sessionBlocked && (
        <div style={{
          display: "flex", alignItems: "center", gap: 12, padding: "8px 16px",
          background: "var(--color-card)", borderBottom: "1px solid var(--color-border)",
          fontSize: 12, color: "var(--color-foreground)", flexShrink: 0,
        }}>
          <span style={{ flex: 1 }}>
            This device is signed out — restore it with your account key.
          </span>
          <button onClick={openModal} style={{
            fontSize: 11.5, fontWeight: 600, padding: "5px 12px", borderRadius: 7,
            border: "none", cursor: "pointer", background: "var(--color-primary)",
            color: "var(--color-card)",
          }}>Restore</button>
        </div>
      )}
      {capture && testerId && <QuickCapture testerId={testerId} onClose={() => setCapture(false)} onDumpToPlanner={dumpToPlanner} />}
      {/* Today has all four tour anchors, even when the day is empty. */}
      {tourArmed && <SpotlightTour testerId={testerId} onDone={dismissTour} />}
      {showGuide && <Guide onClose={() => setShowGuide(false)} />}
      {feedbackOpen && (
        <FeedbackDoor testerId={testerId} view={view} onClose={() => setFeedbackOpen(false)} />
      )}

      {/* ── Top bar ── */}
      <div className={isMobile ? "cd-mobile-header" : undefined} data-tour={isMobile ? undefined : "nav-tabs"} style={{
        display:"flex", alignItems:"center", flexWrap:"wrap", background:"var(--color-rail)",
        borderBottom:"1px solid var(--color-border)", flexShrink:0, padding: isMobile ? "0 10px" : "0 16px",
      }}>
        {!isMobile && navTabs.map((t, i) => {
          // Divider after the last zoom tab (Now/Ahead/Currents) to separate the
          // time-ladder from the depth (Sky) and content (Life) tabs.
          const prev = navTabs[i - 1];
          const showDivider = prev?.zoom && !t.zoom;
          return (
            <React.Fragment key={t.id}>
              {showDivider && <div style={{ width:1, height:16, background:"var(--color-border)", margin:"0 10px" }} />}
              <button data-tour={t.id === "launch" ? "nav-plan" : t.id === "home" ? "nav-home" : t.id === "work" ? "nav-work" : undefined} onClick={() => { setOpenAlmanac(false); setView(t.id); }} title={t.zoom ? "Time view — further ahead →" : undefined} style={{
                padding:"11px 16px", border:"none", background:"none", cursor:"pointer",
                fontSize:12, fontWeight: view===t.id ? 600 : 400,
                color: view===t.id ? "var(--color-primary)" : "var(--color-muted)",
                borderBottom: view===t.id ? "2px solid var(--color-primary)" : "2px solid transparent",
                marginBottom:-1,
              }}>{t.label}</button>
            </React.Fragment>
          );
        })}
        {isMobile && (
          <span style={{ fontSize:13, fontWeight:700, color:"var(--color-primary)", padding:"10px 6px", letterSpacing:"-0.3px" }}>
            {TOP_TABS.find(t => t.id === view)?.label ?? (view === "planets" ? "Planets" : "Settings")}
          </span>
        )}
        <div style={{flex:1}}/>
        {!isMobile && <span style={{fontSize:11,color:"var(--color-muted)",marginRight:12}}>{profile?.displayName}</span>}
        {now?.planetaryHour && (
          <div className="cd-session" style={{ marginRight: 8 }}><SessionTimer planetaryHour={now.planetaryHour} openOn={sessionOn} onOpened={() => setSessionOn(null)} /></div>
        )}
        <button
          onClick={() => { setAskContext(null); setAdvisorSeed(null); setShowAdvisor(true); }}
          style={{
            fontSize: 10, padding: "4px 12px", borderRadius: 8, border: "1px solid #c0bab0",
            background: "var(--color-card)", color: "var(--text-2)", cursor: "pointer", fontWeight: 500, marginRight: 6,
          }}
        ><span aria-hidden="true">✦</span> Ask</button>
        {/* + task keeps its border. It is an ACTION, and it and Ask are the two
            controls a person actually reaches for. */}
        <button onClick={() => setCapture(true)} aria-label="Add a task" style={{
          fontSize:10, padding:"4px 11px", borderRadius:8, border:"1px solid #c0bab0",
          background:"var(--color-card)", color:"var(--text-2)", cursor:"pointer",
          fontWeight:500, marginRight:10,
        }}>{isMobile ? "+" : "+ task"}</button>

        {isMobile ? (
          <AccountMenu className="cd-menu">
            <summary aria-label="More options">•••</summary>
            <div>
              <button onClick={() => setView("settings")}>Settings</button>
              <button onClick={toggleTheme}>{theme === "light" ? "Dark appearance" : "Light appearance"}</button>
              <button onClick={() => setShowGuide(true)}>How Compass works</button>
              <button onClick={() => setFeedbackOpen(true)}>Send feedback</button>
              {getForceMobile() && <button onClick={() => setForceMobile(false)}>Back to desktop layout</button>}
            </div>
          </AccountMenu>
        ) : <>
        {/* UTILITIES, visually quieted.
            Six controls with identical borders and backgrounds competed with
            the page — the mobile-layout preview carried the same weight as Ask.
            These three are things you touch rarely and never as the point of
            opening the app, so they lose their chrome and keep their function. */}
        {window.matchMedia("(min-width: 769px)").matches && (
          <button onClick={() => setForceMobile(!getForceMobile())}
            aria-label={getForceMobile() ? "Back to desktop layout" : "Preview the mobile layout"}
            title={getForceMobile() ? "Back to desktop layout" : "Preview the mobile layout"} style={{
            fontSize:11, padding:"4px 6px", borderRadius:6, border:"none",
            background: getForceMobile() ? "var(--color-border)" : "transparent",
            color:"var(--text-3)", cursor:"pointer", opacity: getForceMobile() ? 1 : 0.72,
          }}>📱</button>
        )}
        {/* The Guide, out of Settings (AUDIT-JOURNEY J3). It is the app's only
            structural explanation of itself — what a task is against a habit
            against a sprint against a star — and it was reachable only by
            scrolling past eight other cards in Settings. One control fixes it. */}
        <button onClick={() => setShowGuide(true)}
          aria-label="How Compass works" title="How Compass works" style={{
          fontSize:12, padding:"4px 7px", borderRadius:6, border:"none",
          background:"transparent", color:"var(--text-3)", cursor:"pointer", opacity:0.72,
        }}>?</button>
        {/* THE BETA'S COMPLAINT DOOR. It sits in the utilities because it has
            to be reachable from wherever the thing went wrong, and this is the
            only cluster on every surface. It costs one quiet glyph; the mailto
            in Settings it replaces cost a tester the whole app. */}
        <button onClick={() => setFeedbackOpen(true)}
          aria-label="Send feedback" title="Send feedback" style={{
          fontSize:12, padding:"4px 7px", borderRadius:6, border:"none",
          background:"transparent", color:"var(--text-3)", cursor:"pointer", opacity:0.72,
        }}><span aria-hidden="true">◇</span></button>
        <button onClick={toggleTheme}
          aria-label={theme === "light" ? "Switch to dark" : "Switch to light"}
          title={theme === "light" ? "Switch to dark" : "Switch to light"} style={{
          fontSize:12, padding:"4px 6px", borderRadius:6, border:"none",
          background:"transparent", color:"var(--text-3)", cursor:"pointer", opacity:0.72,
        }}>{theme === "light" ? "☾" : "☀"}</button>
        <button onClick={() => setView("settings")} aria-label="Open Settings" style={{
          display:"flex", alignItems:"center", gap:4,
          fontSize:11, padding:"5px 9px", borderRadius:6, border:"none",
          background: view==="settings" ? "var(--color-border)" : "transparent",
          color: view==="settings" ? "var(--color-foreground)" : "var(--text-3)", cursor:"pointer", marginBottom:-1,
          opacity: view==="settings" ? 1 : 0.72,
          borderBottom: view==="settings" ? "2px solid var(--color-primary)" : "2px solid transparent",
        }}><span aria-hidden="true">⚙</span> Settings</button>
        </>}
      </div>

      {/* Mobile instrument strip — the rail's sky ladder as a horizontal glyph
          row on phones (which don't get the rail). Sky-facing views only. */}
      {isMobile && view==="calendar" && <MobileInstruments now={now} />}

      {/* ASK, above whatever is on screen. It rendered inside Today, which is
          why every route into it had to navigate there first. The seeded
          subject travels with the question, so an ask that began at Home's
          answer is still about THAT pick — the rule the seed already encoded
          and the navigation quietly broke. With no seed there is no pinned
          subject, which is the honest shape for a free question. */}
      {showAdvisor && (
        <MomentAdvisor
          testerId={testerId}
          lat={lat}
          lon={lon}
          onClose={() => setShowAdvisor(false)}
          seedMessage={advisorSeed}
          electionContext={askContext}
          strongestFit={askContext?.subject ? {
            title: askContext.subject.title,
            why: askContext.subject.why ?? "",
            when: askContext.subject.when ?? "",
            kind: askContext.subject.kind ?? "loop",
          } : null}
          now={now}
          onAddTask={() => { setShowAdvisor(false); setCapture(true); }}
        />
      )}

      {/* ── Content row ── */}
      <div style={{display:"flex",flex:1,overflow:"hidden"}}>
        {/* Left sidebar: Rail (desktop only — the hero carries moon/hour on phones) */}
        {!isMobile && view !== "day" && (
          <div style={{display:"flex",flexDirection:"column",borderRight:"1px solid var(--color-border)",width:210,minWidth:210,flexShrink:0,background:"var(--color-rail)"}}>
            <Rail now={now} testerId={testerId} lat={lat} lon={lon} onNavigate={(v)=>setView(v as any)} />
          </div>
        )}

        {/* Main content */}
        {/* "habits"/"tasks" are not views — they are the Stars tab opened on
            the matching sub-tab. Home's summaries name where they go, so the
            door has to actually land there. */}
        {view === "day" && testerId && (
          <main className="cd-workspace">
            <div className="compass-home">
              <CompassHome
                key={testerId}
                testerId={testerId}
                onCalendar={() => setView("calendar")}
                onNow={() => setView("home")}
                onCapture={() => setCapture(true)}
                onWork={tab => { setWorkSeedTab(tab); setView("work"); }}
              />
            </div>
          </main>
        )}
        {view==="home"     && <Home     onStartSession={(title: string) => setSessionOn({ title })} testerId={testerId} lat={lat} lon={lon} firstRun={firstRun} onOpenStar={openStar} onNavigate={(v)=>{ if (v === "habits" || v === "tasks") { setWorkSeedTab(v); setView("work"); } else if (v === "almanac") { setOpenAlmanac(true); setView("launch"); } else { setOpenAlmanac(false); setView(v as View); } }} onAskAboutElection={askAboutElection} onQuickCapture={()=>setCapture(true)}/>}
        {view==="calendar" && <Calendar testerId={testerId} now={now} lat={lat} lon={lon} locationKnown={locationKnown} onNavigate={(v) => setView(v as View)}/>}
        {/* THE LOG IS ITS OWN DESTINATION (owner, 2026-08-20). It was a
            sub-tab of Calendar, which put the record of how things went
            behind a page about where things go — two different questions,
            and the second one hid the first. */}
        {view==="log"      && <Log testerId={testerId} onVisitPlanet={goToPlanet} lat={lat} lon={lon}/>}
        {view==="work"     && <WorkPage testerId={testerId} now={now} lat={lat} lon={lon} seedElement={starSeedElement} onSeedConsumed={()=>setStarSeedElement(null)} focusStarId={focusStarId} onFocusConsumed={()=>setFocusStarId(null)} onOpenSettings={()=>setView("settings")} onLeaveWork={(v)=>setView(v as View)} seedTab={workSeedTab} onSeedTabConsumed={()=>setWorkSeedTab(null)}/>}
        {view==="launch"   && <Launch   testerId={testerId} lat={lat} lon={lon} openAlmanac={openAlmanac} plannerSeed={plannerSeed} onPlannerSeedConsumed={()=>setPlannerSeed(null)} onAskAboutElection={askAboutElection} onNavigate={(v)=>setView(v as View)} planets={{ onReflect: askCompass, initialPlanet: visitPlanet, onStartStar: startStarInElement }}/>}
        {view==="planets"  && <Planets  testerId={testerId} lat={lat} lon={lon} onReflect={askCompass} initialPlanet={visitPlanet} onStartStar={startStarInElement}/>}
        {view==="settings" && <Settings testerId={testerId}/>}
      </div>

      {/* ── Bottom nav (phone) ── */}
      {isMobile && (
        <div data-tour="nav-tabs" style={{
          display:"flex", flexShrink:0, background:"var(--color-rail)",
          borderTop:"1px solid var(--color-border)",
          paddingBottom:"env(safe-area-inset-bottom)",
        }}>
          {navTabs.map(t => (
            <button key={t.id} data-tour={t.id === "launch" ? "nav-plan" : t.id === "home" ? "nav-home" : t.id === "work" ? "nav-work" : undefined} onClick={() => setView(t.id)} aria-current={view === t.id ? "page" : undefined} style={{
              flex:1, minWidth:0, padding:"8px 0 7px", border:"none", background:"none", cursor:"pointer",
              display:"flex", flexDirection:"column", alignItems:"center", gap:2,
              color: view===t.id ? "var(--color-primary)" : "var(--color-muted)",
            }}>
              <span aria-hidden="true" style={{ fontSize:16, lineHeight:1 }}>{TAB_GLYPHS[t.id] ?? "·"}</span>
              <span style={{ fontSize: "clamp(9px, 2.9vw, 10.5px)", fontWeight: view===t.id ? 700 : 400 }}>{t.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  // Register service worker + apply the saved text-size once on mount
  React.useEffect(() => {
    applyTextScale();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // A device can already be signed in to a different account. Nothing on
  // this screen should sync its profile or start reading its calendar.
  if (new URLSearchParams(window.location.search).has("restore")) {
    return <ThemeProvider><ErrorBoundary><RestoreAccount /></ErrorBoundary></ThemeProvider>;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TesterProvider>
          <PreferencesProvider>
            <EntitlementsProvider>
              <ErrorBoundary>
                <Shell/>
              </ErrorBoundary>
            </EntitlementsProvider>
          </PreferencesProvider>
        </TesterProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
