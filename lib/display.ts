// Small helpers that turn stored codes and dates into words parents understand.

const LEVEL_PREFIXES: Record<string, string> = {
  F: "Foundation",
  S: "Stage",
};

// Codes past Stage 3 are the SwimSafer awards.
const AWARD_LEVELS: Record<string, string> = {
  S4: "Bronze",
  S5: "Silver",
  S6: "Gold",
};

// "F2" -> "Foundation 2", "S1" -> "Stage 1", "S5" -> "Silver". Anything else is shown as stored.
export function levelName(code: string): string {
  const award = AWARD_LEVELS[code.trim().toUpperCase()];
  if (award) return award;
  const match = /^([A-Za-z])\s*(\d+)$/.exec(code.trim());
  if (!match) return code;
  const prefix = LEVEL_PREFIXES[match[1].toUpperCase()];
  return prefix ? `${prefix} ${match[2]}` : code;
}

const DAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

// Next date (today included) that falls on one of the given days, e.g. "Saturday" or "Saturday/Sunday".
export function nextLessonDate(dayField: string, from: Date = new Date()): Date | null {
  const days = dayField
    .split("/")
    .map((d) => DAY_NAMES.indexOf(d.trim()))
    .filter((d) => d >= 0);
  if (days.length === 0) return null;
  for (let offset = 0; offset < 7; offset++) {
    const candidate = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
    if (days.includes(candidate.getDay())) return candidate;
  }
  return null;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Coach lesson history, notes, and present-day counts load this far back.
// Long enough for a level's lessons and timelines, without reading every past row.
export const RECENT_HISTORY_MONTHS = 24;

export function recentHistoryStart(from: Date = new Date()): string {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  start.setMonth(start.getMonth() - RECENT_HISTORY_MONTHS);
  return toDateKey(start);
}

export function fromDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function shortDate(date: Date): string {
  return date.toLocaleDateString("en-SG", { weekday: "short", day: "numeric", month: "short" });
}

export function longDate(date: Date): string {
  return date.toLocaleDateString("en-SG", { weekday: "long", day: "numeric", month: "long" });
}
