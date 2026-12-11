"use client";

import { useState } from "react";
import { levelName } from "../../lib/display";
import { levelFor, nextLevel, paceFor, PACE_LABEL } from "../../lib/skills";

type Props = {
  studentId: string;
  name: string;
  levelCode: string;
  ticked: Set<string>;
  lessonsAtLevel: number;
  note: string;
  onToggleSkill: (skillId: string) => void;
  onSaveNote: (note: string) => void;
  onMoveUp: (nextCode: string) => void;
};

const SHOW_NEXT = 3;

// The coach's per-swimmer panel: where they should be, one-tap skill ticks, one short note.
export default function CoachSkills({
  studentId,
  name,
  levelCode,
  ticked,
  lessonsAtLevel,
  note,
  onToggleSkill,
  onSaveNote,
  onMoveUp,
}: Props) {
  const [showAll, setShowAll] = useState(false);
  const [draft, setDraft] = useState(note);
  const [savedNote, setSavedNote] = useState(note);
  if (savedNote !== note) {
    // A different day was picked: show that day's note.
    setSavedNote(note);
    setDraft(note);
  }

  const level = levelFor(levelCode);
  if (!level) return null;

  const done = level.skills.filter((s) => ticked.has(s.id)).length;
  const total = level.skills.length;
  const allDone = done === total;
  const pace = paceFor(level, done, lessonsAtLevel);
  const next = nextLevel(level.code);
  const todo = level.skills.filter((s) => !ticked.has(s.id));
  const shown = showAll ? level.skills : todo.slice(0, SHOW_NEXT);

  return (
    <div className="coach-skills">
      <div className="pace-row">
        <div>
          <div className="pace-lesson">
            Lesson {lessonsAtLevel + 1} of about {level.lessons}
          </div>
          <div className="pace-count">
            {done} of {total} skills
          </div>
        </div>
        <span className={`pill ${allDone ? "pill-sun" : pace === "behind" ? "pill-red" : "pill-green"}`}>
          {allDone ? "Ready to move up" : PACE_LABEL[pace]}
        </span>
      </div>

      {allDone && next && (
        <button className="btn btn-primary btn-block" onClick={() => onMoveUp(next.code)}>
          Move {name} up to {levelName(next.code)}
        </button>
      )}

      {shown.length > 0 && (
        <>
          <div className="skills-heading">{showAll ? "All skills" : "Teach next"}</div>
          {shown.map((skill) => {
            const isOn = ticked.has(skill.id);
            return (
              <button
                key={skill.id}
                className={`skill-btn${isOn ? " on" : ""}`}
                onClick={() => onToggleSkill(skill.id)}
                aria-pressed={isOn}
              >
                <span className="skill-box" aria-hidden="true">
                  {isOn && (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round">
                      <path d="M5 12l5 5 9-10" />
                    </svg>
                  )}
                </span>
                {skill.label}
              </button>
            );
          })}
        </>
      )}
      <button className="text-button" onClick={() => setShowAll((v) => !v)}>
        {showAll ? "Show only what's next" : `See all ${total} skills`}
      </button>

      <label className="skills-heading" htmlFor={`note-${studentId}`}>
        Note for parents
      </label>
      <textarea
        id={`note-${studentId}`}
        className="note-box"
        placeholder={`How did ${name} do today?`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft !== note && onSaveNote(draft.trim())}
      />
      {draft.trim() !== note && (
        <button className="btn btn-primary btn-sm" onClick={() => onSaveNote(draft.trim())}>
          Save note
        </button>
      )}
    </div>
  );
}
