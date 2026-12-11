"use client";

import CoachNav from "./components/CoachNav";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { STUDENTS, Student } from "./data";
import { supabase } from "../lib/supabase";
import { OWNER_EMAIL } from "../lib/auth";
import { levelName, toDateKey, longDate } from "../lib/display";
import CoachSkills from "./components/CoachSkills";
import { DONE, nextStage } from "../lib/skills";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

type ClassGroup = {
  key: string;
  classNumber: number;
  time: string;
  level: string;
  location: string;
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

function classesForDay(dayName: string): ClassGroup[] {
  const groups = new Map<string, ClassGroup>();

  for (const student of STUDENTS) {
    const scheduledDays = student.day.split("/").map((d) => d.trim());
    if (!scheduledDays.includes(dayName)) continue;

    const key = `${student.programme}-${student.classNumber}`;
    const existing = groups.get(key);
    if (existing) {
      existing.students.push(student);
    } else {
      groups.set(key, {
        key,
        classNumber: student.classNumber,
        time: student.time,
        level: student.level,
        location: student.location,
        students: [student],
      });
    }
  }

  return Array.from(groups.values()).sort(
    (a, b) => startMinutes(a.time) - startMinutes(b.time)
  );
}

type AttendanceStatus = "present" | "absent_no_show";
type CreditChoice = "credit" | "no_credit";

type AttendanceEntry = {
  status?: AttendanceStatus;
  credit?: CreditChoice;
};

// Days of the week that have at least one class, e.g. {"Saturday", "Sunday"}.
const CLASS_DAYS = new Set(
  STUDENTS.flatMap((s) => s.day.split("/").map((d) => d.trim()))
);

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function addMonthsToDateKey(dateKey: string, months: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return toDateKey(new Date(y, m - 1 + months, d));
}

export default function Home() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.replace("/login");
        return;
      }
      if (data.user.email !== OWNER_EMAIL) {
        router.replace("/login");
        return;
      }
      setAuthChecked(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!session?.user) {
          router.replace("/login");
          return;
        }
        if (session.user.email !== OWNER_EMAIL) {
          router.replace("/login");
          return;
        }
        setAuthChecked(true);
      }
    );

    return () => subscription.subscription.unsubscribe();
  }, [router]);

  const [selectedDate, setSelectedDate] = useState<Date>(() => startOfDay(new Date()));
  const [selectedClassKey, setSelectedClassKey] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<Record<string, AttendanceEntry>>({});
  const [creditNotes, setCreditNotes] = useState<Record<string, string>>({});

  // Skill tracking: current level per swimmer, ticked skills, lessons attended, notes.
  const [levels, setLevels] = useState<Record<string, { level: string; startedOn: string | null }>>({});
  const [ticks, setTicks] = useState<Record<string, Map<string, number>>>({});
  const [presentDates, setPresentDates] = useState<Record<string, string[]>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!authChecked) return;
    supabase
      .from("students")
      .select("id, level, level_started_on")
      .then(({ data, error }) => {
        if (error) {
          // Older database without level_started_on: fall back to level only.
          supabase.from("students").select("id, level").then(({ data: basic }) => {
            const next: Record<string, { level: string; startedOn: string | null }> = {};
            for (const row of basic ?? []) next[String(row.id)] = { level: row.level, startedOn: null };
            setLevels(next);
          });
          return;
        }
        const next: Record<string, { level: string; startedOn: string | null }> = {};
        for (const row of data ?? []) {
          next[String(row.id)] = { level: row.level, startedOn: row.level_started_on };
        }
        setLevels(next);
      });
    const loadTicks = async (): Promise<{ student_id: string; skill_id: string; stage?: number | null }[]> => {
      const withStage = await supabase.from("skill_ticks").select("student_id, skill_id, stage");
      if (!withStage.error) return withStage.data ?? [];
      // Database without the stage column yet: every saved skill counts as done.
      const plain = await supabase.from("skill_ticks").select("student_id, skill_id");
      if (plain.error) console.error("Failed to load skills:", plain.error);
      return plain.data ?? [];
    };
    loadTicks().then((rows) => {
      const next: Record<string, Map<string, number>> = {};
      for (const row of rows) {
        (next[row.student_id] ??= new Map()).set(row.skill_id, row.stage ?? DONE);
      }
      setTicks(next);
    });
    supabase
      .from("attendance")
      .select("student_id, date")
      .eq("status", "present")
      .then(({ data, error }) => {
        if (error) {
          console.error("Failed to load lesson counts:", error);
          return;
        }
        const next: Record<string, string[]> = {};
        for (const row of data ?? []) (next[row.student_id] ??= []).push(row.date);
        setPresentDates(next);
      });
  }, [authChecked]);

  useEffect(() => {
    if (!authChecked) return;
    supabase
      .from("lesson_notes")
      .select("student_id, note")
      .eq("date", toDateKey(selectedDate))
      .then(({ data, error }) => {
        if (error) {
          console.error("Failed to load notes:", error);
          return;
        }
        const next: Record<string, string> = {};
        for (const row of data ?? []) next[row.student_id] = row.note;
        setNotes(next);
      });
  }, [authChecked, selectedDate]);

  const levelOf = (student: Student) => levels[student.id]?.level ?? student.level;

  const lessonsAtLevel = (studentId: string) => {
    const startedOn = levels[studentId]?.startedOn ?? "";
    const todayKey = toDateKey(selectedDate);
    return (presentDates[studentId] ?? []).filter((d) => d >= startedOn && d < todayKey).length;
  };

  // One tap moves a skill one step: With help → On own → 3 in a row → Test standard → (clear).
  const stepSkill = (studentId: string, skillId: string) => {
    const stage = nextStage(ticks[studentId]?.get(skillId) ?? 0);
    setTicks((prev) => {
      const map = new Map(prev[studentId] ?? []);
      if (stage === 0) map.delete(skillId);
      else map.set(skillId, stage);
      return { ...prev, [studentId]: map };
    });
    const request =
      stage === 0
        ? supabase.from("skill_ticks").delete().eq("student_id", studentId).eq("skill_id", skillId)
        : supabase.from("skill_ticks").upsert(
            { student_id: studentId, skill_id: skillId, stage, achieved_on: toDateKey(selectedDate) },
            { onConflict: "student_id,skill_id" }
          );
    request.then(({ error }) => {
      if (!error) return;
      // Database without the stage column yet: only "Done" can be saved.
      if (stage === DONE) {
        supabase
          .from("skill_ticks")
          .upsert(
            { student_id: studentId, skill_id: skillId, achieved_on: toDateKey(selectedDate) },
            { onConflict: "student_id,skill_id" }
          )
          .then(({ error: e2 }) => e2 && console.error("Failed to save skill:", e2));
      } else console.error("Failed to save skill:", error);
    });
  };

  const saveNote = (studentId: string, note: string) => {
    setNotes((prev) => ({ ...prev, [studentId]: note }));
    supabase
      .from("lesson_notes")
      .upsert(
        { student_id: studentId, date: toDateKey(selectedDate), note },
        { onConflict: "student_id,date" }
      )
      .then(({ error }) => {
        if (error) console.error("Failed to save note:", error);
      });
  };

  const moveUp = (studentId: string, nextCode: string) => {
    const startedOn = toDateKey(selectedDate);
    setLevels((prev) => ({ ...prev, [studentId]: { level: nextCode, startedOn } }));
    supabase
      .from("students")
      .update({ level: nextCode, level_started_on: startedOn })
      .eq("id", studentId)
      .then(({ error }) => {
        if (error) console.error("Failed to move up:", error);
      });
  };

  const selectDate = (date: Date) => {
    setSelectedDate(date);
    setSelectedClassKey(null);
    setCreditNotes({});
  };

  useEffect(() => {
    if (!selectedDate) return;
    const dateKey = toDateKey(selectedDate);

    supabase
      .from("attendance")
      .select("student_id, status, gave_credit")
      .eq("date", dateKey)
      .then(({ data, error }) => {
        if (error) {
          console.error("Failed to load attendance:", error);
          return;
        }
        const next: Record<string, AttendanceEntry> = {};
        for (const row of data ?? []) {
          next[row.student_id] = {
            status: row.status as AttendanceStatus,
            credit:
              row.status === "absent_no_show"
                ? row.gave_credit
                  ? "credit"
                  : "no_credit"
                : undefined,
          };
        }
        setAttendance(next);
      });
  }, [selectedDate]);

  const writeAttendance = (
    studentId: string,
    status: AttendanceStatus,
    gaveCredit: boolean
  ) => {
    if (!selectedDate) return;
    const dateKey = toDateKey(selectedDate);
    supabase
      .from("attendance")
      .upsert(
        { student_id: studentId, date: dateKey, status, gave_credit: gaveCredit },
        { onConflict: "student_id,date" }
      )
      .then(({ error }) => {
        if (error) console.error("Failed to save attendance:", error);
      });
  };

  const markPresent = (studentId: string) => {
    setAttendance((prev) => ({ ...prev, [studentId]: { status: "present" } }));
    writeAttendance(studentId, "present", false);
  };

  const markNotPresent = (studentId: string) => {
    setAttendance((prev) => ({
      ...prev,
      [studentId]: { status: "absent_no_show" },
    }));
    writeAttendance(studentId, "absent_no_show", false);
  };

  const issueCreditIfEligible = async (studentId: string) => {
    if (!selectedDate) return;
    const issuedDate = toDateKey(selectedDate);
    const monthPrefix = issuedDate.slice(0, 7); // "YYYY-MM"

    const { data, error } = await supabase
      .from("credits")
      .select("issued_date")
      .eq("student_id", studentId);

    if (error) {
      console.error("Failed to check existing credits:", error);
      return;
    }

    const alreadyIssuedThisMonth = (data ?? []).some((row) =>
      row.issued_date.startsWith(monthPrefix)
    );

    if (alreadyIssuedThisMonth) {
      setCreditNotes((prev) => ({
        ...prev,
        [studentId]: "Already has a make-up credit issued this month — no new credit added.",
      }));
      return;
    }

    const { error: insertError } = await supabase.from("credits").insert({
      student_id: studentId,
      issued_date: issuedDate,
      expires_date: addMonthsToDateKey(issuedDate, 2),
      status: "available",
    });

    if (insertError) {
      console.error("Failed to issue credit:", insertError);
      return;
    }

    setCreditNotes((prev) => {
      const next = { ...prev };
      delete next[studentId];
      return next;
    });
  };

  const setCredit = (studentId: string, credit: CreditChoice) => {
    setAttendance((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], credit },
    }));
    writeAttendance(studentId, "absent_no_show", credit === "credit");
    if (credit === "credit") {
      issueCreditIfEligible(studentId);
    } else {
      setCreditNotes((prev) => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
    }
  };

  const markAllPresent = (students: Student[]) => {
    setAttendance((prev) => {
      const next = { ...prev };
      for (const student of students) next[student.id] = { status: "present" };
      return next;
    });
    for (const student of students) writeAttendance(student.id, "present", false);
  };

  const cancelClass = (students: Student[]) => {
    setAttendance((prev) => {
      const next = { ...prev };
      for (const student of students) {
        next[student.id] = { status: "absent_no_show", credit: "credit" };
      }
      return next;
    });
    for (const student of students) {
      writeAttendance(student.id, "absent_no_show", true);
      issueCreditIfEligible(student.id);
    }
  };

  const today = startOfDay(new Date());
  // Weeks run Monday to Sunday (getDay: Sunday = 0, Monday = 1).
  const weekStart = addDays(selectedDate, -((selectedDate.getDay() + 6) % 7));
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = weekDays[6];
  // Name both months when a week crosses a month end, e.g. "Nov – Dec 2026".
  const weekLabel =
    weekStart.getMonth() === weekEnd.getMonth()
      ? `${MONTH_NAMES[weekStart.getMonth()]} ${weekStart.getFullYear()}`
      : weekStart.getFullYear() === weekEnd.getFullYear()
        ? `${MONTH_NAMES[weekStart.getMonth()].slice(0, 3)} – ${MONTH_NAMES[weekEnd.getMonth()].slice(0, 3)} ${weekEnd.getFullYear()}`
        : `${MONTH_NAMES[weekStart.getMonth()].slice(0, 3)} ${weekStart.getFullYear()} – ${MONTH_NAMES[weekEnd.getMonth()].slice(0, 3)} ${weekEnd.getFullYear()}`;

  if (!authChecked) {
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

  return (
    <div className="stage">
      <div className="phone">
        <CoachNav />
        <div className="phone-header">
          <div>
            <h2>Your classes</h2>
          </div>
        </div>
        <div className="phone-body">
          <div className="week-nav">
            <button
              className="round-btn"
              onClick={() => selectDate(addDays(selectedDate, -7))}
              aria-label="Previous week"
            >
              ‹
            </button>
            <div className="label">{weekLabel}</div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              {!sameDay(selectedDate, today) && (
                <button className="today-btn" onClick={() => selectDate(today)}>
                  Today
                </button>
              )}
              <button
                className="round-btn"
                onClick={() => selectDate(addDays(selectedDate, 7))}
                aria-label="Next week"
              >
                ›
              </button>
            </div>
          </div>
          <div className="week-strip">
            {weekDays.map((date) => {
              const hasClasses = CLASS_DAYS.has(DAY_NAMES[date.getDay()]);
              return (
                <button
                  key={toDateKey(date)}
                  className={`day-btn${sameDay(date, today) ? " today" : ""}${
                    sameDay(date, selectedDate) ? " selected" : ""
                  }`}
                  onClick={() => selectDate(date)}
                  aria-label={longDate(date)}
                >
                  <span>{DAY_NAMES[date.getDay()].slice(0, 3)}</span>
                  <span className="num">{date.getDate()}</span>
                  <span className={`dot${hasClasses ? "" : " none"}`} />
                </button>
              );
            })}
          </div>
          {(
            <>
              <div className="day-heading">{longDate(selectedDate)}</div>
              {(() => {
                const dayName = DAY_NAMES[selectedDate.getDay()];
                const classes = classesForDay(dayName);
                if (classes.length === 0) {
                  return (
                    <div className="card">
                      <p className="muted">No classes on this day.</p>
                    </div>
                  );
                }
                return classes.map((cls) => {
                  const marked = cls.students.filter(
                    (s) => attendance[s.id]?.status
                  ).length;
                  const isOpen = selectedClassKey === cls.key;
                  return (
                  <div key={cls.key} className="class-block">
                    <button
                      className={`class-card${isOpen ? " open" : ""}`}
                      onClick={() =>
                        setSelectedClassKey((prev) =>
                          prev === cls.key ? null : cls.key
                        )
                      }
                    >
                      <div>
                        <div className="class-time">{cls.time}</div>
                        <div className="class-meta">
                          {cls.students.map((s) => s.name).join(", ")} ·{" "}
                          {levelName(levelOf(cls.students[0]))} · {cls.location}
                        </div>
                      </div>
                      <div className="class-right">
                        <span
                          className={`class-progress${
                            marked === cls.students.length ? " done" : ""
                          }`}
                        >
                          {marked === cls.students.length
                            ? "Done"
                            : `${marked} of ${cls.students.length}`}
                        </span>
                        <span className="chev" aria-hidden="true">
                          ›
                        </span>
                      </div>
                    </button>
                    {isOpen && (
                      <div>
                        <div className="class-actions">
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => markAllPresent(cls.students)}
                          >
                            Everyone present
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              if (
                                window.confirm(
                                  "Cancel this class? Everyone gets a make-up credit."
                                )
                              )
                                cancelClass(cls.students);
                            }}
                          >
                            Cancel this class
                          </button>
                        </div>
                        {cls.students.map((student) => {
                          const entry = attendance[student.id];
                          return (
                            <div className="student-row" key={student.id}>
                              <div className="name-line">
                                <span
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "6px",
                                  }}
                                >
                                  <span className="name">{student.name}</span>
                                  {student.makeup && (
                                    <span className="pill pill-slate">
                                      Make-up
                                    </span>
                                  )}
                                </span>
                                <span className="level">
                                  {levelName(levelOf(student))}
                                </span>
                              </div>
                              <div className="status-grid two">
                                <button
                                  className={`status-btn${
                                    entry?.status === "present"
                                      ? " on-present"
                                      : ""
                                  }`}
                                  onClick={() => markPresent(student.id)}
                                >
                                  Here
                                </button>
                                <button
                                  className={`status-btn${
                                    entry?.status === "absent_no_show"
                                      ? " on-absent_no_show"
                                      : ""
                                  }`}
                                  onClick={() => markNotPresent(student.id)}
                                >
                                  Away
                                </button>
                              </div>
                              {entry?.status === "absent_no_show" && (
                                <div className="status-grid two">
                                  <button
                                    className={`status-btn${
                                      entry?.credit === "credit"
                                        ? " on-makeup"
                                        : ""
                                    }`}
                                    onClick={() =>
                                      setCredit(student.id, "credit")
                                    }
                                  >
                                    Give make-up credit
                                  </button>
                                  <button
                                    className={`status-btn${
                                      entry?.credit === "no_credit"
                                        ? " on-cancelled_instructor"
                                        : ""
                                    }`}
                                    onClick={() =>
                                      setCredit(student.id, "no_credit")
                                    }
                                  >
                                    No credit
                                  </button>
                                </div>
                              )}
                              {creditNotes[student.id] && (
                                <div
                                  className="class-meta"
                                  style={{ marginTop: "6px" }}
                                >
                                  {creditNotes[student.id]}
                                </div>
                              )}
                              {entry?.status !== "absent_no_show" && (
                                <CoachSkills
                                  studentId={student.id}
                                  name={student.name}
                                  levelCode={levelOf(student)}
                                  stages={ticks[student.id] ?? new Map()}
                                  lessonsAtLevel={lessonsAtLevel(student.id)}
                                  levelStartKnown={!!levels[student.id]?.startedOn}
                                  note={notes[student.id] ?? ""}
                                  onStepSkill={(skillId) => stepSkill(student.id, skillId)}
                                  onSaveNote={(note) => saveNote(student.id, note)}
                                  onMoveUp={(nextCode) => moveUp(student.id, nextCode)}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  );
                });
              })()}
            </>
          )}
          <div className="page-footer">
            <a href="/account">Change password</a>
          </div>
        </div>
      </div>
    </div>
  );
}
