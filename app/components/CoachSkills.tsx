"use client";

import { useState } from "react";
import VoiceButton from "./VoiceButton";
import { BUSINESS_NAME } from "../../lib/brand";
import { levelName, fromDateKey, shortDate } from "../../lib/display";
import { DONE, STAGES, changeOnDate, changePhrase, changeWord, stageBefore, stageOn, type SkillEvent, groupByPart, levelFor, nextLevel, paceFor, PACE_LABEL, stageSummary } from "../../lib/skills";
import { toDateKey } from "../../lib/display";
import { LESSON_NOTE_MAX_LENGTH } from "../../lib/notes";
import StageMeter from "./StageMeter";
import Fold from "./Fold";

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
  // Every saved step for this swimmer, the days they swam, and each day's note.
  history: SkillEvent[];
  lessonDates: string[];
  lessonNotes: Record<string, string>;
  // The lesson day being logged ("YYYY-MM-DD").
  today: string;
  parentEmail: string;
  onSetSkill: (skillId: string, stage: number) => void;
  onSaveNote: (note: string) => void;
  onMoveUp: (nextCode: string) => void;
  // Which part of the swimmer screen to show: the lesson being logged, every skill, or past lessons.
  view: "lesson" | "progress" | "history";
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
  history,
  lessonDates,
  lessonNotes,
  today,
  parentEmail,
  onSetSkill,
  onSaveNote,
  onMoveUp,
  view,
}: Props) {
  const [draft, setDraft] = useState(note);
  const [savedNote, setSavedNote] = useState(note);
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  // The lesson card starts with the next few skills; the coach can open every skill left to learn.
  const [showAllTodo, setShowAllTodo] = useState(false);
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
  const day = (key: string) => fromDateKey(key).toLocaleDateString("en-SG", { day: "numeric", month: "short" });
  const lessonTitle = today === toDateKey(new Date()) ? "Today's lesson" : `${day(today)} lesson`;

  // Lesson history: only days with an attendance mark (Here or Away). A note or a
  // skill row on an unmarked day is not a lesson.
  const skillName = new Map(level.skills.map((s) => [s.id, s.label]));
  // A saved "Not started" row is not progress. Only a real step change counts.
  const realChanges = (date: string) =>
    level.skills.flatMap((skill) => {
      const change = changeOnDate(history, skill.id, date);
      return change && change.from !== change.to ? [change] : [];
    });
  const markedDays = new Set(lessonDates);
  const lessonDays = [...markedDays].sort((a, b) => b.localeCompare(a));

  const dayChanges = level.skills.flatMap((skill) => {
    const change = changeOnDate(history, skill.id, today);
    return change && change.from !== change.to ? [change] : [];
  });
  const movedUp = dayChanges.filter((c) => c.to > c.from).length;
  const wentBack = dayChanges.filter((c) => c.to < c.from).length;
  const movedToday = dayChanges.map((c) => c.skillId);
  // Skills moved today plus what to teach next, kept in curriculum order so nothing jumps while tapping.
  // Skip anything already at Test standard before this lesson (unless it went back today).
  const nextUp = new Set(
    todo
      .filter((s) => !movedToday.includes(s.id) && stageBefore(history, s.id, today) < DONE)
      .slice(0, showAllTodo ? undefined : SHOW_NEXT)
      .map((s) => s.id),
  );
  const todayList = level.skills.filter((s) => {
    const prior = stageBefore(history, s.id, today);
    if (movedToday.includes(s.id)) {
      const change = dayChanges.find((c) => c.skillId === s.id);
      // Already mastered before today and only stayed at done — don't keep it in the lesson card.
      if (prior >= DONE && change && change.to >= DONE && change.from >= DONE) return false;
      return true;
    }
    return nextUp.has(s.id);
  });

  // The message parents get: what moved today, the note, and a link to see more.
  const summary = () => {
    const lines = [`Hi! ${name}'s swim lesson today (${shortDate(fromDateKey(today))}):`];
    for (const c of dayChanges) {
      lines.push(`• ${skillName.get(c.skillId)}: ${changePhrase(c.from, c.to)} (${changeWord(c.from, c.to).toLowerCase()})`);
    }
    if (lines.length === 1) lines.push("• Practised the skills we're working on.");
    const said = (draft.trim() || note).trim();
    if (said) lines.push("", `Coach's note: ${said}`);
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    lines.push("", `See ${name}'s progress: ${origin}/parent`, `– ${BUSINESS_NAME}`);
    return lines.join("\n");
  };
  const subject = `${name}'s swim lesson, ${shortDate(fromDateKey(today))}`;

  const statusLine = (skillId: string) => {
    const events = history
      .filter((e) => e.skillId === skillId)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (!events.length) return "";
    const latest = events[events.length - 1];
    const higher = [...events].reverse().find((e) => e.date < latest.date && e.stage > latest.stage);
    if (higher) return `Was ${STAGES[higher.stage].toLowerCase()} · now ${STAGES[latest.stage].toLowerCase()} since ${day(latest.date)}`;
    return `${STAGES[latest.stage]} since ${day(latest.date)}`;
  };

  // Logging only touches the open lesson. The full list is where they are now.
  const lessonSkill = (skill: (typeof level.skills)[number]) => {
    const prior = stageBefore(history, skill.id, today);
    const logged = stageOn(history, skill.id, today);
    const now = logged ?? prior;
    const changed = logged !== null && logged !== prior;
    const direction = changed ? (logged! > prior ? "up" : "down") : "";
    return (
      <div key={skill.id} className={`lesson-skill${direction ? ` ${direction}` : ""}`}>
        <div className="lesson-skill-top">
          <span className="lesson-skill-name">{skill.label}</span>
          {/* Grey = already had, green = grew, red = went back — same as parent view. */}
          <StageMeter stage={now} from={changed ? prior : undefined} label />
        </div>
        <div className="step-row">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={now <= 0}
            onClick={() => onSetSkill(skill.id, now - 1)}
          >
            Went back
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={now >= DONE}
            onClick={() => onSetSkill(skill.id, now + 1)}
          >
            Moved up
          </button>
        </div>
      </div>
    );
  };

  const skillStatus = (skill: (typeof level.skills)[number]) => {
    const stage = stageOf(skill.id);
    const line = statusLine(skill.id);
    return (
      <div key={skill.id} className={`skill-btn skill-status stage-${stage}`}>
        <span className="skill-btn-label">
          {skill.label}
          {line && <span className="skill-dates">{line}</span>}
        </span>
        <StageMeter stage={stage} label />
      </div>
    );
  };

  return (
    <div className="coach-skills">
      {view !== "history" && (<>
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

      </>)}

      {view === "lesson" && (
      <div className="today-log">
        <div className="today-log-head">
          <span className="today-log-title">{lessonTitle}</span>
          <span className={`pill ${dayChanges.length ? "pill-sun" : "pill-slate"}`}>
            {dayChanges.length
              ? [movedUp ? `${movedUp} up` : "", wentBack ? `${wentBack} back` : ""].filter(Boolean).join(" · ")
              : "Nothing logged yet"}
          </span>
        </div>
        <p className="skills-hint">These are the next skills to teach. Each time you tap Moved up, the next skill joins the list. Green bar = grew this lesson. Grey = already had. Red = went back. Earlier lessons stay as they were.</p>
        {todayList.map(lessonSkill)}
        {(() => {
          const left = todo.filter((s) => stageBefore(history, s.id, today) < DONE && !todayList.includes(s)).length;
          if (showAllTodo)
            return (
              <button type="button" className="btn btn-outline btn-sm btn-block" onClick={() => setShowAllTodo(false)}>
                Show only the next {SHOW_NEXT}
              </button>
            );
          return left > 0 ? (
            <button type="button" className="btn btn-outline btn-sm btn-block" onClick={() => setShowAllTodo(true)}>
              Show {left} more {left === 1 ? "skill" : "skills"} to teach
            </button>
          ) : null;
        })()}
        <div className="note-row">
          <textarea
            id={`note-${studentId}`}
            aria-label="Note for parents"
            className="note-box"
            maxLength={LESSON_NOTE_MAX_LENGTH}
            placeholder={`Note for parents: how did ${name} do today?`}
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, LESSON_NOTE_MAX_LENGTH))}
            onBlur={() => draft.trim() !== note && onSaveNote(draft.trim())}
          />
          <VoiceButton
            onText={(text) => {
              const joined = draft.trim() ? `${draft.trim()} ${text}` : text;
              const next = joined.slice(0, LESSON_NOTE_MAX_LENGTH);
              setDraft(next);
              onSaveNote(next.trim());
            }}
          />
        </div>
        {draft.trim() !== note ? (
          <button className="btn btn-primary btn-sm" onClick={() => onSaveNote(draft.trim())}>
            Save note
          </button>
        ) : (
          note && <span className="note-saved">✓ Note saved</span>
        )}
        <div className="send-row">
          <span className="send-label">Send to parent</span>
          <a
            className="btn btn-sm send-btn whatsapp"
            href={`https://wa.me/?text=${encodeURIComponent(summary())}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
          <a
            className="btn btn-sm send-btn"
            href={`mailto:${parentEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(summary())}`}
          >
            Email
          </a>
        </div>
      </div>
      )}

      {view === "progress" && (
        <>
          <p className="skills-hint">Where {name} is now, by SwimSafer section. Log a change on the This lesson tab. That does not edit an earlier lesson.</p>
          {groupByPart(level.skills).map((g) => (
            <Fold key={g.part} title={g.part} summary={stageSummary(g.skills, stageOf)}>
              {g.skills.map(skillStatus)}
            </Fold>
          ))}
        </>
      )}

      {view === "history" && (
      <>
        <p className="skills-hint">
          {lessonDays.length
            ? `${lessonDays.length} ${lessonDays.length === 1 ? "lesson" : "lessons"} · last ${shortDate(fromDateKey(lessonDays[0]))}. Tap a day to see what moved.`
            : "No lessons logged yet."}
        </p>
        {lessonDays.map((date) => {
          const changes = realChanges(date);
          const up = changes.filter((c) => c.to > c.from).length;
          const down = changes.filter((c) => c.to < c.from).length;
          const isOpen = openLesson === date;
          return (
            <div key={date} className="hist-lesson">
              <button
                className="hist-head"
                onClick={() => setOpenLesson(isOpen ? null : date)}
                aria-expanded={isOpen}
              >
                <span>{shortDate(fromDateKey(date))}</span>
                {(up > 0 || down > 0) && (
                  <span className="pill pill-sun">
                    {[up ? `${up} up` : "", down ? `${down} back` : ""].filter(Boolean).join(" · ")}
                  </span>
                )}
                <span className="chev" aria-hidden="true">{isOpen ? "⌄" : "›"}</span>
              </button>
              {isOpen && (
                <div className="hist-body">
                  {changes.length === 0 && <p className="muted">No skills moved this day.</p>}
                  {changes.map((c) => (
                    <div key={c.skillId} className="hist-line">
                      <span>{skillName.get(c.skillId)}</span>
                      <StageMeter stage={c.to} from={c.from} label />
                    </div>
                  ))}
                  {lessonNotes[date] && <p className="hist-note">“{lessonNotes[date]}”</p>}
                </div>
              )}
            </div>
          );
        })}
      </>
      )}

    </div>
  );
}
