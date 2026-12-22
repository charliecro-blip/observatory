import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson, HttpError } from "@/lib/fetchJson";
import { type CalendarMode, type GCalStatus } from "./useTides";

const path = "/api/integrations/google-cal";

export function useCalendarConnection(testerId: string | null) {
  const qc = useQueryClient();
  const headers: Record<string, string> = testerId ? { "x-tester-id": testerId } : {};
  const statusKey = ["gcal-status", testerId];
  const eventsKey = ["gcal-events", testerId];

  const connection = useMutation({
    mutationKey: ["gcal-connection", testerId],
    mutationFn: async (action: "connect" | "disconnect" | CalendarMode) => {
      if (!testerId) throw new Error("session_required");
      if (action === "connect") {
        const result = await fetchJson<{ url: string }>(path + "/auth", { method: "POST", headers });
        if (new URL(result.url).origin !== "https://accounts.google.com") throw new Error("invalid_url");
        window.location.assign(result.url);
        return;
      }
      if (action === "disconnect") {
        await fetchJson(path + "/disconnect", { method: "DELETE", headers });
      } else {
        await fetchJson(path + "/preferences", {
          method: "PATCH", headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ mode: action }),
        });
      }
      await qc.cancelQueries({ queryKey: statusKey });
      await qc.cancelQueries({ queryKey: eventsKey });
      qc.setQueryData<GCalStatus>(statusKey, old => action === "disconnect"
        ? { connected: false } : old && { ...old, mode: action });
      // Keep an old set of calendars out of every view after a change.
      qc.removeQueries({ queryKey: eventsKey, type: "inactive" });
      await Promise.all([
        qc.invalidateQueries({ queryKey: statusKey }),
        qc.invalidateQueries({ queryKey: eventsKey }),
        qc.resetQueries({ queryKey: ["gcal-today", testerId] }),
      ]);
    },
  });

  const error = connection.error;
  const message = !error ? "" : connection.variables === "connect"
    ? (error instanceof HttpError && error.status === 409
      ? "Open compass.day to connect Google Calendar."
      : "Compass couldn’t open Google Calendar. Try connecting again.")
    : connection.variables === "disconnect" ? "Compass couldn’t disconnect Google Calendar. Try again."
    : "Compass couldn’t save your calendar choice. Try again.";
  return {
    connect: () => connection.mutate("connect"),
    disconnect: () => connection.mutate("disconnect"),
    choose: (mode: CalendarMode) => connection.mutate(mode),
    pending: connection.isPending, message,
    refresh: () => Promise.all([
      qc.invalidateQueries({ queryKey: statusKey }),
      qc.invalidateQueries({ queryKey: eventsKey }),
      qc.invalidateQueries({ queryKey: ["gcal-today", testerId] }),
    ]),
  };
}
