import { DONE, STAGES } from "../../lib/skills";

// Four little bars that fill up as a skill goes Introduced → Practising → Nearly there → Done.
export default function StageMeter({ stage, label = false }: { stage: number; label?: boolean }) {
  return (
    <span className={`stage-meter s${stage}`} title={STAGES[stage]}>
      <span className="stage-bars" aria-hidden="true">
        {Array.from({ length: DONE }, (_, i) => (
          <span key={i} className={i < stage ? "on" : ""} />
        ))}
      </span>
      {label ? <span className="stage-label">{STAGES[stage]}</span> : <span className="sr-only">{STAGES[stage]}</span>}
    </span>
  );
}
