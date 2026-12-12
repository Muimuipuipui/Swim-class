"use client";

// Everything the coach screens share: sign-in check, the roster, skills, notes and
// attendance for one lesson day, and the actions that save them. The Today page and
// the swimmer page both use this, so a tap saves the same way on either.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { isOwnerEmail } from "../../lib/auth";
import { toDateKey, fromDateKey, recentHistoryStart } from "../../lib/display";
import { LESSON_NOTE_MAX_LENGTH } from "../../lib/notes";
import { loadStudents, type Student } from "../../lib/roster";
import { DONE, latestMark, stageBefore, type SkillEvent } from "../../lib/skills";

export const DAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

export type AttendanceStatus = "present" | "not_present";

type AttendanceEntry = {
  status?: AttendanceStatus;
};

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// The lesson day from the address (?date=YYYY-MM-DD), so Back keeps the same day.
export function dateFromKey(key: string | null | undefined): Date {
  if (key && /^\d{4}-\d{2}-\d{2}$/.test(key)) return fromDateKey(key);
  return startOfDay(new Date());
}

export function useCoachData(initialDate?: Date) {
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

  const [selectedDate, setSelectedDate] = useState<Date>(() => initialDate ?? startOfDay(new Date()));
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

  return {
    authChecked,
    selectedDate,
    setSelectedDate,
    attendance,
    saveError,
    setSaveError,
    // Swimmers still having lessons; everyone includes the ones who stopped.
    roster: roster.filter((s) => !s.stoppedOn),
    everyone: roster,
    reloadRoster: () => setRosterNonce((n) => n + 1),
    rosterStatus,
    retryRoster: () => {
      setRosterStatus("loading");
      setRosterNonce((n) => n + 1);
    },
    levels,
    parentEmails,
    ticks,
    markedDates,
    presentDates,
    notes,
    history,
    allNotes,
    startMode,
    setStartMode,
    levelOf,
    lessonsAtLevel,
    startingKey,
    setSkill,
    saveNote,
    moveUp,
    markPresent,
    markNotPresent,
    markAllPresent,
    cancelClass,
  };
}
