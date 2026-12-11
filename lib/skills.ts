// Skills for every level, and roughly how many lessons each level takes.
//
// Stage 1 to Gold follow the official SwimSafer 2.0 assessment pages on
// swimsafer.com.sg, in the same order and grouped the same way (Swim, Sequence A, B).
// Each one plays the matching part of SwimSafer's own video for that stage
// (embedded from YouTube, start and end in seconds).
// Foundation 1 to 5 are this school's own learn-to-swim steps before Stage 1.
//
// "lessons" is a rough guide for a child of about 6 to 10 having one lesson a week.
// SportSG plans each SwimSafer stage as about 12 hours of lessons; swim schools in
// Singapore report 12 to 25 weekly lessons per stage. Change any number here and
// the "on track" check updates everywhere.

import type { SceneKey } from "../app/components/SwimScene";

export type Clip = { id: string; start: number; end: number };
export type Skill = { id: string; label: string; part?: string; scene?: SceneKey; clip?: Clip };
export type Level = { code: string; lessons: number; video?: string; skills: Skill[] };

// Foundation levels: our own steps, shown with a cartoon.
function level(code: string, lessons: number, skills: [string, SceneKey][]): Level {
  return {
    code,
    lessons,
    skills: skills.map(([label, scene], i) => ({ id: `${code}-${i + 1}`, label, scene })),
  };
}

// SwimSafer levels: [part, label, start second, end second] in the stage video.
function official(
  code: string,
  lessons: number,
  video: string,
  skills: [string, string, number, number][],
): Level {
  return {
    code,
    lessons,
    video,
    skills: skills.map(([part, label, start, end], i) => ({
      id: `${code}-${i + 1}`,
      label,
      part,
      clip: { id: video, start, end },
    })),
  };
}

