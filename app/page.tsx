"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import CoachNav from "./components/CoachNav";
import { BUSINESS_NAME } from "../lib/brand";
import { levelName, toDateKey, fromDateKey } from "../lib/display";
import { type Student } from "../lib/roster";
import { levelFor, nextLevel, DONE } from "../lib/skills";
import {
  DAY_NAMES,
  addDays,
  dateFromKey,
  sameDay,
  startOfDay,
  useCoachData,
} from "./components/useCoachData";

type ClassGroup = {
  key: string;
  time: string;
  location: string;
  programme: string;
  students: Student[];
};

// "5:45–6:45pm" -> minutes after midnight for 5:45pm, so classes list in time order.
function startMinutes(time: string): number {
  const [start, end = ""] = time.split(/[–-]/);
  const match = /(\d{1,2}):(\d{2})\s*(am|pm)?/i.exec(start);
  if (!match) return 0;
  let hour = Number(match[1]) % 12;
  const suffix = (match[3] ?? (/pm/i.test(end) ? "pm" : "am")).toLowerCase();
  if (suffix === "pm") hour += 12;
  return hour * 60 + Number(match[2]);
}

function classesForDay(dayName: string, students: Student[]): ClassGroup[] {
  const groups = new Map<string, ClassGroup>();
  for (const student of students) {
    const scheduledDays = student.day.split("/").map((d) => d.trim());
    if (!scheduledDays.includes(dayName)) continue;
    const key = `${student.programme}|${student.time}|${student.location}`;
    const existing = groups.get(key);
    if (existing) existing.students.push(student);
    else
      groups.set(key, {
        key,
        time: student.time,
        location: student.location,
        programme: student.programme,
        students: [student],
      });
  }
  return Array.from(groups.values()).sort(
    (a, b) => startMinutes(a.time) - startMinutes(b.time),
  );
}

// The coach home screen: one lesson day, its classes, and Here / Away for each swimmer.
// Tapping a name opens that swimmer's own screen for skills, the note and sending to the parent.
export default function TodayPage() {
  return (
    <Suspense>
      <Today />
    </Suspense>
  );
}

// Most swimmers a class can take. Same for every class for now.
const CLASS_MAX = 5;

