"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import CoachNav from "../components/CoachNav";
import CoachSkills from "../components/CoachSkills";
import ClassPicker from "../components/ClassPicker";
import { supabase } from "../../lib/supabase";
import { shortDays, slotKey, type ClassSlot } from "../../lib/classes";
import { levelName, shortDate, fromDateKey, toDateKey } from "../../lib/display";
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
  // Changing class: the picked class while the picker is open.
  const [moving, setMoving] = useState(false);
  const [moveTo, setMoveTo] = useState<ClassSlot | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);
  const [busy, setBusy] = useState(false);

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
  const student = coach.everyone.find((s) => s.id === studentId);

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

  const saveStudent = async (changes: Record<string, string | null>, failText: string) => {
    setBusy(true);
    const { data, error } = await supabase.from("students").update(changes).eq("id", student.id).select("id");
    setBusy(false);
    if (error || !data?.length) {
      console.error("Failed to update swimmer:", error);
      coach.setSaveError(failText);
      return false;
    }
    coach.reloadRoster();
    return true;
  };
  const moveClass = async (to: ClassSlot) => {
    if (await saveStudent({ ...to }, `${student.name} didn't move. Check your connection and try again.`)) setMoving(false);
  };
  const setStopped = async (on: string | null) => {
    const ok = await saveStudent(
      { stopped_on: on },
      on ? `Couldn't stop ${student.name}'s lessons. Try again.` : `Couldn't bring ${student.name} back. Try again.`,
    );
    if (ok) setConfirmStop(false);
  };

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
            {levelName(coach.levelOf(student))}
          </div>
        </div>
        <div className="phone-body">
          {coach.saveError && (
            <div className="acct-notice error" role="alert" onClick={() => coach.setSaveError(null)}>
              {coach.saveError}
            </div>
          )}

          {student.stoppedOn && (
            <div className="acct-notice ok" role="status" style={{ marginTop: 0, marginBottom: 12 }}>
              {student.name}&apos;s lessons stopped on {shortDate(fromDateKey(student.stoppedOn))}. Their history is kept.
              <button className="btn btn-sm btn-primary btn-block" style={{ marginTop: 8 }} disabled={busy} onClick={() => setStopped(null)}>
                Bring {student.name} back
              </button>
            </div>
          )}

          <div className="card class-row">
            <div style={{ minWidth: 0 }}>
              <div className="acct-small">Class</div>
              <div className="class-row-time">
                {shortDays(student.day)} {student.time}
              </div>
              <div className="acct-small">
                {student.location}
                {student.programme ? ` · ${student.programme}` : ""}
              </div>
            </div>
            {!moving && (
              <button
                className="btn btn-sm btn-primary"
                onClick={() => {
                  setMoving(true);
                  setMoveTo({ day: student.day, time: student.time, location: student.location, programme: student.programme });
                }}
              >
                Change
              </button>
            )}
          </div>
          {moving && (
            <div className="card" style={{ marginBottom: 12 }}>
              <div className="pick-label">Move {student.name} to</div>
              <ClassPicker
                roster={coach.roster.filter((s) => s.id !== student.id).concat(student)}
                value={moveTo}
                onChange={setMoveTo}
              />
              <p className="skills-hint">From now on. Past lessons stay as they were.</p>
              <div className="step-row">
                <button className="btn btn-outline btn-sm" onClick={() => setMoving(false)}>
                  Cancel
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={busy || !moveTo || slotKey(moveTo) === slotKey(student)}
                  onClick={() => moveTo && moveClass(moveTo)}
                >
                  Save
                </button>
              </div>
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
              key={startMode ? "start" : "live"}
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

          {!student.stoppedOn && (
            <div style={{ marginTop: 24 }}>
              {confirmStop ? (
                <div className="card">
                  <p style={{ fontWeight: 700 }}>
                    Stop {student.name}&apos;s lessons? They leave Today and Students, but every lesson and skill is
                    kept, and you can bring them back from Students › Stopped lessons.
                  </p>
                  <div className="step-row" style={{ marginTop: 10 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => setConfirmStop(false)}>
                      Keep
                    </button>
                    <button className="btn btn-sm btn-danger" disabled={busy} onClick={() => setStopped(toDateKey(new Date()))}>
                      Stop lessons
                    </button>
                  </div>
                </div>
              ) : (
                <button className="btn btn-outline btn-sm btn-block" onClick={() => setConfirmStop(true)}>
                  Stop lessons for {student.name}
                </button>
              )}
            </div>
          )}
        </div>
        <CoachNav active={cameFrom === "students" ? "/students" : "/"} />
      </div>
    </div>
  );
}
