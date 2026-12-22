import { useState } from "react";
import { FiArrowRight, FiCheck, FiPlus } from "react-icons/fi";
import { CompassMark } from "./CompassMark";
import { Moon } from "./DaySky";

// A disposable example, independent of the signed-in calendar and its
// mutations. The writing time is from the Austin plan for Dec 28, 2026.
export default function WelcomeDay({ begin }: { begin: (restore: boolean) => void }) {
  const [scheduled, setScheduled] = useState(false);
  const [walked, setWalked] = useState(false);

  return (
    <main className="cd-welcome">
      <div className="compass-day">
        <header className="cd-sky">
          <Moon lit={0.736} waxing={false} />
          <h1><CompassMark size={36} />Compass</h1>
        </header>
        <div className="cd-welcome-body">
          <p>See your tasks and habits alongside today’s events.</p>
          <section aria-labelledby="sample-day">
            <div className="cd-heading">
              <h2 id="sample-day">A sample day</h2>
              <small>Austin · Dec 28</small>
            </div>
            <ol>
              {scheduled && <li>
                <time>7:21am</time>
                <span>Finish the exhibition text<small>Task · 90 min</small></span>
              </li>}
              <li><time>10am</time><span>Print studio visit<small>Calendar</small></span></li>
              <li>
                <time>4pm</time>
                <span>Walk to the river<small>Habit</small></span>
                <button type="button" aria-label="Walk to the river" aria-pressed={walked}
                  className="cd-check" onClick={() => setWalked(value => !value)}>
                  <span>{walked && <FiCheck aria-hidden />}</span>
                </button>
              </li>
              {!scheduled && <li>
                <span className="cd-sample-kind">Task</span><span>Finish the exhibition text<small>90 min</small></span>
              </li>}
            </ol>
            <div className="cd-sample-pick">
              <p aria-live="polite">{scheduled ? "The writing task now fits before the studio visit."
                : <><span aria-hidden="true">✦ </span>Astrowaves suggests <time>7:21am</time> for writing.</>}</p>
              <button type="button" onClick={() => setScheduled(value => !value)}
                aria-label={scheduled ? "Undo writing time on sample day" : "Try this time for writing at 7:21am"}>
                {scheduled ? <FiCheck aria-hidden /> : <FiPlus aria-hidden />}
                {scheduled ? "Undo" : "Try this time"}
              </button>
            </div>
          </section>
          <nav aria-label="Get started">
            <button type="button" className="cd-solid" onClick={() => begin(false)}>Set up my day <FiArrowRight aria-hidden /></button>
            <button type="button" onClick={() => begin(true)}>Restore my account</button>
            <a href="/waves/index.html?from=sample">Try Astrowaves without an account</a>
          </nav>
        </div>
      </div>
      <a className="cd-welcome-privacy" href="/privacy">Privacy</a>
    </main>
  );
}
