"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import CoachNav from "../components/CoachNav";
import { STUDENTS } from "../data";
import { supabase } from "../../lib/supabase";
import { OWNER_EMAIL } from "../../lib/auth";
import { levelName, toDateKey, fromDateKey } from "../../lib/display";

type Status = "present" | "absent_no_show";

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
  if (s === "present") return "absent_no_show";
  return undefined;
}

// One grid for the coach: students down the side, weeks across, one tap per lesson.
export default function AttendancePage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  // date key -> status, per student
  const [marks, setMarks] = useState<Record<string, Record<string, Status>>>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = useMemo(() => startOfDay(new Date()), []);
  // Monday of the right-most (newest) week shown.
  const [lastMonday, setLastMonday] = useState(() => mondayOf(startOfDay(new Date())));

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user || data.user.email !== OWNER_EMAIL) {
        router.replace("/login");
        return;
      }
      setAuthChecked(true);
    });
  }, [router]);

  // Reads every attendance row and hands back date -> status per student.
  const fetchMarks = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from("attendance")
      .select("student_id, date, status");
    if (loadError) return null;
    const next: Record<string, Record<string, Status>> = {};
    for (const row of data ?? []) {
      (next[row.student_id] ??= {})[row.date] = row.status as Status;
    }
    return next;
  }, []);

  const applyMarks = useCallback((next: Record<string, Record<string, Status>> | null) => {
    if (!next) {
      setError("Couldn't load attendance. Check your connection and refresh.");
      return;
    }
    setMarks(next);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!authChecked) return;
    fetchMarks().then(applyMarks);
  }, [authChecked, fetchMarks, applyMarks]);

  const weeks = useMemo(
    () =>
      Array.from({ length: WEEKS_SHOWN }, (_, i) => addDays(lastMonday, (i - (WEEKS_SHOWN - 1)) * 7)),
    [lastMonday]
  );

  // If every student has class on the same single day, label columns with that date.
  const sharedDay = useMemo(() => {
    const all = new Set(STUDENTS.flatMap((s) => classDays(s.day)));
    return all.size === 1 ? [...all][0] : null;
  }, []);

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
    const { error: saveError } = after
      ? await supabase
          .from("attendance")
          .upsert(
            { student_id: studentId, date: dateKey, status: after, gave_credit: false },
            { onConflict: "student_id,date" }
          )
      : await supabase.from("attendance").delete().match({ student_id: studentId, date: dateKey });
    if (saveError) {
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
        <CoachNav />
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
                {STUDENTS.map((s) => {
                  const all = Object.values(marks[s.id] ?? {});
                  const here = all.filter((v) => v === "present").length;
                  const away = all.length - here;
                  return (
                    <tr key={s.id}>
                      <th scope="row" className="att-name-col">
                        <span className="att-name">{s.name}</span>
                        <span className="att-meta">{levelName(s.level)}</span>
                        {loaded && (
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
                              const label = st === "present" ? "Here" : st === "absent_no_show" ? "Away" : "Not marked";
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
                                  {st === "present" ? "✓" : st === "absent_no_show" ? "✕" : ""}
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

          <div className="att-legend">
            <span><i className="att-btn here">✓</i> Here</span>
            <span><i className="att-btn away">✕</i> Away</span>
            <span><i className="att-btn" /> Not marked</span>
          </div>
        </div>
      </div>
    </div>
  );
}
