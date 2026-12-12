import { supabase } from "./supabase";

export type Student = {
  id: string;
  name: string;
  programme: string;
  day: string;
  time: string;
  level: string;
  location: string;
  email: string | null;
  levelStartedOn: string | null;
  // Set when lessons stopped (YYYY-MM-DD). Hidden from Today and Students, history kept.
  stoppedOn: string | null;
};

type StudentRow = {
  id: string | number;
  name: string | null;
  programme: string | null;
  day: string | null;
  time: string | null;
  level: string | null;
  location: string | null;
  email: string | null;
  level_started_on?: string | null;
  stopped_on?: string | null;
};

function toStudent(row: StudentRow): Student {
  return {
    id: String(row.id),
    name: row.name ?? "",
    programme: row.programme ?? "",
    day: row.day ?? "",
    time: row.time ?? "",
    level: row.level ?? "",
    location: row.location ?? "",
    email: row.email ?? null,
    levelStartedOn: row.level_started_on ?? null,
    stoppedOn: row.stopped_on ?? null,
  };
}

// One roster read for the coach and attendance pages.
export async function loadStudents(): Promise<{ students: Student[] } | { error: string }> {
  // Newest columns first; fall back for a database that doesn't have them yet.
  const columns = [
    "id, name, programme, day, time, level, location, email, level_started_on, stopped_on",
    "id, name, programme, day, time, level, location, email, level_started_on",
    "id, name, programme, day, time, level, location, email",
  ];
  for (const cols of columns) {
    const result = await supabase.from("students").select(cols).order("name");
    if (!result.error && result.data) {
      return { students: (result.data as unknown as StudentRow[]).map(toStudent) };
    }
  }
  return { error: "Couldn't load swimmers. Check your connection and try again." };
}

// Swimmers still having lessons.
export const active = (s: Student) => !s.stoppedOn;
