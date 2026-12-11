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
    ["Sequence 1A", "Slide in to enter the water", 20, 24],
    ["Sequence 1A", "Head under with eyes open, blow bubbles and name an object on the pool floor", 23, 29],
    ["Sequence 1A", "Move 5m on the back", 28, 32],
    ["Sequence 1A", "Front float for 5 seconds, then stand up", 31, 38],
    ["Sequence 1A", "Back float for 5 seconds, then stand up", 38, 45],
    ["Sequence 1A", "Move 10m on the front", 44, 48],
    ["Sequence 1A", "Float on the back, signal distress and call for help", 47, 51],
    ["Sequence 1A", "Hold a float and float for 10 seconds", 50, 57],
    ["Sequence 1A", "Move with the float to the pool edge", 56, 63],
    ["Sequence 1A", "Climb out at the pool edge", 62, 68],
    ["Sequence 1B", "Put on a life jacket (help is allowed)", 74, 78],
    ["Sequence 1B", "Jump in wearing the life jacket and float for 30 seconds", 77, 84],
    ["Sequence 1B", "Climb out using the ladder", 83, 89],
  ]),
  // https://swimsafer.com.sg/swimsafer-stage-2/
  official("S2", 18, "XIpwCRPXADc", [
    ["Swim", "Swim 25m on the front", 29, 35],
    ["Swim", "Swim 15m on the back", 34, 41],
    ["Sequence 2A", "Step in to enter the water", 53, 58],
    ["Sequence 2A", "Front float for 10 seconds", 57, 62],
    ["Sequence 2A", "Swim 5m on the front, then roll onto the back", 61, 66],
    ["Sequence 2A", "Back float for 10 seconds", 65, 72],
    ["Sequence 2A", "Swim 5m on the back", 70, 78],
    ["Sequence 2A", "Scull, float or tread water for 30 seconds", 77, 83],
    ["Sequence 2A", "Pick up an object from chest-deep water", 83, 88],
    ["Sequence 2A", "Come up and climb out safely", 87, 92],
    ["Sequence 2B", "Swim 15m with any survival stroke, face clear of the water, then climb out", 97, 111],
    ["Sequence 2B", "Put on a life jacket and jump into water at least 1.4m deep", 111, 118],
    ["Sequence 2B", "Swim 25m wearing the life jacket, then climb out", 117, 126],
  ]),
  // https://swimsafer.com.sg/swimsafer-stage-3/
  official("S3", 22, "c50xBDe1lbs", [
    ["Swim", "Swim 50m non-stop: 25m backstroke, then 25m front crawl", 18, 28],
    ["Sequence 3A", "Stride or straddle jump into deep water", 33, 40],
    ["Sequence 3A", "Swim 25m survival backstroke, then 25m breaststroke", 40, 47],
    ["Sequence 3A", "Scull head-first on the back for 5m, then recover", 47, 51],
    ["Sequence 3A", "Scull, float or tread water for 50 seconds", 51, 56],
    ["Sequence 3A", "Swim 2m through hoops on the pool bottom", 57, 63],
    ["Sequence 3A", "Come up and climb out safely", 62, 66],
    ["Sequence 3B", "Swim 25m survival stroke to a life jacket, face clear of the water", 71, 77],
    ["Sequence 3B", "Put on the life jacket in the water", 76, 80],
    ["Sequence 3B", "Swim 50m wearing the life jacket, then climb out", 79, 88],
  ]),
  // https://swimsafer.com.sg/swimsafer-bronze/
  official("S4", 21, "4w-DYO88hVI", [
    ["Swim", "Swim 100m non-stop: backstroke, front crawl, survival backstroke, breaststroke (25m each)", 22, 43],
    ["Sequence A", "Compact jump into deep water and come up", 44, 48],
    ["Sequence A", "Forward somersault", 46, 51],
    ["Sequence A", "Scull, float or tread water for 2 minutes", 51, 55],
    ["Sequence A", "Feet-first surface dive in water at least 1.4m deep", 55, 59],
    ["Sequence A", "Swim 2m through hoops on the pool bottom", 58, 63],
    ["Sequence A", "Come up and climb out safely", 62, 66],
    ["Sequence B", "Swim slowly for 3 minutes, changing stroke every 15m", 67, 85],
    ["Sequence B", "Wave and call for help, then catch the float a rescuer throws", 84, 92],
    ["Sequence B", "Kick with the float to the pool edge and climb out", 91, 98],
  ]),
  // https://swimsafer.com.sg/swimsafer-silver/
  official("S5", 18, "fS_HoaPiYvs", [
    ["Swim", "50m front crawl within 1:30, with a crouch dive start", 19, 27],
    ["Swim", "50m breaststroke within 1:50", 26, 31],
    ["Swim", "50m backstroke within 1:40", 30, 35],
    ["Swim", "25m survival backstroke", 34, 37],
    ["Swim", "25m sidestroke", 36, 39],
    ["Swim", "Dolphin kick 10m on the front", 38, 43],
    ["Sequence", "Stride or straddle jump into deep water", 53, 57],
    ["Sequence", "Backward somersault", 56, 61],
    ["Sequence", "Feet-first surface dive to at least 1.8m", 60, 65],
    ["Sequence", "Swim 3m through hoops on the pool bottom and come up", 64, 71],
    ["Sequence", "Swim 45m fast, front crawl", 71, 77],
    ["Sequence", "Wave and call for help; a rescuer throws a life jacket", 76, 81],
    ["Sequence", "Put on the life jacket while treading water", 80, 87],
    ["Sequence", "Hold the H.E.L.P. position for 30 seconds", 87, 94],
    ["Sequence", "Swim 25m wearing the life jacket, then climb out", 94, 104],
  ]),
  // https://swimsafer.com.sg/swimsafer-gold/
  official("S6", 20, "raIAQiO5hbY", [
    ["Swim", "100m front crawl within 3:00, with a standing dive start", 27, 34],
    ["Swim", "100m breaststroke within 4:00", 33, 38],
    ["Swim", "100m backstroke within 3:20", 38, 42],
    ["Swim", "50m survival backstroke", 41, 49],
    ["Swim", "50m sidestroke", 49, 53],
    ["Swim", "15m butterfly", 53, 58],
    ["Sequence", "Compact jump into deep water", 66, 70],
    ["Sequence", "Head-first surface dive to at least 1.8m", 69, 74],
    ["Sequence", "Swim 5m through hoops on the pool bottom and come up", 73, 78],
    ["Sequence", "Swim 45m fast, front crawl", 77, 85],
    ["Sequence", "Swim 50m slowly with any survival stroke, face clear of the water", 85, 90],
    ["Sequence", "Take off long pants and make a float from them while treading water (within 5 minutes)", 89, 98],
    ["Sequence", "Hold the H.E.L.P. position with that float for 1 minute", 97, 102],
    ["Sequence", "Swim 25m with the float", 101, 106],
    ["Sequence", "Climb out", 105, 110],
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
