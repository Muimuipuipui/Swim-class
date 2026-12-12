"use client";

import { useEffect, useState } from "react";
import { LEVELS } from "../../lib/skills";
import type { TreeNode } from "../../lib/skillTree";

// What changed since this phone last opened the parent page for this child:
// skills passed, skills that just opened up, and a finished level.
// Remembered on the phone itself (localStorage), so each parent gets the
// splash and the level-up party once.
//
// Mount once per child (the caller is keyed by child id).

export type TreeNews = {
  passed: string[];
  unlocked: string[];
  // Index in LEVELS of the level just finished, when the child has moved up.
  finished: number | null;
};

type Seen = { level: string; passed: string[]; open: string[] };

function readSeen(key: string): Seen | null {
  if (!key || typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export function useTreeNews(childId: string | null, levelCode: string | null, nodes: TreeNode[], ready: boolean) {
  const key = childId && levelCode ? `swim-tree:${childId}` : "";
  // What the phone remembered when the page opened. It stays the same for the whole
  // visit, so the news stays on screen even after it is saved as seen.
  const [seen] = useState(() => readSeen(key));
  const [hideLevelUp, setHideLevelUp] = useState(false);
  const [hidePassed, setHidePassed] = useState(false);

  const passedNow = nodes.filter((n) => n.status === "passed").map((n) => n.skill.id);
  const openNow = nodes.filter((n) => n.status === "next" || n.status === "learning").map((n) => n.skill.id);
  const passedKey = passedNow.join(",");
  const openKey = openNow.join(",");

  useEffect(() => {
    if (!ready || !key || !levelCode) return;
    const save: Seen = { level: levelCode, passed: passedKey ? passedKey.split(",") : [], open: openKey ? openKey.split(",") : [] };
    try {
      localStorage.setItem(key, JSON.stringify(save));
    } catch {
      // Private browsing: no memory, no celebrations. Nothing breaks.
    }
  }, [ready, key, levelCode, passedKey, openKey]);

  const news: TreeNews = { passed: [], unlocked: [], finished: null };
  if (ready && seen && levelCode) {
    const before = LEVELS.findIndex((l) => l.code === seen.level);
    const now = LEVELS.findIndex((l) => l.code === levelCode);
    const oldPassed = new Set(seen.passed);
    const oldOpen = new Set(seen.open);
    news.passed = hidePassed ? [] : passedNow.filter((id) => !oldPassed.has(id) && id.startsWith(`${levelCode}-`));
    news.unlocked = openNow.filter((id) => !oldOpen.has(id) && !oldPassed.has(id));
    news.finished = !hideLevelUp && before >= 0 && now > before ? now - 1 : null;
  }

  return {
    news,
    clearLevelUp: () => setHideLevelUp(true),
    clearPassed: () => setHidePassed(true),
  };
}
