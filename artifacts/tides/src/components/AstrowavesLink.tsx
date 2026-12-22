import { FiChevronRight } from "react-icons/fi";
import type { WaveVisit } from "@/hooks/useWaveVisit";
import type { ResumeEditor, WaveDestination } from "@/lib/waveVisit";

export default function AstrowavesLink({ visit, to, editor, children, label }: {
  visit: WaveVisit; to: WaveDestination; editor?: ResumeEditor; children: string; label?: string;
}) {
  return (
    <button type="button" data-waves-view={to.view} aria-label={label} disabled={visit.busy} onClick={() => void visit.open(to, editor)}>
      {children} <FiChevronRight aria-hidden />
    </button>
  );
}

export function VisitStatus({ visit }: { visit: WaveVisit }) {
  if (visit.failed) return (
    <p role="alert">This browser couldn’t keep your place. <a href="/waves/index.html" target="_blank" rel="noopener noreferrer">Open Astrowaves in a new tab</a></p>
  );
  if (visit.busy) return (
    <p role="status">Checking the week’s calendar… <button type="button" onClick={visit.cancel}>Cancel</button></p>
  );
  return null;
}
