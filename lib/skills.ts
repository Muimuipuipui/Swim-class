// Skills for every level, and roughly how many lessons each level takes.
//
// Stage 1 to Gold follow the SwimSafer 2.0 practical assessment (SportSG / ActiveSG
// instructor's manual), shortened into labels a parent can read.
// Foundation 1 to 5 are this school's own learn-to-swim steps before Stage 1.
//
// "lessons" is a rough guide for a child of about 6 to 10 having one lesson a week.
// SportSG plans each SwimSafer stage as about 12 hours of lessons; swim schools in
// Singapore report 12 to 25 weekly lessons per stage. Change any number here and
// the "on track" check updates everywhere.

import type { SceneKey } from "../app/components/SwimScene";

export type Skill = { id: string; label: string; scene: SceneKey };
export type Level = { code: string; lessons: number; skills: Skill[] };

function level(code: string, lessons: number, skills: [string, SceneKey][]): Level {
  return {
    code,
    lessons,
    skills: skills.map(([label, scene], i) => ({ id: `${code}-${i + 1}`, label, scene })),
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
  level("S1", 14, [
    ["Slide-in entry", "slide"],
    ["Open eyes underwater and find an object", "underwater"],
    ["Front float 5 seconds and stand", "frontFloat"],
    ["Back float and recover", "backFloat"],
    ["Glide on front", "glide"],
    ["Swim 5m on back", "swimBack"],
    ["Safe exit from the pool", "exit"],
    ["Signal and call for help", "wave"],
  ]),
  level("S2", 18, [
    ["Step-in entry", "enter"],
    ["Front and back float, 10 seconds each", "backFloat"],
    ["Scull or tread water, 30 seconds", "tread"],
    ["Pick up an object from chest-deep water", "underwater"],
    ["Swim 5m front and 5m back", "swimFront"],
    ["Feet-first surface dive", "dive"],
    ["Swim 25m non-stop", "swimFront"],
    ["Safe exit", "exit"],
  ]),
  level("S3", 22, [
    ["Stride or straddle entry into deep water", "jump"],
    ["Scull head-first on back, 5m", "swimBack"],
    ["Scull or tread water, 50 seconds", "tread"],
    ["Swim through hoops underwater, 2m", "dive"],
    ["25m survival backstroke", "swimBack"],
    ["25m breaststroke", "swimFront"],
    ["Put on a life jacket in the water and swim", "help"],
    ["Swim 50m non-stop", "swimFront"],
  ]),
  level("S4", 21, [
    ["Compact jump into deep water", "jump"],
    ["Forward somersault", "somersault"],
    ["Scull or tread water, 2 minutes", "tread"],
    ["Feet-first surface dive, hoops 2m", "dive"],
    ["100m using four strokes", "swimFront"],
    ["25m sidestroke", "swimFront"],
    ["10m dolphin kick", "kick"],
    ["Throw rescue", "throw"],
  ]),
  level("S5", 18, [
    ["Stride jump into deep water", "jump"],
    ["Backward somersault", "somersault"],
    ["Feet-first surface dive to 1.8m, hoops 3m", "dive"],
    ["50m front crawl in 1:30", "swimFront"],
    ["50m breaststroke in 1:50", "swimFront"],
    ["50m backstroke in 1:40", "swimBack"],
    ["15m butterfly", "swimFront"],
    ["200m in the set time", "swimFront"],
  ]),
  level("S6", 20, [
    ["Head-first surface dive to 1.8m, hoops 5m", "dive"],
    ["100m front crawl in 3:00", "swimFront"],
    ["100m breaststroke in 4:00", "swimFront"],
    ["100m backstroke in 3:20", "swimBack"],
    ["50m sidestroke and 50m survival backstroke", "swimBack"],
    ["Make a float from clothing", "help"],
    ["H.E.L.P. position, 1 minute", "help"],
    ["400m in the set time", "swimFront"],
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
