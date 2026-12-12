"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import CoachNav from "../components/CoachNav";
import { loadStudents, type Student } from "../../lib/roster";
import { supabase } from "../../lib/supabase";
import { isOwnerEmail } from "../../lib/auth";
import { levelName, toDateKey, fromDateKey } from "../../lib/display";

type Status = "present" | "not_present";

const WEEKS_SHOWN = 6;
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
// Weeks run Monday to Sunday.
function mondayOf(d: Date) {
  return addDays(d, -((d.getDay() + 6) % 7));
}
function dayNum(d: Date) {
  return d.toLocaleDateString("en-SG", { day: "numeric", month: "short" });
}

// The days a student has class, e.g. "Saturday/Sunday" -> [6, 0].
function classDays(day: string) {
  return day
    .split("/")
    .map((d) => DAY_NAMES.indexOf(d.trim()))
    .filter((d) => d >= 0);
}

// Tap order: not marked -> Here -> Away -> not marked.
function nextStatus(s: Status | undefined): Status | undefined {
  if (!s) return "present";
  if (s === "present") return "not_present";
  return undefined;
}

// One grid for the coach: students down the side, weeks across, one tap per lesson.
export default function AttendancePage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [rosterStatus, setRosterStatus] = useState<"loading" | "ready" | "error">("loading");
  const [rosterNonce, setRosterNonce] = useState(0);
  // date key -> status, per student
  const [marks, setMarks] = useState<Record<string, Record<string, Status>>>({});
  const [loadedRange, setLoadedRange] = useState("");
  const [error, setError] = useState<string | null>(null);
  const today = useMemo(() => startOfDay(new Date()), []);
  // Monday of the right-most (newest) week shown.
  const [lastMonday, setLastMonday] = useState(() => mondayOf(startOfDay(new Date())));

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user || !isOwnerEmail(data.user.email)) {
        router.replace("/login");
        return;
      }
      setAuthChecked(true);
    });
  }, [router]);

  const range = useMemo(() => {
    const start = addDays(lastMonday, -(WEEKS_SHOWN - 1) * 7);
    return { start: toDateKey(start), end: toDateKey(addDays(lastMonday, 6)) };
  }, [lastMonday]);

  const rangeKey = `${range.start}:${range.end}`;
  const marksReady = loadedRange === rangeKey;

  // Only the weeks on screen. Paging loads that window again.
  const fetchMarks = useCallback(async () => {
    const key = `${range.start}:${range.end}`;
    const { data, error: loadError } = await supabase
      .from("attendance")
      .select("student_id, date, status")
      .gte("date", range.start)
      .lte("date", range.end);
    if (loadError) return { key, marks: null };
    const next: Record<string, Record<string, Status>> = {};
    for (const row of data ?? []) {
      (next[row.student_id] ??= {})[row.date] = row.status as Status;
    }
    return { key, marks: next };
  }, [range.end, range.start]);

  const applyMarks = useCallback((result: { key: string; marks: Record<string, Record<string, Status>> | null } | null) => {
    if (!result?.marks) {
      setError("Couldn't load attendance. Check your connection and refresh.");
      return;
    }
    setMarks(result.marks);
    setLoadedRange(result.key);
  }, []);

  useEffect(() => {
    if (!authChecked) return;
    let cancelled = false;
    loadStudents().then((result) => {
      if (cancelled) return;
      if ("error" in result) {
        setRosterStatus("error");
        return;
      }
      setStudents(result.students.filter((s) => !s.stoppedOn));
      setRosterStatus("ready");
    });
    return () => {
      cancelled = true;
    };
  }, [authChecked, rosterNonce]);

  useEffect(() => {
    if (!authChecked) return;
    let cancelled = false;
    fetchMarks().then((result) => {
      if (!cancelled) applyMarks(result);
    });
    return () => {
      cancelled = true;
    };
  }, [authChecked, fetchMarks, applyMarks]);

  const weeks = useMemo(
    () =>
      Array.from({ length: WEEKS_SHOWN }, (_, i) => addDays(lastMonday, (i - (WEEKS_SHOWN - 1)) * 7)),
    [lastMonday]
  );

  // If every student has class on the same single day, label columns with that date.
  const sharedDay = useMemo(() => {
    const all = new Set(students.flatMap((s) => classDays(s.day)));
    return all.size === 1 ? [...all][0] : null;
  }, [students]);

  // Lesson dates for one student in one week: their class days, plus any day already marked.
  const lessonDates = (studentId: string, day: string, monday: Date) => {
    const keys = new Set<string>();
    for (const d of classDays(day)) keys.add(toDateKey(addDays(monday, (d + 6) % 7)));
    const sunday = toDateKey(addDays(monday, 6));
    const mondayKey = toDateKey(monday);
    for (const key of Object.keys(marks[studentId] ?? {})) {
      if (key >= mondayKey && key <= sunday) keys.add(key);
    }
    return [...keys].sort();
  };

  const tap = async (studentId: string, dateKey: string) => {
    const before = marks[studentId]?.[dateKey];
    const after = nextStatus(before);
    setMarks((prev) => {
      const row = { ...(prev[studentId] ?? {}) };
      if (after) row[dateKey] = after;
      else delete row[dateKey];
      return { ...prev, [studentId]: row };
    });
    const saved = after
      ? await supabase
          .from("attendance")
          .upsert(
            { student_id: studentId, date: dateKey, status: after, gave_credit: false },
            { onConflict: "student_id,date" }
          )
          .select("student_id")
      : await supabase.from("attendance").delete().match({ student_id: studentId, date: dateKey }).select("student_id");
    const missed = Boolean(saved.error) || (Boolean(after) && (saved.data?.length ?? 0) === 0);
    if (missed) {
      setError("That change didn't save. Showing what's stored.");
      fetchMarks().then(applyMarks);
    }
  };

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

  const thisMonday = mondayOf(today);
  const atNow = toDateKey(lastMonday) === toDateKey(thisMonday);

  return (
    <div className="stage">
      <div className="phone">
        <div className="phone-header">
          <div>
            <h2>Attendance</h2>
            <div className="sub">Tap a box: Here, then Away, then clear.</div>
          </div>
        </div>
        <div className="phone-body">
          <div className="week-nav">
            <button
              className="round-btn"
              onClick={() => setLastMonday(addDays(lastMonday, -7 * WEEKS_SHOWN))}
              aria-label="Earlier weeks"
            >
              ‹
            </button>
            <div className="label">
              {dayNum(weeks[0])} – {dayNum(addDays(weeks[WEEKS_SHOWN - 1], 6))}
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              {!atNow && (
                <button className="today-btn" onClick={() => setLastMonday(thisMonday)}>
                  Now
                </button>
              )}
              <button
                className="round-btn"
                onClick={() => setLastMonday(addDays(lastMonday, 7 * WEEKS_SHOWN))}
                aria-label="Later weeks"
                disabled={atNow}
              >
                ›
              </button>
            </div>
          </div>

          {error && <div className="acct-notice error">{error}</div>}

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
          ) : students.length === 0 ? (
            <div className="card">
              <p className="muted">No swimmers on the roster yet.</p>
            </div>
          ) : (
          <div className="card att-card">
            <table className="att-grid">
              <thead>
                <tr>
                  <th className="att-name-col" scope="col">
                    <span className="sr-only">Student</span>
                  </th>
                  {weeks.map((monday) => {
                    const shown = sharedDay === null ? monday : addDays(monday, (sharedDay + 6) % 7);
                    const isNow = toDateKey(monday) === toDateKey(thisMonday);
                    return (
                      <th key={toDateKey(monday)} scope="col" className={isNow ? "now" : undefined}>
                        <span className="att-dow">
                          {sharedDay === null ? "Wk" : DAY_NAMES[sharedDay].slice(0, 3)}
                        </span>
                        <span className="att-date">{shown.getDate()}</span>
                        <span className="att-mon">
                          {shown.toLocaleDateString("en-SG", { month: "short" })}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const all = Object.values(marks[s.id] ?? {});
                  const here = all.filter((v) => v === "present").length;
                  const away = all.length - here;
                  return (
                    <tr key={s.id}>
                      <th scope="row" className="att-name-col">
                        <span className="att-name">{s.name}</span>
                        <span className="att-meta">{levelName(s.level)}</span>
                        {marksReady && (
                          <span className="att-meta">
                            {here} here · {away} away
                          </span>
                        )}
                      </th>
                      {weeks.map((monday) => (
                        <td key={toDateKey(monday)}>
                          <div className="att-cell">
                            {lessonDates(s.id, s.day, monday).map((key) => {
                              const st = marks[s.id]?.[key];
                              const date = fromDateKey(key);
                              const future = date > today;
                              const label = st === "present" ? "Here" : st === "not_present" ? "Away" : "Not marked";
                              return (
                                <button
                                  key={key}
                                  className={`att-btn${st ? ` ${st === "present" ? "here" : "away"}` : ""}${
                                    future ? " future" : ""
                                  }`}
                                  onClick={() => tap(s.id, key)}
                                  aria-label={`${s.name}, ${date.toLocaleDateString("en-SG", {
                                    weekday: "long",
                                    day: "numeric",
                                    month: "long",
                                  })}: ${label}. Tap to change.`}
                                  title={`${dayNum(date)}: ${label}`}
                                >
                                  {st === "present" ? "✓" : st === "not_present" ? "✕" : ""}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}

          {rosterStatus === "ready" && students.length > 0 && (
          <div className="att-legend">
            <span><i className="att-btn here">✓</i> Here</span>
            <span><i className="att-btn away">✕</i> Away</span>
            <span><i className="att-btn" /> Not marked</span>
          </div>
          )}
        </div>
        <CoachNav />
      </div>
    </div>
  );
}
