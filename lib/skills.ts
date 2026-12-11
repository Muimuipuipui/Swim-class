// Skills for every level, and roughly how many lessons each level takes.
//
// Stage 1 to Gold follow the SwimSafer 2.0 practical assessment (SportSG / ActiveSG
// instructor's manual), shortened into labels a parent can read.
// Foundation 1 to 5 are Swim Sparks' own learn-to-swim steps before Stage 1.
//
// "lessons" is a rough guide for a child of about 6 to 10 having one lesson a week.
// SportSG plans each SwimSafer stage as about 12 hours of lessons; swim schools in
// Singapore report 12 to 25 weekly lessons per stage. Change any number here and
// the "on track" check updates everywhere.

export type Skill = { id: string; label: string };
export type Level = { code: string; lessons: number; skills: Skill[] };

function level(code: string, lessons: number, labels: string[]): Level {
  return {
    code,
    lessons,
    skills: labels.map((label, i) => ({ id: `${code}-${i + 1}`, label })),
  };
}

export const LEVELS: Level[] = [
  level("F1", 8, [
    "Happy to get in the pool",
    "Splash face with water",
    "Blow bubbles at the surface",
    "Walk across the shallow end",
    "Hold the wall and kick",
  ]),
  level("F2", 8, [
    "Blow bubbles with face in",
    "Put whole head under",
    "Front float with support",
    "Back float with support",
    "Kick with a float",
  ]),
  level("F3", 8, [
    "Front float on own, 3 seconds",
    "Back float on own, 3 seconds",
    "Push and glide on front",
    "Stand up from a float",
    "Climb out on own",
  ]),
  level("F4", 8, [
    "Glide and kick on front, 3m",
    "Glide and kick on back, 3m",
    "Roll from front to back",
    "Pick up a toy from chest-deep water",
    "Jump in and turn to the wall",
  ]),
  level("F5", 8, [
    "Swim 5m on front",
    "Swim 5m on back",
    "Breathe while kicking",
    "Tread water with a float",
    "Slide in and return to the wall",
  ]),
  level("S1", 14, [
    "Slide-in entry",
    "Open eyes underwater and find an object",
    "Front float 5 seconds and stand",
    "Back float and recover",
    "Glide on front",
    "Swim 5m on back",
    "Safe exit from the pool",
    "Signal and call for help",
  ]),
  level("S2", 18, [
    "Step-in entry",
    "Front and back float, 10 seconds each",
    "Scull or tread water, 30 seconds",
    "Pick up an object from chest-deep water",
    "Swim 5m front and 5m back",
    "Feet-first surface dive",
    "Swim 25m non-stop",
    "Safe exit",
  ]),
  level("S3", 22, [
    "Stride or straddle entry into deep water",
    "Scull head-first on back, 5m",
    "Scull or tread water, 50 seconds",
    "Swim through hoops underwater, 2m",
    "25m survival backstroke",
    "25m breaststroke",
    "Put on a life jacket in the water and swim",
    "Swim 50m non-stop",
  ]),
  level("S4", 21, [
    "Compact jump into deep water",
    "Forward somersault",
    "Scull or tread water, 2 minutes",
    "Feet-first surface dive, hoops 2m",
    "100m using four strokes",
    "25m sidestroke",
    "10m dolphin kick",
    "Throw rescue",
  ]),
  level("S5", 18, [
    "Stride jump into deep water",
    "Backward somersault",
    "Feet-first surface dive to 1.8m, hoops 3m",
    "50m front crawl in 1:30",
    "50m breaststroke in 1:50",
    "50m backstroke in 1:40",
    "15m butterfly",
    "200m in the set time",
  ]),
  level("S6", 20, [
    "Head-first surface dive to 1.8m, hoops 5m",
    "100m front crawl in 3:00",
    "100m breaststroke in 4:00",
    "100m backstroke in 3:20",
    "50m sidestroke and 50m survival backstroke",
    "Make a float from clothing",
    "H.E.L.P. position, 1 minute",
    "400m in the set time",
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
