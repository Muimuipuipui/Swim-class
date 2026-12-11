"use client";

import { useState } from "react";
import { levelName } from "../../lib/display";
import { DONE, STAGES, levelFor, nextLevel, nextStage, paceFor, PACE_LABEL } from "../../lib/skills";
import StageMeter from "./StageMeter";

type Props = {
  studentId: string;
  name: string;
  levelCode: string;
  // Each skill's step: 1 With help, 2 On own, 3 Three in a row, 4 Test standard. Missing = not started.
  stages: Map<string, number>;
  lessonsAtLevel: number;
  // False when the child was already part-way through this level before lessons
  // were tracked here. Then lesson counts are incomplete, so no Ahead/Behind.
  levelStartKnown: boolean;
  note: string;
  onStepSkill: (skillId: string) => void;
  onSaveNote: (note: string) => void;
  onMoveUp: (nextCode: string) => void;
};

const SHOW_NEXT = 3;

// The coach's per-swimmer panel: where they should be, one-tap skill ticks, one short note.
export default function CoachSkills({
  studentId,
  name,
  levelCode,
  stages,
  lessonsAtLevel,
  levelStartKnown,
  note,
  onStepSkill,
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

  const stageOf = (id: string) => stages.get(id) ?? 0;
  const done = level.skills.filter((s) => stageOf(s.id) === DONE).length;
  const total = level.skills.length;
  const allDone = done === total;
  const pace = paceFor(level, done, lessonsAtLevel);
  const next = nextLevel(level.code);
  // "Teach next": skills already under way first, then new ones.
  const todo = level.skills
    .filter((s) => stageOf(s.id) < DONE)
    .sort((a, b) => stageOf(b.id) - stageOf(a.id));
  const shown = showAll ? level.skills : todo.slice(0, SHOW_NEXT);

  return (
    <div className="coach-skills">
      <div className="pace-row">
        <div>
          <div className="pace-lesson">
            {levelStartKnown
              ? `Lesson ${lessonsAtLevel + 1} of about ${level.lessons}`
              : `${lessonsAtLevel} ${lessonsAtLevel === 1 ? "lesson" : "lessons"} logged here`}
          </div>
          <div className="pace-count">
            {done} of {total} skills
          </div>
        </div>
        {allDone ? (
          <span className="pill pill-sun">Ready to move up</span>
        ) : levelStartKnown ? (
          <span className={`pill ${pace === "behind" ? "pill-red" : "pill-green"}`}>{PACE_LABEL[pace]}</span>
        ) : (
          <span className="pill pill-slate" title="Started this level before lessons were tracked here">
            Pace from next level
          </span>
        )}
      </div>

      {allDone && next && (
        <button className="btn btn-primary btn-block" onClick={() => onMoveUp(next.code)}>
          Move {name} up to {levelName(next.code)}
        </button>
      )}

      {shown.length > 0 && (
        <>
          <div className="skills-heading">{showAll ? "All skills" : "Teach next"}</div>
          <p className="skills-hint">Tap to move one step: with help → on own → 3 in a row → test standard.</p>
          {shown.map((skill) => {
            const stage = stageOf(skill.id);
            return (
              <button
                key={skill.id}
                className={`skill-btn stage-${stage}`}
                onClick={() => onStepSkill(skill.id)}
                aria-label={`${skill.label}: ${STAGES[stage]}. Tap for ${STAGES[nextStage(stage)]}.`}
              >
                <span className="skill-btn-label">{skill.label}</span>
                <StageMeter stage={stage} label />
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
