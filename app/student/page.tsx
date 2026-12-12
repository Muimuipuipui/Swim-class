"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import CoachNav from "../components/CoachNav";
import CoachSkills from "../components/CoachSkills";
import { levelName, toDateKey } from "../../lib/display";
import { dateFromKey, sameDay, startOfDay, useCoachData } from "../components/useCoachData";

type View = "lesson" | "progress" | "history";


// One swimmer on their own screen: this lesson (skill taps, note, send to parent),
// every skill grouped by SwimSafer section, and past lessons.
export default function StudentPageWrapper() {
  return (
    <Suspense>
      <StudentPage />
    </Suspense>
  );
}

function StudentPage() {
  const params = useSearchParams();
  const coach = useCoachData(dateFromKey(params.get("date")));
  const studentId = params.get("id") ?? "";
  const cameFrom = params.get("from") ?? "";
  const [view, setView] = useState<View>("lesson");

  if (!coach.authChecked || coach.rosterStatus === "loading") {
    return (
      <div className="stage">
        <div className="phone">
          <div className="phone-body">
            <p className="muted">Loading…</p>
          </div>
        </div>
      </div>
    );
  }

  const { selectedDate, startMode } = coach;
  const dateKey = toDateKey(selectedDate);
  const isToday = sameDay(selectedDate, startOfDay(new Date()));
  const backHref = cameFrom === "students" ? "/students" : isToday ? "/" : `/?date=${dateKey}`;
  const backLabel = cameFrom === "students" ? "‹ Students" : isToday ? "‹ Today" : "‹ Classes";
  const student = coach.roster.find((s) => s.id === studentId);

  if (!student) {
    return (
      <div className="stage">
        <div className="phone">
          <div className="top-band">
            <Link className="back" href={backHref}>{backLabel}</Link>
            <h2>Swimmer not found</h2>
          </div>
          <div className="phone-body">
            <div className="card">
              <p className="muted">
                {coach.rosterStatus === "error"
                  ? "Couldn't load swimmers. Check your connection and try again."
                  : "This swimmer isn't on the roster any more."}
              </p>
            </div>
          </div>
          <CoachNav />
        </div>
      </div>
    );
  }

  const status = coach.attendance[student.id]?.status;
  const dayLabel = isToday
    ? "today"
    : selectedDate.toLocaleDateString("en-SG", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="stage">
      <div className="phone">
        <div className="top-band">
          <Link className="back" href={backHref}>{backLabel}</Link>
          <h2>{student.name}</h2>
          <div className="sub">
            {levelName(coach.levelOf(student))} · {student.time} at {student.location}
          </div>
        </div>
        <div className="phone-body">
          {coach.saveError && (
            <div className="acct-notice error" role="alert" onClick={() => coach.setSaveError(null)}>
              {coach.saveError}
            </div>
          )}

          <div className="today-kid" style={{ borderTop: "none", paddingTop: 0 }}>
            <div className="today-kid-name" style={{ minHeight: 0 }}>
              <span style={{ fontSize: 14, color: "var(--ink)", fontWeight: 800 }}>Lesson {dayLabel}</span>
            </div>
            <div className="hb">
              <button
                className={`status-btn${status === "present" ? " on-present" : ""}`}
                aria-pressed={status === "present"}
                onClick={() => coach.markPresent(student.id)}
              >
                Here
              </button>
              <button
                className={`status-btn${status === "not_present" ? " on-not_present" : ""}`}
                aria-pressed={status === "not_present"}
                onClick={() => coach.markNotPresent(student.id)}
              >
                Away
              </button>
            </div>
          </div>

          <div className="seg" role="tablist" aria-label="Swimmer sections">
            {([
              ["lesson", startMode ? "Starting point" : "This lesson"],
              ["progress", "Progress"],
              ["history", "History"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={view === key}
                className={view === key ? "on" : ""}
                onClick={() => setView(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {view === "lesson" && startMode && (
            <div className="acct-notice" role="status">
              Starting point: tap the skills {student.name} could already do before their first lesson here.
              They are saved the day before that lesson, so they show as where {student.name} started, not as
              progress in any lesson.
              <button className="btn btn-sm btn-primary btn-block" style={{ marginTop: 10 }} onClick={() => coach.setStartMode(false)}>
                Done setting starting point
              </button>
            </div>
          )}

          {view === "lesson" && !startMode && status === "not_present" ? (
            <div className="card">
              <p className="muted">
                {student.name} is marked away {isToday ? "today" : "on this day"}. Tap Here above if they came.
              </p>
            </div>
          ) : (
            <CoachSkills
              key={`${view}-${startMode}`}
              view={view}
              studentId={student.id}
              name={student.name}
              levelCode={coach.levelOf(student)}
              stages={coach.ticks[student.id] ?? new Map()}
              lessonsAtLevel={coach.lessonsAtLevel(student.id)}
              levelStartKnown={!!coach.levels[student.id]?.startedOn}
              note={coach.notes[student.id] ?? ""}
              history={coach.history[student.id] ?? []}
              lessonDates={coach.markedDates[student.id] ?? []}
              lessonNotes={coach.allNotes[student.id] ?? {}}
              today={startMode ? coach.startingKey(student.id) : dateKey}
              parentEmail={coach.parentEmails[student.id] ?? ""}
              onSetSkill={(skillId, stage) => coach.setSkill(student.id, skillId, stage)}
              onSaveNote={(note) => coach.saveNote(student.id, note)}
              onMoveUp={(nextCode) => coach.moveUp(student.id, nextCode)}
            />
          )}

          {view === "progress" && (
            <div className="menu-list" style={{ marginTop: 16 }}>
              <button
                className="menu-item"
                onClick={() => {
                  coach.setStartMode(true);
                  setView("lesson");
                }}
              >
                <span>
                  Set starting point
                  <small>Skills {student.name} could do before joining</small>
                </span>
                <span className="chev">›</span>
              </button>
              <Link className="menu-item" href={`/parent?child=${encodeURIComponent(student.id)}`}>
                <span>
                  See {student.name}&apos;s parent page
                  <small>Exactly what the parent sees</small>
                </span>
                <span className="chev">›</span>
              </Link>
            </div>
          )}
        </div>
        <CoachNav active={cameFrom === "students" ? "/students" : "/"} />
      </div>
    </div>
  );
}
