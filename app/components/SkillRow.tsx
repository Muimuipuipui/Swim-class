"use client";

import SwimScene, { SCENE_CAPTION } from "./SwimScene";
import ClipPlayer from "./ClipPlayer";
import type { Skill } from "../../lib/skills";

type Props = {
  skill: Skill;
  status?: "done" | "next" | "later" | "new";
  open: boolean;
  onOpen: (open: boolean) => void;
};

const STATUS: Record<string, { label: string; pill: string }> = {
  done: { label: "Done", pill: "pill pill-green" },
  new: { label: "New", pill: "pill pill-green" },
  next: { label: "Working on", pill: "pill pill-sun" },
  later: { label: "Later", pill: "pill pill-slate" },
};

// One skill a parent can tap (or hover on a computer) to watch it: SwimSafer's own
// video clip for Stage 1 to Gold, or a little cartoon for our Foundation steps.
export default function SkillRow({ skill, status, open, onOpen }: Props) {
  const badge = status ? STATUS[status] : null;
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
        <span className="skill-row-label">{skill.label}</span>
        {badge && <span className={badge.pill}>{badge.label}</span>}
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