export const LEVELS: Level[] = [
  level("F1", 8, [
    ["Happy to get in the pool", "enter"],
    ["Splash face with water", "bubbles"],
    ["Blow bubbles at the surface", "bubbles"],
    ["Walk across the shallow end", "enter"],
    ["Hold the wall and kick", "kick"],
  ]),
  level("F2", 8, [
    ["Blow bubbles with face in", "bubbles"],
    ["Put whole head under", "underwater"],
    ["Front float with support", "frontFloat"],
    ["Back float with support", "backFloat"],
    ["Kick with a float", "kick"],
  ]),
  level("F3", 8, [
    ["Front float on own, 3 seconds", "frontFloat"],
    ["Back float on own, 3 seconds", "backFloat"],
    ["Push and glide on front", "glide"],
    ["Stand up from a float", "frontFloat"],
    ["Climb out on own", "exit"],
  ]),
  level("F4", 8, [
    ["Glide and kick on front, 3m", "glide"],
    ["Glide and kick on back, 3m", "swimBack"],
    ["Roll from front to back", "roll"],
    ["Pick up a toy from chest-deep water", "underwater"],
    ["Jump in and turn to the wall", "jump"],
  ]),
  level("F5", 8, [
    ["Swim 5m on front", "swimFront"],
    ["Swim 5m on back", "swimBack"],
    ["Breathe while kicking", "kick"],
    ["Tread water with a float", "tread"],
    ["Slide in and return to the wall", "slide"],
  ]),
  // https://swimsafer.com.sg/swimsafer-stage-1/
  official("S1", 14, "YBcsmu8-P6I", [
    ["Sequence 1A", "Slide in to enter the water", 16, 23],
    ["Sequence 1A", "Head under with eyes open, blow bubbles and name an object on the pool floor", 23, 29],
    ["Sequence 1A", "Move 5m on the back", 29, 33],
    ["Sequence 1A", "Front float for 5 seconds, then stand up", 34, 38],
    ["Sequence 1A", "Back float for 5 seconds, then stand up", 38, 43],
    ["Sequence 1A", "Move 10m on the front", 43, 48],
    ["Sequence 1A", "Float on the back, signal distress and call for help", 48, 51],
    ["Sequence 1A", "Hold a float and float for 10 seconds", 51, 54],
    ["Sequence 1A", "Move with the float to the pool edge", 54, 61],
    ["Sequence 1A", "Climb out at the pool edge", 61, 65],
    ["Sequence 1B", "Put on a life jacket (help is allowed)", 66, 78],
    ["Sequence 1B", "Jump in wearing the life jacket and float for 30 seconds", 78, 84],
    ["Sequence 1B", "Climb out using the ladder", 84, 88],
  ]),
  // https://swimsafer.com.sg/swimsafer-stage-2/
  official("S2", 18, "XIpwCRPXADc", [
    ["Swim", "Swim 25m on the front", 24, 34],
    ["Swim", "Swim 15m on the back", 34, 39],
    ["Sequence 2A", "Step in to enter the water", 53, 58],
    ["Sequence 2A", "Front float for 10 seconds", 58, 62],
    ["Sequence 2A", "Swim 5m on the front, then roll onto the back", 62, 68],
    ["Sequence 2A", "Back float for 10 seconds", 68, 72],
    ["Sequence 2A", "Swim 5m on the back", 72, 77],
    ["Sequence 2A", "Scull, float or tread water for 30 seconds", 78, 84],
    ["Sequence 2A", "Pick up an object from chest-deep water", 84, 87],
    ["Sequence 2A", "Come up and climb out safely", 87, 93],
    ["Sequence 2B", "Swim 15m with any survival stroke, face clear of the water, then climb out", 99, 115],
    ["Sequence 2B", "Put on a life jacket and jump into water at least 1.4m deep", 115, 123],
    ["Sequence 2B", "Swim 25m wearing the life jacket, then climb out", 123, 130],
  ]),
  // https://swimsafer.com.sg/swimsafer-stage-3/
  official("S3", 22, "c50xBDe1lbs", [
    ["Swim", "Swim 50m non-stop: 25m backstroke, then 25m front crawl", 18, 27],
    ["Sequence 3A", "Stride or straddle jump into deep water", 36, 41],
    ["Sequence 3A", "Swim 25m survival backstroke, then 25m breaststroke", 42, 48],
    ["Sequence 3A", "Scull head-first on the back for 5m, then recover", 48, 52],
    ["Sequence 3A", "Scull, float or tread water for 50 seconds", 52, 56],
    ["Sequence 3A", "Swim 2m through hoops on the pool bottom", 60, 66],
    ["Sequence 3A", "Come up and climb out safely", 64, 68],
    ["Sequence 3B", "Swim 25m survival stroke to a life jacket, face clear of the water", 74, 81],
    ["Sequence 3B", "Put on the life jacket in the water", 80, 84],
    ["Sequence 3B", "Swim 50m wearing the life jacket, then climb out", 84, 92],
  ]),
  // https://swimsafer.com.sg/swimsafer-bronze/
  official("S4", 21, "4w-DYO88hVI", [
    ["Swim", "Swim 100m non-stop: backstroke, front crawl, survival backstroke, breaststroke (25m each)", 26, 42],
    ["Sequence A", "Compact jump into deep water and come up", 46, 50],
    ["Sequence A", "Forward somersault", 48, 52],
    ["Sequence A", "Scull, float or tread water for 2 minutes", 52, 56],
    ["Sequence A", "Feet-first surface dive in water at least 1.4m deep", 56, 59],
    ["Sequence A", "Swim 2m through hoops on the pool bottom", 58, 63],
    ["Sequence A", "Come up and climb out safely", 62, 66],
    ["Sequence B", "Swim slowly for 3 minutes, changing stroke every 15m", 70, 88],
    ["Sequence B", "Wave and call for help, then catch the float a rescuer throws", 88, 97],
    ["Sequence B", "Kick with the float to the pool edge and climb out", 96, 104],
  ]),
  // https://swimsafer.com.sg/swimsafer-silver/
  official("S5", 18, "fS_HoaPiYvs", [
    ["Swim", "50m front crawl within 1:30, with a crouch dive start", 20, 28],
    ["Swim", "50m breaststroke within 1:50", 28, 33],
    ["Swim", "50m backstroke within 1:40", 32, 36],
    ["Swim", "25m survival backstroke", 36, 38],
    ["Swim", "25m sidestroke", 38, 40],
    ["Swim", "Dolphin kick 10m on the front", 40, 44],
    ["Sequence", "Stride or straddle jump into deep water", 55, 60],
    ["Sequence", "Backward somersault", 60, 64],
    ["Sequence", "Feet-first surface dive to at least 1.8m", 64, 68],
    ["Sequence", "Swim 3m through hoops on the pool bottom and come up", 68, 74],
    ["Sequence", "Swim 45m fast, front crawl", 74, 78],
    ["Sequence", "Wave and call for help; a rescuer throws a life jacket", 78, 82],
    ["Sequence", "Put on the life jacket while treading water", 82, 92],
    ["Sequence", "Hold the H.E.L.P. position for 30 seconds", 92, 98],
    ["Sequence", "Swim 25m wearing the life jacket, then climb out", 98, 106],
  ]),
  // https://swimsafer.com.sg/swimsafer-gold/
  official("S6", 20, "raIAQiO5hbY", [
    ["Swim", "100m front crawl within 3:00, with a standing dive start", 26, 33],
    ["Swim", "100m breaststroke within 4:00", 33, 38],
    ["Swim", "100m backstroke within 3:20", 38, 44],
    ["Swim", "50m survival backstroke", 44, 50],
    ["Swim", "50m sidestroke", 50, 54],
    ["Swim", "15m butterfly", 54, 60],
    ["Sequence", "Compact jump into deep water", 71, 74],
    ["Sequence", "Head-first surface dive to at least 1.8m", 74, 78],
    ["Sequence", "Swim 5m through hoops on the pool bottom and come up", 78, 84],
    ["Sequence", "Swim 45m fast, front crawl", 84, 90],
    ["Sequence", "Swim 50m slowly with any survival stroke, face clear of the water", 90, 96],
    ["Sequence", "Take off long pants and make a float from them while treading water (within 5 minutes)", 96, 104],
    ["Sequence", "Hold the H.E.L.P. position with that float for 1 minute", 104, 108],
    ["Sequence", "Swim 25m with the float", 108, 114],
    ["Sequence", "Climb out", 112, 116],
  ]),
];

