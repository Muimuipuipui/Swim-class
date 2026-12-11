import { DONE, STAGES, STAGE_MEANING, changeWord } from "../../lib/skills";

type Props = {
  stage: number;
  // When set and different from stage, show before/after bars so the jump
  // reads visually (no “3 in a row → Test standard” wording).
  from?: number;
  label?: boolean;
};

function Bars({
  stage,
  from,
  mode,
}: {
  stage: number;
  from?: number;
  mode: "plain" | "before" | "after";
}) {
  const showDelta = mode !== "plain" && typeof from === "number" && from !== stage;
  const movedUp = showDelta && stage > (from as number);
  const prior = showDelta ? (from as number) : stage;

  return (
    <span className={`stage-bars${mode === "before" ? " before" : ""}${mode === "after" ? " after" : ""}`} aria-hidden="true">
      {Array.from({ length: DONE }, (_, i) => {
        let kind = "";
        if (mode === "before") {
          if (i < prior) kind = "on";
        } else if (mode === "after" && showDelta && movedUp) {
          if (i < prior) kind = "on";
          else if (i < stage) kind = "gain";
        } else if (mode === "after" && showDelta && !movedUp) {
          if (i < stage) kind = "on";
          else if (i < prior) kind = "lost";
        } else if (i < stage) {
          kind = "on";
        }
        return <span key={i} className={kind || undefined} />;
      })}
    </span>
  );
}

// Four little bars that fill up as a skill goes With help → On own → 3 in a row → Test standard.
export default function StageMeter({ stage, from, label = false }: Props) {
  const showDelta = typeof from === "number" && from !== stage;
  const movedUp = showDelta && stage > (from as number);
  const prior = showDelta ? (from as number) : stage;
  const tip = showDelta
    ? `${changeWord(prior, stage)} this lesson`
    : STAGE_MEANING[stage];

  return (
    <span
      className={`stage-meter s${stage}${showDelta ? (movedUp ? " delta-up" : " delta-down") : ""}`}
      title={tip}
    >
      {showDelta ? (
        <span className="stage-delta" aria-hidden="true">
          <Bars stage={stage} from={from} mode="before" />
          <Bars stage={stage} from={from} mode="after" />
        </span>
      ) : (
        <Bars stage={stage} mode="plain" />
      )}
      {label ? <span className="stage-label">{STAGES[stage]}</span> : null}
      <span className="sr-only">
        {showDelta
          ? `${STAGES[stage]}. Was ${STAGES[prior]}. ${changeWord(prior, stage)} this lesson.`
          : STAGES[stage]}
      </span>
    </span>
  );
}
