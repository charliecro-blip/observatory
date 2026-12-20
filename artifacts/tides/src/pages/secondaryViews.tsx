import { lazy, Suspense, type FunctionComponent } from "react";
import { reportError } from "@/lib/errorReport";

// Both shells open on Today. Defer the other pages without suspending
// the shell, a draft, or the rest of Today when a panel opens.
function onDemand<P extends object>(load: () => Promise<{ default: FunctionComponent<P> }>) {
  const View = lazy<FunctionComponent<P>>(async () => {
    try {
      return await load();
    } catch (error) {
      // An open tab can outlive the build that supplied its asset URLs.
      // Leave navigation available and let the person decide when to reload.
      reportError("promise", error);
      return { default: () => (
        <p role="alert" className="p-4 text-sm">
          Couldn’t load this view.{" "}
          <button type="button" className="underline" onClick={() => window.location.reload()}>Reload Compass</button>
        </p>
      ) };
    }
  });
  return function SecondaryView(props: P) {
    return (
      <Suspense fallback={<p role="status" className="p-4 text-sm">Loading…</p>}>
        <View {...props} />
      </Suspense>
    );
  };
}

export const Calendar = onDemand(() => import("./Calendar"));
export const Home = onDemand(() => import("./Home"));
export const Settings = onDemand(() => import("./Settings"));
export const Launch = onDemand(() => import("./Launch"));
export const Planets = onDemand(() => import("./Planets"));
export const Log = onDemand(() => import("./Log"));
export const Planner = onDemand(() => import("@/components/Planner"));
export const Rail = onDemand(() => import("@/components/Rail"));
export const MobileInstruments = onDemand(async () => ({ default: (await import("@/components/Rail")).MobileInstruments }));
export const GuidingStarsHub = onDemand(() => import("./GuidingStarsHub"));
export const Tasks = onDemand(() => import("./Tasks"));
export const Habits = onDemand(() => import("./Habits"));
export const BearingsCard = onDemand(() => import("@/components/BearingsCard"));
