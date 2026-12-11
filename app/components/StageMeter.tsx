import { DONE, STAGES, STAGE_MEANING } from "../../lib/skills";

// Four little bars that fill up as a skill goes With help → On own → 3 in a row → Test standard.
export default function StageMeter({ stage, label = false }: { stage: number; label?: boolean }) {
  return (
    <span className={`stage-meter s${stage}`} title={STAGE_MEANING[stage]}>
      <span className="stage-bars" aria-hidden="true">
        {Array.from({ length: DONE }, (_, i) => (
          <span key={i} className={i < stage ? "on" : ""} />
        ))}
      </span>
      {label ? <span className="stage-label">{STAGES[stage]}</span> : <span className="sr-only">{STAGES[stage]}</span>}
    </span>
  );
}
