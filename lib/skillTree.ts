// The skill tree parents see: every skill from Foundation 1 to Gold sorted into four
// paths, so a parent can follow one path (say Floating) and see how the skill their
// child is learning now leads to the next one, level after level.
//
// To move a skill to another path, change its letter in PATHS_BY_LEVEL below.
// Letters, in the same order as the skills in lib/skills.ts:
//   b = Breathing & underwater   f = Floating & treading
//   s = Strokes & kicking        x = Safety (getting in and out, life jackets, help)

import { DONE, LEVELS, type Level, type Skill } from "./skills";

export type PathKey = "breath" | "float" | "strokes" | "safety";

export const PATHS: { key: PathKey; label: string; emoji: string }[] = [
  { key: "float", label: "Floating", emoji: "🛟" },
  { key: "breath", label: "Breathing", emoji: "🫧" },
  { key: "strokes", label: "Strokes", emoji: "🏊" },
  { key: "safety", label: "Safety", emoji: "🦺" },
];

const LETTER: Record<string, PathKey> = { b: "breath", f: "float", s: "strokes", x: "safety" };

const PATHS_BY_LEVEL: Record<string, string> = {
  // Bubbles, face in, kick with float, kick with face in, confidence games
  F1: "bbsbx",
  // Rocket kicks, front float, back float, jumping in
  F2: "sffx",
  // Rocket kicks with breathing, tread water, front-to-back roll, jump in + tread + kick back
  F3: "sffx",
  F4: "s",
  F5: "s",
  // Slide in, head under, 5m back, front float, back float, 10m front, signal for help,
  // hold a float, float to edge, climb out, life jacket on, jump in with it, ladder
  S1: "xbsffsxfxxxxx",
  // 25m front, 15m back, step in, front float, swim + roll, back float, 5m back,
  // scull 30s, pick up object, climb out, survival stroke 15m, life jacket jump, 25m in it
  S2: "ssxfffsfbxsxx",
  // 50m, stride jump, survival back + breast, scull head-first, scull 50s, hoops,
  // climb out, survival stroke to life jacket, put it on, 50m in it
  S3: "sxsffbxxxx",
  // 100m, compact jump, forward somersault, scull 2 min, surface dive, hoops, climb out,
  // slow swim 3 min, call for help + catch float, kick to edge
  S4: "sxbfbbxsxx",
  // Six strokes, stride jump, backward somersault, surface dive, hoops, 45m fast,
  // call for help, life jacket while treading, H.E.L.P., 25m in life jacket
  S5: "ssssssxbbbsxxfx",
  // Six strokes, compact jump, head-first dive, hoops, 45m fast, 50m survival stroke,
  // pants float, H.E.L.P., 25m with float, climb out
  S6: "ssssssxbbssxfxx",
};

export function pathOf(skill: Skill, level: Level): PathKey {
  const i = level.skills.indexOf(skill);
  return LETTER[PATHS_BY_LEVEL[level.code]?.[i] ?? ""] ?? "safety";
}

// passed: done (or from a level already finished)
// learning: the coach has started it
// next: open to learn now (the skill before it on the path is passed or under way)
// locked: waits for an earlier skill on the path, or belongs to a later level
// A skill in a later level the coach has already started (a head start) shows as
// learning or passed, so parents can see work on the next stage too.
export type NodeStatus = "passed" | "learning" | "next" | "locked";

export type TreeNode = {
  skill: Skill;
  level: Level;
  levelIndex: number;
  path: PathKey;
  stage: number;
  status: NodeStatus;
  // For locked skills: the skill that opens it.
  after?: Skill;
};

// Every skill in every level with its status for one child.
export function buildTree(levelCode: string, stageOf: (skillId: string) => number): TreeNode[] {
  const current = LEVELS.findIndex((l) => l.code === levelCode.trim().toUpperCase());
  const nodes: TreeNode[] = [];
  const lastOnPath = new Map<PathKey, TreeNode>();
  LEVELS.forEach((level, levelIndex) => {
    for (const skill of level.skills) {
      const path = pathOf(skill, level);
      const prev = lastOnPath.get(path);
      let stage = 0;
      let status: NodeStatus;
      if (current < 0) {
        status = "locked";
      } else if (levelIndex > current) {
        stage = stageOf(skill.id);
        status = stage >= DONE ? "passed" : stage > 0 ? "learning" : "locked";
      } else if (levelIndex < current) {
        stage = DONE;
        status = "passed";
      } else {
        stage = stageOf(skill.id);
        if (stage >= DONE) status = "passed";
        else if (stage > 0) status = "learning";
        else if (!prev || prev.status === "passed" || prev.status === "learning") status = "next";
        else status = "locked";
      }
      const node: TreeNode = { skill, level, levelIndex, path, stage, status };
      if (status === "locked" && prev && prev.status !== "locked") node.after = prev.skill;
      nodes.push(node);
      lastOnPath.set(path, node);
    }
  });
  return nodes;
}

// The skill each one leads to on the same path, if any.
export function leadsTo(nodes: TreeNode[], skillId: string): TreeNode | undefined {
  const i = nodes.findIndex((n) => n.skill.id === skillId);
  if (i < 0) return undefined;
  return nodes.slice(i + 1).find((n) => n.path === nodes[i].path);
}