export function levelFor(code: string): Level | undefined {
  return LEVELS.find((l) => l.code === code.trim().toUpperCase());
}

export function nextLevel(code: string): Level | undefined {
  const i = LEVELS.findIndex((l) => l.code === code.trim().toUpperCase());
  return i >= 0 ? LEVELS[i + 1] : undefined;
}

export type Pace = "ahead" | "on_track" | "behind";

// Compares skills done with how far through the level's usual lessons the child is.
export function paceFor(level: Level, skillsDone: number, lessonsAtLevel: number): Pace {
  const total = level.skills.length;
  const expected = Math.round(total * Math.min(1, lessonsAtLevel / level.lessons));
  if (skillsDone >= total || skillsDone > expected + 1) return "ahead";
  if (skillsDone < expected - 1) return "behind";
  return "on_track";
}

export const PACE_LABEL: Record<Pace, string> = {
  ahead: "Ahead",
  on_track: "On track",
  behind: "Needs more time",
};

// How far along a skill is. Most skills take several lessons, so the coach moves
// each one through clear steps that can be seen in the pool (one tap each)
// instead of a plain done/not done or a gut-feel percentage.
// 0 means not started. Stored in skill_ticks.stage.
export const STAGES = ["Not started", "With help", "On own", "3 in a row", "Test standard"] as const;
export const STAGE_MEANING = [
  "Not tried yet",
  "Can do it with the coach's help or a float",
  "Can do it once without help",
  "Can do it without help 3 times in a row",
  "Does it the way the SwimSafer test asks",
] as const;
export const DONE = 4;

