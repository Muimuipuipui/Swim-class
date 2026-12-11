"use client";

import SwimScene, { SCENE_CAPTION } from "./SwimScene";
import type { Clip, Skill } from "../../lib/skills";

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

function clipUrl(clip: Clip) {
  const q = new URLSearchParams({
    start: String(clip.start),
    end: String(clip.end),
    autoplay: "1",
    mute: "1",
    playsinline: "1",
    rel: "0",
  });
  return `https://www.youtube-nocookie.com/embed/${clip.id}?${q}`;
}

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
              <div className="skill-video">
                <iframe
                  src={clipUrl(skill.clip)}
                  title={`SwimSafer video: ${skill.label}`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
              <p className="skill-caption">
                Official SwimSafer 2.0 assessment video. Tap the speaker for sound.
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
