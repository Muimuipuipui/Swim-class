"use client";

import { useState } from "react";
import VoiceButton from "./VoiceButton";
import { BUSINESS_NAME } from "../../lib/brand";
import { levelName, fromDateKey, shortDate } from "../../lib/display";
import { DONE, STAGES, LEVELS, changeOnDate, changePhrase, changeWord, stageBefore, stageOn, type SkillEvent, groupByPart, levelFor, nextLevel, paceFor, PACE_LABEL, stageSummary } from "../../lib/skills";
import { toDateKey } from "../../lib/display";
import { LESSON_NOTE_MAX_LENGTH } from "../../lib/notes";
import StageMeter from "./StageMeter";
import Fold from "./Fold";

type Props = {
  studentId: string;
  name: string;
  // Enrolled level on the roster. Move-up still uses this; the coach can open another stage to log skills.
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
  // Stage the coach is logging right now. Defaults to the roster level; can open Stage 2+ without promoting.
  const [focusCode, setFocusCode] = useState(levelCode);
  const [focusFor, setFocusFor] = useState(studentId);
  if (savedNote !== note) {
    // A different day was picked: show that day's note.
    setSavedNote(note);
    setDraft(note);
  }
  if (focusFor !== studentId) {
    setFocusFor(studentId);
    setFocusCode(levelCode);
  } else if (!LEVELS.some((l) => l.code === focusCode)) {
    setFocusCode(levelCode);
  }

  const enrolled = levelFor(levelCode);
  const level = levelFor(focusCode) ?? enrolled;
  if (!level || !enrolled) return null;

  const workingElsewhere = level.code !== enrolled.code;
  const stageOf = (id: string) => stages.get(id) ?? 0;
  const done = level.skills.filter((s) => stageOf(s.id) === DONE).length;
  const total = level.skills.length;
  const enrolledDone = enrolled.skills.filter((s) => stageOf(s.id) === DONE).length;
  const enrolledAllDone = enrolledDone === enrolled.skills.length;
  const allDone = done === total;
  const pace = paceFor(workingElsewhere ? level : enrolled, done, lessonsAtLevel);
  const next = nextLevel(enrolled.code);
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
  // The lesson card: every skill not yet at Test standard before this lesson (plus any
  // that changed today), in SwimSafer sections. The section with the next skill starts open.
  const inLesson = (skillId: string) =>
    stageBefore(history, skillId, today) < DONE || dayChanges.some((c) => c.skillId === skillId);
  const lessonGroups = groupByPart(level.skills);
  const firstOpen = lessonGroups.findIndex((g) => g.skills.some((sk) => stageBefore(history, sk.id, today) < DONE));
  const groupSummary = (skills: typeof level.skills) => {
    const passed = skills.filter((sk) => stageBefore(history, sk.id, today) >= DONE).length;
    const going = skills.filter((sk) => {
      const st = stageOn(history, sk.id, today) ?? stageBefore(history, sk.id, today);
      return st > 0 && st < DONE;
    }).length;
    const up = skills.filter((sk) => dayChanges.some((c) => c.skillId === sk.id && c.to > c.from)).length;
    return [
      `${skills.length} ${skills.length === 1 ? "skill" : "skills"}`,
      passed && `${passed} passed`,
      going && `${going} under way`,
      up && `${up} up today`,
    ]
      .filter(Boolean)
      .join(" · ");
  };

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

  // Logging only touches the open lesson. One slim row per skill: name, bars, − and +.
  const lessonSkill = (skill: (typeof level.skills)[number]) => {
    const prior = stageBefore(history, skill.id, today);
    const logged = stageOn(history, skill.id, today);
    const now = logged ?? prior;
    const changed = logged !== null && logged !== prior;
    const direction = changed ? (logged! > prior ? "up" : "down") : "";
    return (
      <div key={skill.id} className={`lesson-row${direction ? ` ${direction}` : ""}`}>
        <span className="lesson-row-name">{skill.label}</span>
        {/* Grey = already had, green = grew, red = went back — same as parent view. */}
        <StageMeter stage={now} from={changed ? prior : undefined} />
        <button
          type="button"
          className="pm-btn minus"
          aria-label={`${skill.label}: went back`}
          disabled={now <= 0}
          onClick={() => onSetSkill(skill.id, now - 1)}
        >
          −
        </button>
        <button
          type="button"
          className="pm-btn plus"
          aria-label={`${skill.label}: moved up`}
          disabled={now >= DONE}
          onClick={() => onSetSkill(skill.id, now + 1)}
        >
          +
        </button>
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
      <label className="level-focus">
        <span className="level-focus-label">Working on</span>
        <select
          className="level-focus-select"
          aria-label={`Stage to log for ${name}`}
          value={level.code}
          onChange={(e) => setFocusCode(e.target.value)}
        >
          {LEVELS.map((l) => (
            <option key={l.code} value={l.code}>
              {levelName(l.code)}
              {l.code === enrolled.code ? " · enrolled" : ""}
            </option>
          ))}
        </select>
      </label>
      {workingElsewhere && (
        <p className="skills-hint">
          Roster stays {levelName(enrolled.code)}. Logging {levelName(level.code)} skills only changes this lesson.
        </p>
      )}

      {view !== "history" && (<>
      <div className="pace-row">
        <div>
          <div className="pace-lesson">
            {workingElsewhere
              ? `${levelName(level.code)} · ${done} of ${total} skills`
              : levelStartKnown
                ? `Lesson ${lessonsAtLevel + 1} of about ${enrolled.lessons}`
                : `${lessonsAtLevel} ${lessonsAtLevel === 1 ? "lesson" : "lessons"} logged here`}
          </div>
          <div className="pace-count">
            {workingElsewhere ? `Enrolled ${levelName(enrolled.code)}` : `${done} of ${total} skills`}
          </div>
        </div>
        {!workingElsewhere && allDone ? (
          <span className="pill pill-sun">Ready to move up</span>
        ) : !workingElsewhere && levelStartKnown ? (
          <span className={`pill ${pace === "behind" ? "pill-red" : "pill-green"}`}>{PACE_LABEL[pace]}</span>
        ) : !workingElsewhere ? (
          <span className="pill pill-slate" title="Started this level before lessons were tracked here">
            Pace from next level
          </span>
        ) : allDone ? (
          <span className="pill pill-sun">{levelName(level.code)} done</span>
        ) : (
          <span className="pill pill-slate">{done} of {total}</span>
        )}
      </div>

      {!workingElsewhere && enrolledAllDone && next && (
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
        <p className="skills-hint">
          Tap + when a skill moves up a step, − if it went back. Passed skills are hidden.
          {workingElsewhere ? ` Showing ${levelName(level.code)}.` : ""}
        </p>
        {lessonGroups.map((g, i) => {
          const rows = g.skills.filter((sk) => inLesson(sk.id));
          return (
            <Fold key={`${level.code}-${g.part}`} title={g.part} summary={groupSummary(g.skills)} defaultOpen={i === firstOpen}>
              {rows.length ? rows.map(lessonSkill) : <p className="muted" style={{ padding: "8px 12px" }}>All passed.</p>}
            </Fold>
          );
        })}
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
            <Fold key={`${level.code}-${g.part}`} title={g.part} summary={stageSummary(g.skills, stageOf)}>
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
