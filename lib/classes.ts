import type { Student } from "./roster";

// A class is every swimmer with the same type, time and place on the same day(s).
export type ClassSlot = { day: string; time: string; location: string; programme: string };

export const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const slotKey = (c: ClassSlot) => `${c.day}|${c.time}|${c.location}|${c.programme}`.toLowerCase();

// "5:45–6:45pm" -> minutes after midnight for the start, so classes list in time order.
export function startMinutes(time: string): number {
  const [start, end = ""] = time.split(/[–-]/);
  const match = /(\d{1,2}):(\d{2})\s*(am|pm)?/i.exec(start);
  if (!match) return 0;
  let hour = Number(match[1]) % 12;
  const suffix = (match[3] ?? (/pm/i.test(end) ? "pm" : "am")).toLowerCase();
  if (suffix === "pm") hour += 12;
  return hour * 60 + Number(match[2]);
}

const clock = (mins: number) => {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return { text: `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")}`, half: h < 12 ? "am" : "pm" };
};

// Start minutes + length -> "4:00–5:00pm" or "11:30am–12:30pm", the same style as the roster.
export function formatTime(start: number, length: number): string {
  const a = clock(start);
  const b = clock(start + length);
  return a.half === b.half ? `${a.text}–${b.text}${b.half}` : `${a.text}${a.half}–${b.text}${b.half}`;
}

// "Saturday/Sunday" -> "Sat/Sun"
export const shortDays = (day: string) =>
  day.split("/").map((d) => d.trim().slice(0, 3)).join("/");

// Every class in use, sorted by day then time, with who is in it.
export function classesInUse(students: Student[]): (ClassSlot & { key: string; names: string[] })[] {
  const map = new Map<string, ClassSlot & { key: string; names: string[] }>();
  for (const s of students) {
    if (!s.day || !s.time) continue;
    const slot = { day: s.day, time: s.time, location: s.location, programme: s.programme };
    const key = slotKey(slot);
    const found = map.get(key);
    if (found) found.names.push(s.name);
    else map.set(key, { ...slot, key, names: [s.name] });
  }
  const dayIndex = (d: string) => {
    const i = WEEK_DAYS.indexOf(d.split("/")[0].trim());
    return i < 0 ? 9 : i;
  };
  return [...map.values()].sort(
    (a, b) => dayIndex(a.day) - dayIndex(b.day) || startMinutes(a.time) - startMinutes(b.time),
  );
}
