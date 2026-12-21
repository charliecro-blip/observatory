import { useEffect, useState } from "react";
import { FiArrowUpRight, FiRefreshCw } from "react-icons/fi";
import { useCalendarConnection } from "@/hooks/useCalendarConnection";
import type { CompassDayData } from "@/hooks/useCompassDay";
import { GoogleReadError, type CalendarMode } from "@/hooks/useTides";

const choices: { value: CalendarMode; label: string; detail: string }[] = [
  { value: "primary", label: "Primary calendar only", detail: "Compass plans around busy time on your primary calendar." },
  { value: "reference", label: "Show my other calendars", detail: "Events on other calendars checked in Google appear here and leave your time open." },
  { value: "busy", label: "Plan around my other calendars", detail: "Compass also avoids busy times on other calendars checked in Google." },
];

export default function DayCalendarConnection({ day }: { day: CompassDayData }) {
  const { testerId, connected, google, events } = day;
  const control = useCalendarConnection(testerId);
  const [arrival, setArrival] = useState(() => new URLSearchParams(location.search).get("calendarResult"));
  useEffect(() => {
    if (!arrival) return;
    const url = new URL(location.href);
    url.searchParams.delete("calendarResult");
    if (url.hash === "#day-calendar") url.hash = "";
    history.replaceState(history.state, "", url);
    document.getElementById("day-calendar")?.scrollIntoView({ block: "nearest" });
  }, [arrival]);

  const problem = events.data?.otherCalendarsUnavailable;
  const reason = events.error instanceof GoogleReadError ? events.error.reason : problem;
  const reconnect = google.data?.needsReconnect || (connected &&
    (reason === "grant_expired" || reason === "token_refresh_failed"));
  const loading = google.isFetching || (connected && events.isFetching);
  const count = events.data?.calendarCount;
  const mode = google.data?.mode ?? "primary";
  function connect() {
    setArrival(null);
    control.connect();
  }
  return (
    <div className="cd-google">
      {arrival === "cancelled" && <p role="status">You canceled the Google Calendar connection.</p>}
      {arrival === "expired" && <p role="alert">That link expired. Start again from this browser.</p>}
      {arrival === "failed" && <p role="alert">Google Calendar didn’t connect. Please try again.</p>}
      {control.message && <p role="alert">{control.message}</p>}
      {google.isError ? (
        <p role="alert">Compass couldn’t check the connection to Google Calendar. <button onClick={control.refresh}>Try again</button></p>
      ) : google.data?.configured === false ? (
        <p className="cd-note">Google Calendar isn’t available.</p>
      ) : reconnect || (google.data && !connected) ? (
        <div className="cd-google-line">
          <button type="button" disabled={control.pending} onClick={connect}>
            {control.pending ? "Opening Google…" : reconnect ? "Reconnect Google Calendar" : "Connect Google Calendar"}
            <FiArrowUpRight aria-hidden />
          </button>
          <small>{reconnect ? "Google needs your permission again." : "Compass can read your events but can’t change them."}</small>
        </div>
      ) : connected ? (
        <>
          <div className="cd-google-line">
            <details className="cd-google-details" open={arrival === "updated" || undefined}
              onToggle={e => { if (!e.currentTarget.open) setArrival(null); }}>
              <summary>Google Calendar{events.isSuccess && !problem && (mode === "primary"
                ? " · Primary" : count ? " · " + count + (count === 1 ? " calendar" : " calendars") : "")}</summary>
              <small>{google.data?.email ? google.data.email + " · " : ""}Read only</small>
              <fieldset disabled={control.pending}>
                <legend>Which calendars should Compass use?</legend>
                {choices.map(option => (
                  <label key={option.value}>
                    <input name="google-calendars" type="radio" value={option.value} checked={mode === option.value}
                      onChange={() => control.choose(option.value)} />
                    <span>{option.label}<small>{option.detail}</small></span>
                  </label>
                ))}
              </fieldset>
            </details>
            <button type="button" disabled={loading || control.pending} onClick={control.refresh} aria-label="Refresh Google Calendar">
              <FiRefreshCw aria-hidden />{loading ? "Refreshing…" : "Refresh"}
            </button>
          </div>
          {(events.isError || problem) && (
            <p role="alert">{reason === "calendar_limit" ? "Google has more than 24 other calendars checked. Select fewer calendars in Google or use your primary calendar."
              : reason === "calendar_access" ? "Google can’t share events from one of the checked calendars. Try your primary calendar."
              : reason === "event_limit" ? "Google returned too many events to check the full day."
              : reason === "disconnected" ? "Google Calendar was disconnected."
              : problem ? "Only your primary calendar loaded. Compass couldn’t check your other calendars."
              : "Compass couldn’t refresh your Google events."} <button onClick={control.refresh}>Try again</button></p>
          )}
        </>
      ) : null}
    </div>
  );
}