function Today() {
  const params = useSearchParams();
  const coach = useCoachData(dateFromKey(params.get("date")));
  const { selectedDate, attendance, roster, rosterStatus, saveError } = coach;
  // Which class cards the coach opened or closed by hand, per day. Untouched cards follow the
  // default: a class where everyone is marked folds to one line, the rest stay open.
  const [folds, setFolds] = useState<Record<string, boolean>>({});

  const pickDate = (date: Date) => {
    coach.setSelectedDate(date);
    const today = startOfDay(new Date());
    const url = sameDay(date, today) ? "/" : `/?date=${toDateKey(date)}`;
    window.history.replaceState(null, "", url);
  };

  if (!coach.authChecked) {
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

  const today = startOfDay(new Date());
  const isToday = sameDay(selectedDate, today);
  const dateKey = toDateKey(selectedDate);
  const dayLabel = selectedDate.toLocaleDateString("en-SG", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const relative = isToday
    ? "Today"
    : sameDay(selectedDate, addDays(today, -1))
      ? "Yesterday"
      : sameDay(selectedDate, addDays(today, 1))
        ? "Tomorrow"
        : "Tap to pick a day";
  const classes = classesForDay(DAY_NAMES[selectedDate.getDay()], roster);

  return (
    <div className="stage">
      <div className="phone">
        <div className="top-band">
          <div className="brand-line">{BUSINESS_NAME}</div>
          <h2>{isToday ? "Today" : dayLabel}</h2>
        </div>
        <div className="phone-body">
          <div className="day-bar">
            <button
              className="round-btn"
              onClick={() => pickDate(addDays(selectedDate, -1))}
              aria-label="Previous day"
            >
              ‹
            </button>
            <label className="day-bar-label">
              {dayLabel}
              <small>{relative}</small>
              <input
                type="date"
                aria-label="Pick a day"
                value={dateKey}
                onChange={(e) =>
                  e.target.value && pickDate(fromDateKey(e.target.value))
                }
              />
            </label>
            <button
              className="round-btn"
              onClick={() => pickDate(addDays(selectedDate, 1))}
              aria-label="Next day"
            >
              ›
            </button>
          </div>
          {!isToday && (
            <button
              className="btn btn-outline btn-sm btn-block"
              style={{ marginBottom: 12 }}
              onClick={() => pickDate(today)}
            >
              Back to today
            </button>
          )}

          {saveError && (
            <div
              className="acct-notice error"
              role="alert"
              onClick={() => coach.setSaveError(null)}
            >
              {saveError}
            </div>
          )}

          {rosterStatus === "loading" ? (
            <div className="card">
              <p className="muted">Loading swimmers…</p>
            </div>
          ) : rosterStatus === "error" ? (
            <div className="card">
              <p className="muted">
                Couldn&apos;t load swimmers. Check your connection and try
                again.
              </p>
              <button
                className="btn btn-outline btn-sm"
                style={{ marginTop: 12 }}
                onClick={coach.retryRoster}
              >
                Try again
              </button>
            </div>
          ) : classes.length === 0 ? (
            <div className="card">
              <p className="muted">No classes on this day.</p>
            </div>
          ) : (
            classes.map((cls) => {
              const marked = cls.students.filter(
                (s) => attendance[s.id]?.status,
              ).length;
              const allMarked = marked === cls.students.length;
              const foldKey = `${dateKey}|${cls.key}`;
              const isOpen = folds[foldKey] ?? !allMarked;
              const setOpen = (value: boolean) =>
                setFolds((prev) => ({ ...prev, [foldKey]: value }));
              const here = cls.students.filter(
                (s) => attendance[s.id]?.status === "present",
              ).length;
              const away = cls.students.filter(
                (s) => attendance[s.id]?.status === "not_present",
              ).length;
              const summary =
                cls.students.length === 1
                  ? `${cls.students[0].name} · ${here ? "Here" : away ? "Away" : "Not marked"}`
                  : [here && `${here} Here`, away && `${away} Away`]
                      .filter(Boolean)
                      .join(" · ") || "Not marked";
              return (
                <div
                  key={cls.key}
                  className={`today-class${isOpen ? "" : " folded"}`}
                >
                  <button
                    className="today-class-head"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(!isOpen)}
                  >
                    <div>
                      <div className="today-class-time">
                        {cls.time}
                        <span
                          className="class-size"
                          aria-label={`${cls.students.length} of ${CLASS_MAX} places taken`}
                        >
                          {cls.students.length}/{CLASS_MAX}
                        </span>
                      </div>
                      <div className="today-class-meta">
                        {cls.location}
                        {isOpen ? "" : ` · ${summary}`}
                      </div>
                    </div>
                    <span className="today-class-right">
                      <span
                        className={`class-progress${allMarked ? " done" : ""}`}
                      >
                        {allMarked
                          ? "Done"
                          : `${marked} of ${cls.students.length}`}
                      </span>
                      <span className="today-class-chev" aria-hidden="true">
                        {isOpen ? "▴" : "▾"}
                      </span>
                    </span>
                  </button>
                  {isOpen && (
                    <>
                      <div style={{ marginTop: 8 }}>
                        {cls.students.map((student) => {
                          const status = attendance[student.id]?.status;
                          return (
                            <div className="today-kid" key={student.id}>
                              <Link
                                className="today-kid-name"
                                href={`/student?id=${encodeURIComponent(student.id)}&date=${dateKey}`}
                              >
                                <b>{student.name}</b>
                                <span>{levelName(coach.levelOf(student))}</span>
                              </Link>
                              <LevelBar
                                code={coach.levelOf(student)}
                                stages={coach.ticks[student.id]}
                              />
                              <div className="hb">
                                <button
                                  className={`status-btn${status === "present" ? " on-present" : ""}`}
                                  aria-pressed={status === "present"}
                                  onClick={() => {
                                    setOpen(true);
                                    coach.markPresent(student.id);
                                  }}
                                >
                                  Here
                                </button>
                                <button
                                  className={`status-btn${status === "not_present" ? " on-not_present" : ""}`}
                                  aria-pressed={status === "not_present"}
                                  onClick={() => {
                                    setOpen(true);
                                    coach.markNotPresent(student.id);
                                  }}
                                >
                                  Away
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {cls.students.length > 1 && (
                        <div className="today-class-foot">
                          <button
                            className="link-btn"
                            onClick={() => {
                              setOpen(true);
                              coach.markAllPresent(cls.students);
                            }}
                          >
                            Everyone here
                          </button>
                          <button
                            className="link-btn quiet"
                            onClick={() => {
                              if (
                                window.confirm(
                                  "Cancel this class? Everyone is marked away.",
                                )
                              )
                                coach.cancelClass(cls.students);
                            }}
                          >
                            Cancel class
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })
          )}
          {rosterStatus === "ready" && classes.length > 0 && (
            <p className="skills-hint" style={{ textAlign: "center" }}>
              Tap a name for skills, a note, and sending to the parent.
            </p>
          )}
        </div>
        <CoachNav />
      </div>
    </div>
  );
}

// A slim bar between the name and Here / Away: how close this swimmer is to the next level.
// Dark fill = skills passed at test standard, light fill = skills started but not passed yet.
function LevelBar({
  code,
  stages,
}: {
  code: string;
  stages?: Map<string, number>;
}) {
  const level = levelFor(code);
  if (!level || level.skills.length === 0) return null;
  const total = level.skills.length;
  let passed = 0;
  let started = 0;
  for (const skill of level.skills) {
    const stage = stages?.get(skill.id) ?? 0;
    if (stage >= DONE) passed++;
    else if (stage > 0) started++;
  }
  const left = total - passed;
  const next = nextLevel(code);
  const label = `${passed} of ${total} skills passed${next ? ` towards ${levelName(next.code)}` : ""}`;
  return (
    <div className="level-bar" title={label} aria-label={label} role="img">
      <div className="level-bar-track">
        <span
          className="level-bar-started"
          style={{ width: `${((passed + started) / total) * 100}%` }}
        />
        <span
          className="level-bar-passed"
          style={{ width: `${(passed / total) * 100}%` }}
        />
      </div>
      <span className="level-bar-text">
        {left === 0
          ? "Ready to move up"
          : `${left} skill${left === 1 ? "" : "s"} left`}
      </span>
    </div>
  );
}
