"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { STUDENTS, Student } from "./data";
import { supabase } from "../lib/supabase";
import { OWNER_EMAIL } from "../lib/auth";
import { levelName, toDateKey, longDate } from "../lib/display";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DOW_LABELS = ["S", "M", "T", "W", "T", "F", "S"];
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

  const [year, setYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<Date | null>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [selectedClassKey, setSelectedClassKey] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<Record<string, AttendanceEntry>>({});
  const [creditNotes, setCreditNotes] = useState<Record<string, string>>({});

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

  const goToPrevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [
    ...Array(firstDayOfMonth).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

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
        <div className="phone-header">
          <div>
            <div className="brand-kicker">Swim Sparks · Coach</div>
            <h2>Classes</h2>
          </div>
          <div className="header-actions">
            <a href="/admin/accounts" className="btn btn-outline btn-sm">
              Accounts
            </a>
            <button
              className="btn btn-outline btn-sm"
              onClick={async () => {
                await supabase.auth.signOut();
                router.replace("/login");
              }}
            >
              Log out
            </button>
          </div>
        </div>
        <div className="phone-body">
          <div className="card">
            <div className="cal-nav">
              <button onClick={goToPrevMonth} aria-label="Previous month">
                ‹
              </button>
              <div className="kicker" style={{ margin: 0 }}>
                {MONTH_NAMES[month]} {year}
              </div>
              <button onClick={goToNextMonth} aria-label="Next month">
                ›
              </button>
            </div>
            <div className="cal-grid" style={{ marginTop: "10px" }}>
              {DOW_LABELS.map((label, i) => (
                <div className="cal-dow" key={i}>
                  {label}
                </div>
              ))}
              {cells.map((day, i) => {
                if (day === null) {
                  return <div className="cal-cell empty" key={i} />;
                }
                const date = new Date(year, month, day);
                const hasClasses = CLASS_DAYS.has(DAY_NAMES[date.getDay()]);
                const now = new Date();
                const isToday =
                  now.getFullYear() === year &&
                  now.getMonth() === month &&
                  now.getDate() === day;
                const isSelected =
                  selectedDate !== null &&
                  selectedDate.getFullYear() === year &&
                  selectedDate.getMonth() === month &&
                  selectedDate.getDate() === day;

                return (
                  <div
                    key={i}
                    className={`cal-cell${isToday ? " today" : ""}${
                      isSelected ? " selected" : ""
                    }`}
                    onClick={() => selectDate(date)}
                  >
                    <span>{day}</span>
                    {hasClasses && <span className="dot" />}
                  </div>
                );
              })}
            </div>
          </div>
          {selectedDate && (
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
                    <div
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
                          {levelName(cls.level)} · {cls.location}
                        </div>
                      </div>
                      <div className="class-right">
                        <span
                          className={`class-progress${
                            marked === cls.students.length ? " done" : ""
                          }`}
                        >
                          {marked}/{cls.students.length}
                        </span>
                        <span className="chev" aria-hidden="true">
                          ›
                        </span>
                      </div>
                    </div>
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
                                  {levelName(student.level)}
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
                                  Present
                                </button>
                                <button
                                  className={`status-btn${
                                    entry?.status === "absent_no_show"
                                      ? " on-absent_no_show"
                                      : ""
                                  }`}
                                  onClick={() => markNotPresent(student.id)}
                                >
                                  Not Present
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
