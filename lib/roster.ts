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
  };
}

// One roster read for the coach and attendance pages. Falls back if
// level_started_on has not been added yet.
export async function loadStudents(): Promise<{ students: Student[] } | { error: string }> {
  const full = await supabase
    .from("students")
    .select("id, name, programme, day, time, level, location, email, level_started_on")
    .order("name");

  const result = full.error
    ? await supabase
        .from("students")
        .select("id, name, programme, day, time, level, location, email")
        .order("name")
    : full;

  if (result.error || !result.data) {
    return { error: "Couldn't load swimmers. Check your connection and try again." };
  }

  return { students: (result.data as StudentRow[]).map(toStudent) };
}
