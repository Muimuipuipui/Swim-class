"use client";

import SwimScene, { SCENE_CAPTION } from "./SwimScene";
import ClipPlayer from "./ClipPlayer";
import StageMeter from "./StageMeter";
import { changePhrase, changeWord, type Skill } from "../../lib/skills";

type Props = {
  skill: Skill;
  // How far along it is (0 = not started … 4 = done).
  stage: number;
  // Moved forward in the lesson being shown.
  fresh?: boolean;
  // What changed in the lesson being shown. Omit on the overall skill list.
  change?: { from: number; to: number };
  // Not started yet, but it's one of the next ones to learn.
  upNext?: boolean;
  open: boolean;
  onOpen: (open: boolean) => void;
};


// One skill a parent can tap (or hover on a computer) to watch it: SwimSafer's own
// video clip for Stage 1 to Gold, or a little cartoon for our Foundation steps.
export default function SkillRow({ skill, stage, fresh, change, upNext, open, onOpen }: Props) {
  return (
    <div
      className={`skill-row${open ? " open" : ""}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && onOpen(true)}
    >
      <button
        className="skill-row-btn"
        onClick={() => onOpen(!open)}
        aria-expanded={open}
      >
        <span className="skill-play" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
        <span className="skill-row-label">
          {skill.label}
          {change && change.from !== change.to && (
            <span className={`skill-change ${change.to > change.from ? "up" : "down"}`}>
              {changePhrase(change.from, change.to)} · {changeWord(change.from, change.to)}
            </span>
          )}
        </span>
        {change && change.from !== change.to ? (
          <span className={`stage-pill ${change.to > change.from ? "fresh" : "down"}`}>
            <StageMeter stage={change.to} label />
          </span>
        ) : stage === 0 ? (
          <span className={upNext ? "pill pill-sun" : "pill pill-slate"}>{upNext ? "Up next" : "Not started"}</span>
        ) : (
          <span className={`stage-pill${fresh ? " fresh" : ""}`}>
            <StageMeter stage={stage} label />
          </span>
        )}
      </button>
      {open && (
        <div className="skill-preview">
          {skill.clip ? (
            <>
              <ClipPlayer clip={skill.clip} label={skill.label} />
              <p className="skill-caption">
                From the official SwimSafer 2.0 assessment video.
              </p>
            </>
          ) : skill.scene ? (
            <>
              <SwimScene scene={skill.scene} label={skill.label} />
              <p className="skill-caption">{SCENE_CAPTION[skill.scene]}</p>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
