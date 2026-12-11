import { DONE, STAGES, STAGE_MEANING, changeWord } from "../../lib/skills";

type Props = {
  stage: number;
  // When set and different from stage, new/lost steps use a plain solid colour
  // (no stripes, no before/after stack).
  from?: number;
  label?: boolean;
};

// Four little bars that fill up as a skill goes With help → On own → 3 in a row → Test standard.
export default function StageMeter({ stage, from, label = false }: Props) {
  const showDelta = typeof from === "number" && from !== stage;
  const movedUp = showDelta && stage > (from as number);
  const prior = showDelta ? (from as number) : stage;
  const tip = showDelta ? `${changeWord(prior, stage)} this lesson` : STAGE_MEANING[stage];

  return (
    <span
      className={`stage-meter s${stage}${showDelta ? (movedUp ? " delta-up" : " delta-down") : ""}`}
      title={tip}
    >
      <span className="stage-bars" aria-hidden="true">
        {Array.from({ length: DONE }, (_, i) => {
          let kind = "";
          if (showDelta && movedUp) {
            if (i < prior) kind = "on";
            else if (i < stage) kind = "gain";
          } else if (showDelta && !movedUp) {
            if (i < stage) kind = "on";
            else if (i < prior) kind = "lost";
          } else if (i < stage) {
            kind = "on";
          }
          return <span key={i} className={kind || undefined} />;
        })}
      </span>
      {label ? <span className="stage-label">{STAGES[stage]}</span> : null}
      <span className="sr-only">
        {showDelta
          ? `${STAGES[stage]}. Was ${STAGES[prior]}. ${changeWord(prior, stage)} this lesson.`
          : STAGES[stage]}
      </span>
    </span>
  );
}
