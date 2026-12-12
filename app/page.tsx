"use client";

import CoachNav from "./components/CoachNav";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import { isOwnerEmail } from "../lib/auth";
import { levelName, toDateKey, fromDateKey, longDate, recentHistoryStart } from "../lib/display";
import { LESSON_NOTE_MAX_LENGTH } from "../lib/notes";
import { loadStudents, type Student } from "../lib/roster";
import CoachSkills from "./components/CoachSkills";
import { DONE, latestMark, stageBefore, type SkillEvent } from "../lib/skills";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

type ClassGroup = {
  key: string;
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

function classesForDay(dayName: string, students: Student[]): ClassGroup[] {
  const groups = new Map<string, ClassGroup>();

  for (const student of students) {
    const scheduledDays = student.day.split("/").map((d) => d.trim());
    if (!scheduledDays.includes(dayName)) continue;

    const key = `${student.programme}|${student.time}|${student.location}`;
    const existing = groups.get(key);
    if (existing) {
      existing.students.push(student);
    } else {
      groups.set(key, {
        key,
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

type AttendanceStatus = "present" | "not_present";

type AttendanceEntry = {
  status?: AttendanceStatus;
};

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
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
      if (!isOwnerEmail(data.user.email)) {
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
        if (!isOwnerEmail(session.user.email)) {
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
  const [saveError, setSaveError] = useState<string | null>(null);
  const [roster, setRoster] = useState<Student[]>([]);
  const [rosterStatus, setRosterStatus] = useState<"loading" | "ready" | "error">("loading");
  const [rosterNonce, setRosterNonce] = useState(0);
  const writeGen = useRef<Record<string, number>>({});
  const nextGen = (key: string) => {
    const gen = (writeGen.current[key] ?? 0) + 1;
    writeGen.current[key] = gen;
    return gen;
  };
  const isCurrent = (key: string, gen: number) => writeGen.current[key] === gen;

  // Skill tracking: current level per swimmer, ticked skills, lessons attended, notes.
  const [levels, setLevels] = useState<Record<string, { level: string; startedOn: string | null }>>({});
  // Parent email per swimmer (the login linked to them), for the lesson summary.
  const [parentEmails, setParentEmails] = useState<Record<string, string>>({});
  const [ticks, setTicks] = useState<Record<string, Map<string, number>>>({});
  const [presentDates, setPresentDates] = useState<Record<string, string[]>>({});
  const [markedDates, setMarkedDates] = useState<Record<string, string[]>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  // Dated record of every skill step (one entry per skill per lesson day), and every note.
  const [history, setHistory] = useState<Record<string, SkillEvent[]>>({});
  const [allNotes, setAllNotes] = useState<Record<string, Record<string, string>>>({});
  // Starting point mode: skill taps are saved the day before the swimmer's first
  // recorded lesson, so they show where the swimmer already was, not progress in a lesson.
  const [startMode, setStartMode] = useState(false);

  useEffect(() => {
    if (!authChecked) return;
    let cancelled = false;
    loadStudents().then((result) => {
      if (cancelled) return;
      if ("error" in result) {
        setRosterStatus("error");
        return;
      }
      setRoster(result.students);
      const emails: Record<string, string> = {};
      const nextLevels: Record<string, { level: string; startedOn: string | null }> = {};
      for (const student of result.students) {
        if (student.email) emails[student.id] = student.email;
        nextLevels[student.id] = { level: student.level, startedOn: student.levelStartedOn };
      }
      setParentEmails(emails);
      setLevels(nextLevels);
      setRosterStatus("ready");
    });
    return () => {
      cancelled = true;
    };
  }, [authChecked, rosterNonce]);

  useEffect(() => {
    if (!authChecked) return;
    const since = recentHistoryStart();
    type TickRow = { student_id: string; skill_id: string; stage?: number | null; achieved_on?: string };
    const loadTicks = async (): Promise<TickRow[]> => {
      const withStage = await supabase.from("skill_ticks").select("student_id, skill_id, stage, achieved_on");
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
      return rows;
    }).then(async (rows) => {
      const { data, error } = await supabase
        .from("skill_history")
        .select("student_id, skill_id, on_date, stage")
        .gte("on_date", since)
        .order("on_date");
      const events: Record<string, SkillEvent[]> = {};
      if (error) {
        // No history table yet: each skill's latest step and its date is all we know.
        for (const r of rows) {
          if (!r.achieved_on) continue;
          (events[r.student_id] ??= []).push({ skillId: r.skill_id, date: r.achieved_on, stage: r.stage ?? DONE });
        }
      } else {
        for (const r of data ?? []) {
          (events[r.student_id] ??= []).push({ skillId: r.skill_id, date: r.on_date, stage: r.stage });
        }
      }
      setHistory(events);
    });
    supabase
      .from("lesson_notes")
      .select("student_id, date, note")
      .gte("date", since)
      .then(({ data, error }) => {
        if (error) return;
        const next: Record<string, Record<string, string>> = {};
        for (const r of data ?? []) if (r.note) (next[r.student_id] ??= {})[r.date] = r.note;
        setAllNotes(next);
      });
    supabase
      .from("attendance")
      .select("student_id, date, status")
      .gte("date", since)
      .then(({ data, error }) => {
        if (error) {
          console.error("Failed to load lesson counts:", error);
          return;
        }
        const present: Record<string, string[]> = {};
        const marked: Record<string, string[]> = {};
        for (const row of data ?? []) {
          (marked[row.student_id] ??= []).push(row.date);
          if (row.status === "present") (present[row.student_id] ??= []).push(row.date);
        }
        setPresentDates(present);
        setMarkedDates(marked);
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

  // The starting point date for a swimmer: the day before their first recorded lesson
  // (or before the open day, if they have no lessons yet). No lesson falls on it.
  const startingKey = (studentId: string) => {
    const first = [...(markedDates[studentId] ?? [])].sort()[0];
    const open = toDateKey(selectedDate);
    const from = first && first < open ? first : open;
    return toDateKey(addDays(fromDateKey(from), -1));
  };

  // Log one step for the open lesson only. Going back to the step they were already
  // on removes that day's mark, so an earlier lesson is not rewritten.
  const setSkill = (studentId: string, skillId: string, stage: number) => {
    const date = startMode ? startingKey(studentId) : toDateKey(selectedDate);
    const prevHistory = history[studentId] ?? [];
    const prevTicks = ticks[studentId] ?? new Map();
    const before = stageBefore(prevHistory, skillId, date);
    const nextEvents = prevHistory.filter((e) => !(e.skillId === skillId && e.date === date));
    if (stage !== before) nextEvents.push({ skillId, date, stage });
    nextEvents.sort((a, b) => a.date.localeCompare(b.date));
    const latest = latestMark(nextEvents, skillId);
    const historyKey = `hist:${studentId}:${skillId}`;
    const gen = nextGen(historyKey);
    const skillError = "That skill didn't save. Check your connection and try again.";
    const revert = () => {
      setHistory((prev) => ({ ...prev, [studentId]: prevHistory }));
      setTicks((prev) => ({ ...prev, [studentId]: prevTicks }));
      setSaveError(skillError);
    };
    setSaveError(null);
    setHistory((prev) => ({ ...prev, [studentId]: nextEvents }));
    setTicks((prev) => {
      const map = new Map(prev[studentId] ?? []);
      if (!latest || latest.stage === 0) map.delete(skillId);
      else map.set(skillId, latest.stage);
      return { ...prev, [studentId]: map };
    });

    const removing = stage === before;
    const historyWrite = removing
      ? supabase
          .from("skill_history")
          .delete()
          .match({ student_id: studentId, skill_id: skillId, on_date: date })
          .select("student_id")
      : supabase
          .from("skill_history")
          .upsert(
            { student_id: studentId, skill_id: skillId, on_date: date, stage },
            { onConflict: "student_id,skill_id,on_date" }
          )
          .select("student_id");

    void historyWrite.then(async ({ data, error }) => {
      if (!isCurrent(historyKey, gen)) return;
      if (error || (!removing && !data?.length)) {
        console.error("Failed to save skill history:", error);
        revert();
        return;
      }
      const saveTicks = (withStage: boolean) => {
        if (!latest || latest.stage === 0) {
          return supabase
            .from("skill_ticks")
            .delete()
            .eq("student_id", studentId)
            .eq("skill_id", skillId)
            .select("student_id");
        }
        if (!withStage) {
          return supabase
            .from("skill_ticks")
            .upsert(
              { student_id: studentId, skill_id: skillId, achieved_on: latest.date },
              { onConflict: "student_id,skill_id" }
            )
            .select("student_id");
        }
        return supabase
          .from("skill_ticks")
          .upsert(
            { student_id: studentId, skill_id: skillId, stage: latest.stage, achieved_on: latest.date },
            { onConflict: "student_id,skill_id" }
          )
          .select("student_id");
      };
      let saved = await saveTicks(true);
      // Database without the stage column yet: only "Done" can be saved.
      if (saved.error && latest?.stage === DONE) saved = await saveTicks(false);
      if (!isCurrent(historyKey, gen)) return;
      const clearing = !latest || latest.stage === 0;
      if (saved.error || (!clearing && !saved.data?.length)) {
        console.error("Failed to save skill:", saved.error);
        revert();
      }
    });
  };

  const saveNote = (studentId: string, note: string) => {
    if (note.length > LESSON_NOTE_MAX_LENGTH) {
      setSaveError(`Notes can be at most ${LESSON_NOTE_MAX_LENGTH} characters.`);
      return;
    }
    const prevNote = notes[studentId] ?? "";
    const prevDayNotes = allNotes[studentId] ?? {};
    const day = toDateKey(selectedDate);
    const key = `note:${studentId}:${day}`;
    const gen = nextGen(key);
    setSaveError(null);
    setNotes((prev) => ({ ...prev, [studentId]: note }));
    setAllNotes((prev) => ({ ...prev, [studentId]: { ...(prev[studentId] ?? {}), [day]: note } }));
    void supabase
      .from("lesson_notes")
      .upsert(
        { student_id: studentId, date: day, note },
        { onConflict: "student_id,date" }
      )
      .select("student_id")
      .then(({ data, error }) => {
        if (!isCurrent(key, gen)) return;
        if (error || !data?.length) {
          console.error("Failed to save note:", error);
          setNotes((prev) => ({ ...prev, [studentId]: prevNote }));
          setAllNotes((prev) => ({ ...prev, [studentId]: prevDayNotes }));
          setSaveError("The note didn't save. Check your connection and try again.");
        }
      });
  };

  const moveUp = (studentId: string, nextCode: string) => {
    const prev = levels[studentId];
    const startedOn = toDateKey(selectedDate);
    const key = `level:${studentId}`;
    const gen = nextGen(key);
    setSaveError(null);
    setLevels((current) => ({ ...current, [studentId]: { level: nextCode, startedOn } }));
    void supabase
      .from("students")
      .update({ level: nextCode, level_started_on: startedOn })
      .eq("id", studentId)
      .select("id")
      .then(({ data, error }) => {
        if (!isCurrent(key, gen)) return;
        if (error || !data?.length) {
          console.error("Failed to move up:", error);
          setLevels((current) => {
            const next = { ...current };
            if (prev) next[studentId] = prev;
            else delete next[studentId];
            return next;
          });
          setSaveError("The level change didn't save. Check your connection and try again.");
        }
      });
  };

  const selectDate = (date: Date) => {
    setSelectedDate(date);
    setSelectedClassKey(null);
  };

  useEffect(() => {
    if (!authChecked || !selectedDate) return;
    const dateKey = toDateKey(selectedDate);

    supabase
      .from("attendance")
      .select("student_id, status")
      .eq("date", dateKey)
      .then(({ data, error }) => {
        if (error) {
          console.error("Failed to load attendance:", error);
          return;
        }
        const next: Record<string, AttendanceEntry> = {};
        for (const row of data ?? []) {
          next[row.student_id] = { status: row.status as AttendanceStatus };
        }
        setAttendance(next);
      });
  }, [authChecked, selectedDate]);

  const writeAttendance = (
    studentId: string,
    status: AttendanceStatus
  ) => {
    if (!selectedDate) return;
    const dateKey = toDateKey(selectedDate);
    supabase
      .from("attendance")
      .upsert(
        { student_id: studentId, date: dateKey, status, gave_credit: false },
        { onConflict: "student_id,date" }
      )
      .select("student_id")
      .then(({ data, error }) => {
        if (!error && data?.length) return;
        console.error("Failed to save attendance:", error);
        setSaveError("Attendance didn't save. Check your connection and try again.");
      });
  };

  // Tapping the button that's already on clears it (back to not marked).
  const clearAttendance = (studentId: string) => {
    setAttendance((prev) => {
      const next = { ...prev };
      delete next[studentId];
      return next;
    });
    supabase
      .from("attendance")
      .delete()
      .match({ student_id: studentId, date: toDateKey(selectedDate) })
      .select("student_id")
      .then(({ data, error }) => {
        if (!error && data?.length) return;
        console.error("Failed to clear attendance:", error);
        setSaveError("Attendance didn't save. Check your connection and try again.");
      });
  };

  const markPresent = (studentId: string) => {
    if (attendance[studentId]?.status === "present") return clearAttendance(studentId);
    setAttendance((prev) => ({ ...prev, [studentId]: { status: "present" } }));
    writeAttendance(studentId, "present");
  };

  const markNotPresent = (studentId: string) => {
    if (attendance[studentId]?.status === "not_present") return clearAttendance(studentId);
    setAttendance((prev) => ({
      ...prev,
      [studentId]: { status: "not_present" },
    }));
    writeAttendance(studentId, "not_present");
  };

  const markAllPresent = (students: Student[]) => {
    setAttendance((prev) => {
      const next = { ...prev };
      for (const student of students) next[student.id] = { status: "present" };
      return next;
    });
    for (const student of students) writeAttendance(student.id, "present");
  };

  const cancelClass = (students: Student[]) => {
    setAttendance((prev) => {
      const next = { ...prev };
      for (const student of students) {
        next[student.id] = { status: "not_present" };
      }
      return next;
    });
    for (const student of students) {
      writeAttendance(student.id, "not_present");
    }
  };

  const classDays = useMemo(() => {
    const days = new Set<string>();
    for (const student of roster) {
      for (const day of student.day.split("/")) {
        const name = day.trim();
        if (name) days.add(name);
      }
    }
    return days;
  }, [roster]);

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
          {saveError && (
            <div className="acct-notice error" role="alert" onClick={() => setSaveError(null)}>
              {saveError}
            </div>
          )}
          <div className="week-strip">
            {weekDays.map((date) => {
              const hasClasses = classDays.has(DAY_NAMES[date.getDay()]);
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
              <div style={{ display: "flex", justifyContent: "flex-end", margin: "-4px 0 10px" }}>
                <button
                  className={`btn btn-sm${startMode ? "" : " btn-outline"}`}
                  aria-pressed={startMode}
                  onClick={() => setStartMode((on) => !on)}
                >
                  {startMode ? "Done setting starting points" : "Set starting points"}
                </button>
              </div>
              {startMode && (
                <div className="acct-notice" role="status">
                  Starting points: tap the skills each swimmer could already do before their
                  first lesson here. They are saved the day before that lesson, so they show as
                  where the swimmer started, not as progress in any lesson.
                </div>
              )}
              {rosterStatus === "loading" ? (
                <div className="card">
                  <p className="muted">Loading swimmers…</p>
                </div>
              ) : rosterStatus === "error" ? (
                <div className="card">
                  <p className="muted">Couldn&apos;t load swimmers. Check your connection and try again.</p>
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ marginTop: 12 }}
                    onClick={() => {
                      setRosterStatus("loading");
                      setRosterNonce((n) => n + 1);
                    }}
                  >
                    Try again
                  </button>
                </div>
              ) : roster.length === 0 ? (
                <div className="card">
                  <p className="muted">No swimmers on the roster yet.</p>
                </div>
              ) : (() => {
                const dayName = DAY_NAMES[selectedDate.getDay()];
                const classes = classesForDay(dayName, roster);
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
                                  "Cancel this class? Everyone is marked away."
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
                                  aria-pressed={entry?.status === "present"}
                                  onClick={() => markPresent(student.id)}
                                >
                                  Here
                                </button>
                                <button
                                  className={`status-btn${
                                    entry?.status === "not_present"
                                      ? " on-not_present"
                                      : ""
                                  }`}
                                  aria-pressed={entry?.status === "not_present"}
                                  onClick={() => markNotPresent(student.id)}
                                >
                                  Away
                                </button>
                              </div>
                              {(startMode || entry?.status !== "not_present") && (
                                <CoachSkills
                                  studentId={student.id}
                                  name={student.name}
                                  levelCode={levelOf(student)}
                                  stages={ticks[student.id] ?? new Map()}
                                  lessonsAtLevel={lessonsAtLevel(student.id)}
                                  levelStartKnown={!!levels[student.id]?.startedOn}
                                  note={notes[student.id] ?? ""}
                                  history={history[student.id] ?? []}
                                  lessonDates={markedDates[student.id] ?? []}
                                  lessonNotes={allNotes[student.id] ?? {}}
                                  today={startMode ? startingKey(student.id) : toDateKey(selectedDate)}
                                  parentEmail={parentEmails[student.id] ?? ""}
                                  onSetSkill={(skillId, stage) => setSkill(student.id, skillId, stage)}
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