// The next step when the coach taps a skill: 0 → 1 → 2 → 3 → 4 → back to 0.
export function nextStage(stage: number): number {
  return stage >= DONE ? 0 : stage + 1;
}

// Skills grouped the way the SwimSafer pages list them (Swim, Sequence 1A, 1B…).
// Foundation skills have no groups, so they come back as one "Skills" group.
export function groupByPart(skills: Skill[]): { part: string; skills: Skill[] }[] {
  const groups: { part: string; skills: Skill[] }[] = [];
  for (const sk of skills) {
    const part = sk.part ?? "Skills";
    const last = groups[groups.length - 1];
    if (last && last.part === part) last.skills.push(sk);
    else groups.push({ part, skills: [sk] });
  }
  return groups;
}

// "2 done · 1 under way · 3 to go" for a list of skills.
export function stageSummary(skills: Skill[], stageOf: (id: string) => number): string {
  const done = skills.filter((s) => stageOf(s.id) === DONE).length;
  const going = skills.filter((s) => stageOf(s.id) > 0 && stageOf(s.id) < DONE).length;
  const left = skills.length - done - going;
  return [done && `${done} done`, going && `${going} under way`, left && `${left} to go`]
    .filter(Boolean)
    .join(" · ");
}

// One saved step for one skill on one lesson day (stage 0 = cleared).
export type SkillEvent = { skillId: string; date: string; stage: number };

// A lesson only changes that day. Earlier days stay in the list.
export type SkillChange = { skillId: string; date: string; from: number; to: number };

function eventsFor(events: SkillEvent[], skillId: string): SkillEvent[] {
  return events
    .filter((e) => e.skillId === skillId)
    .sort((a, b) => a.date.localeCompare(b.date));
}

// The step they were on before this lesson. 0 if this is the first time it was logged.
export function stageBefore(events: SkillEvent[], skillId: string, date: string): number {
  const prior = eventsFor(events, skillId).filter((e) => e.date < date);
  return prior.length ? prior[prior.length - 1].stage : 0;
}

// The step saved on this lesson, or null when the coach did not change it that day.
export function stageOn(events: SkillEvent[], skillId: string, date: string): number | null {
  const on = eventsFor(events, skillId).filter((e) => e.date === date);
  return on.length ? on[on.length - 1].stage : null;
}

export function changeOnDate(events: SkillEvent[], skillId: string, date: string): SkillChange | null {
  const to = stageOn(events, skillId, date);
  if (to === null) return null;
  return { skillId, date, from: stageBefore(events, skillId, date), to };
}

// Where the skill is now: the latest lesson, not whichever day was opened.
export function latestMark(events: SkillEvent[], skillId: string): { stage: number; date: string } | null {
  const list = eventsFor(events, skillId);
  if (!list.length) return null;
  const last = list[list.length - 1];
  return { stage: last.stage, date: last.date };
}

export function changeWord(from: number, to: number): "Moved up" | "Went back" | "Stayed the same" {
  if (to > from) return "Moved up";
  if (to < from) return "Went back";
  return "Stayed the same";
}

export function changePhrase(from: number, to: number): string {
  return `${STAGES[from] ?? "Not started"} → ${STAGES[to] ?? "Not started"}`;
}

// When each step was reached for one skill, oldest first, e.g.
// [{stage:1, date:"2026-11-28"}, {stage:2, date:"2026-12-05"}].
// If a skill was moved back, steps above the new one are dropped.
export function stepTimeline(events: SkillEvent[], skillId: string): { stage: number; date: string }[] {
  const reached = new Map<number, string>();
  for (const e of eventsFor(events, skillId)) {
    for (const s of [...reached.keys()]) if (s > e.stage) reached.delete(s);
    if (e.stage > 0 && !reached.has(e.stage)) reached.set(e.stage, e.date);
  }
  return [...reached.entries()].sort((a, b) => a[0] - b[0]).map(([stage, date]) => ({ stage, date }));
}
