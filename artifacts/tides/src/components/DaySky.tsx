import { useId } from "react";
import { useTester } from "@/contexts/tester-context";
import { useAstroDetail, useTimeFormat } from "@/contexts/preferences-context";
import { useTidesNow } from "@/hooks/useTides";
import { usePerfections } from "@/components/ExactAspects";
import { DaylightLine } from "@/components/DaylightLine";
import { moonLine } from "@/lib/moonLine";

// Engraved horizon. The stars are decorative. The disk uses the same phase
// and illuminated fraction as the reading in the disclosure.
const stars = Array.from({ length: 86 }, (_, i) =>
  "M" + (i * 43 % 479) + " " + (i * i * 19 % 169) + "h.2").join("");
const water = Array.from({ length: 19 }, (_, i) =>
  "M0 180 C100 " + (173 - i * 1.1) + " 140 " + (105 + i * 6) +
  " 266 " + (143 + i * 2) + " S430 " + (83 + i * 7) + " 480 " + (105 + i * 4));

export function Moon({ lit, waxing }: { lit: number | null; waxing: boolean }) {
  const id = useId();
  const width = Math.abs(1 - 2 * (lit ?? 0)) * 41;
  const disk = "M0 -41 A41 41 0 0 1 0 41 A" + width + " 41 0 0 " +
    (lit && lit > .5 ? "1" : "0") + " 0 -41Z";
  return (
    <>
    <svg className="cd-engraving" viewBox="0 0 480 186" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <path d={stars} fill="none" stroke="#fff5d3" strokeLinecap="round" strokeWidth="1.6" opacity=".52" />
      <path d="M125 186A205 205 0 0 1 480 18M188 186A184 184 0 0 1 480 32" fill="none" stroke="#f1ca96" strokeWidth=".65" opacity=".36" />
      {lit !== null && (
        <g transform="translate(341 87)">
          <circle r="68" stroke="#f7d098" fill="none" strokeDasharray="1 5" opacity=".65" />
          <circle r="57" stroke="#f7d098" fill="none" strokeWidth=".7" opacity=".5" />
          <path d="M0 -76V-63M-75 0H-63M63 0H75" stroke="#f7d098" />
          <circle r="41" fill="#183946" stroke="#d9b888" strokeWidth=".8" />
          <g transform={waxing ? undefined : "scale(-1 1)"}>
            <clipPath id={id}><path d={disk} /></clipPath>
            <g clipPath={"url(#" + id + ")"}>
              <circle r="41" fill="#ffe0af" />
              <g fill="#b88656" opacity=".22">
                <path d="M-7-35Q4-43 16-30T26-15Q34-9 25-4T13-10Q8-13 6-4T-6-8Q-15-9-11-19T-7-35ZM-36-11Q-26-26-21-18T-14-10Q-9-1-16 8T-30 6Z" />
                <circle cx="13" cy="19" r="8" /><circle cx="-4" cy="12" r="5" />
                <circle cx="-16" cy="22" r="4" /><circle cx="24" cy="8" r="6" />
              </g>
              <path d={stars} transform="translate(-40 -40) scale(.175 .48)" stroke="#875830" strokeLinecap="round" strokeWidth="4" opacity=".42"/>
            </g>
          </g>
        </g>
      )}
    </svg>
    <svg className="cd-horizon" viewBox="0 0 480 186" preserveAspectRatio="none" aria-hidden="true">
      {water.map((d, i) => <path key={i} d={d} fill="none" stroke={i % 6 ? "#80c5c4" : "#efc487"} opacity={i % 6 ? .45 : .78} strokeWidth=".85" />)}
    </svg>
    </>
  );
}

export default function DaySky({ testerId, date, now }: {
  testerId: string; date: string; now: number;
}) {
  const { lat, lon, profile, locationKnown } = useTester();
  const sky = useTidesNow(testerId, lat, lon);
  const { level } = useAstroDetail();
  const { data: aspects } = usePerfections(date, level !== "minimal");
  const next = aspects?.find(p => p.lunar && Date.parse(p.at) > now);
  const fmt = useTimeFormat();
  const d = new Date(now);
  const value = sky.data?.moonIllumination;
  const lit = value == null ? null : value > 1 ? value / 100 : value;
  const reading = sky.data;
  return (
    <header className="cd-sky">
      <Moon lit={lit} waxing={reading?.moonCycle?.waxing ?? !/waning|last/i.test(reading?.moonPhase ?? "")} />
      <div className="cd-sky-copy">
        <div className="cd-position">
          <span aria-hidden="true" className="cd-star">✦</span>
          {locationKnown && profile?.locationLabel && <span>{profile.locationLabel} · </span>}
          <time dateTime={d.toISOString()}>{fmt(d)}</time>
        </div>
        <h1>{d.toLocaleDateString("en-US", { weekday: "long" })}, <em>{d.toLocaleDateString("en-US", { month: "long", day: "numeric" })}</em></h1>
        {sky.isLoading && <p role="status">Reading the sky…</p>}
        {sky.isError && (
          <p role="alert">The sky reading didn’t load. <button type="button" onClick={() => sky.refetch()}>Try again</button></p>
        )}
        {reading && !sky.isError && (
          <details>
            <summary>
              {reading.moonPhase}{lit !== null && " · " + Math.round(lit * 100) + "% lit"}
              {level !== "minimal" && reading.moonSign && <span className="cd-sign"> · Moon in {reading.moonSign.split(" ")[0]}</span>}
            </summary>
            <div className="cd-sky-more">
              {level !== "minimal" && <p>{moonLine({
                sign: reading.moonSign, phaseName: reading.moonPhase, illumination: reading.moonIllumination,
                voidUntil: reading.voc?.isVOC ? reading.voc.nextIngress ?? null : null,
                aspect: !aspects ? undefined : next ? { aspect: next.aspect, body2: next.body2, at: new Date(next.at) } : null,
                scope: "today", fmtTime: fmt,
              })}</p>}
              <DaylightLine dateStr={date} />
            </div>
          </details>
        )}
      </div>
    </header>
  );
}
