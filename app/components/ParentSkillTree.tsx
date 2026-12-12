"use client";

import { useState } from "react";
import "./skill-tree.css";
import Section from "./Section";
import SkillTree from "./SkillTree";
import Badges from "./Badges";
import LevelUp from "./LevelUp";
import { useTreeNews } from "./useTreeNews";
import { LEVELS } from "../../lib/skills";
import { BADGES } from "../../lib/badges";
import { buildTree } from "../../lib/skillTree";

type Props = {
  childId: string;
  childName: string;
  levelCode: string;
  stageOf: (skillId: string) => number;
  achievedOn: (skillId: string) => string | undefined;
  levelStartedOn?: string | null;
  // Attendance, newest first, for the "lessons in a row" count.
  attendance: { status: string }[];
  ready: boolean;
  isCoach: boolean;
};

// The game side of the parent page: the skill tree, the badge collection,
// a "just passed" message and the level-up party.
export default function ParentSkillTree({
  childId,
  childName,
  levelCode,
  stageOf,
  achievedOn,
  levelStartedOn,
  attendance,
  ready,
  isCoach,
}: Props) {
  const levelIndex = LEVELS.findIndex((l) => l.code === levelCode.trim().toUpperCase());
  const nodes = levelIndex >= 0 ? buildTree(levelCode, stageOf) : [];
  // The coach's own visits to the parent view should not use up a parent's celebrations,
  // and they happen on the coach's phone anyway, so only parents' phones remember.
  const { news, clearLevelUp, clearPassed } = useTreeNews(
    isCoach ? null : childId,
    levelIndex >= 0 ? LEVELS[levelIndex].code : null,
    nodes,
    ready
  );
  const [treeOpen, setTreeOpen] = useState<boolean | null>(null);
  const [badgesOpen, setBadgesOpen] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);

  if (levelIndex < 0) return null;

  const first = childName.split(" ")[0];
  const level = LEVELS[levelIndex];
  const badge = BADGES[levelIndex];
  const doneNow = nodes.filter((n) => n.levelIndex === levelIndex && n.status === "passed").length;
  const learning = nodes.filter((n) => n.status === "learning").length;
  const upNext = nodes.filter((n) => n.status === "next").length;
  const skillsPassed = nodes.filter((n) => n.status === "passed").length;
  let streak = 0;
  for (const a of attendance) {
    if (a.status !== "present") break;
    streak++;
  }
  const hasNews = news.unlocked.length > 0 || news.passed.length > 0;
  const passedLabels = news.passed
    .map((id) => level.skills.find((s) => s.id === id)?.label)
    .filter(Boolean) as string[];
  const levelUp = preview ?? news.finished;

  return (
    <>
      {passedLabels.length > 0 && (
        <div className="tree-toast" role="status" style={{ marginTop: "14px" }}>
          <span className="big" aria-hidden="true">💦</span>
          <span className="tree-toast-text">
            <b>
              {passedLabels.length === 1
                ? `${first} passed “${passedLabels[0]}”!`
                : `${first} passed ${passedLabels.length} new skills!`}
            </b>
            <span>
              {news.unlocked.length
                ? `That opened ${news.unlocked.length === 1 ? "a new skill" : `${news.unlocked.length} new skills`} on the skill tree`
                : "See it on the skill tree"}
            </span>
          </span>
          <button onClick={clearPassed} aria-label="Hide this message">✕</button>
        </div>
      )}

      <Section
        title="🌳 Skill tree"
        summary={[
          learning && `${learning} learning now`,
          upNext && `${upNext} up next`,
          badge && `${badge.emoji} ${level.skills.length - doneNow} to the ${badge.name} badge`,
        ]
          .filter(Boolean)
          .join(" · ")}
        open={treeOpen ?? hasNews}
        onToggle={() => setTreeOpen(!(treeOpen ?? hasNews))}
      >
        <SkillTree
          key={childId}
          nodes={nodes}
          levelIndex={levelIndex}
          childFirstName={first}
          unlocked={news.unlocked}
          passed={news.passed}
          achievedOn={achievedOn}
          levelStartedOn={levelStartedOn}
        />
      </Section>

      <Section
        title="🏅 Badges"
        summary={`${levelIndex} of ${BADGES.length} earned${badge ? ` · working on ${badge.emoji} ${badge.name}` : ""}`}
        open={badgesOpen}
        onToggle={() => setBadgesOpen((v) => !v)}
      >
        <Badges
          levelIndex={levelIndex}
          childFirstName={first}
          doneNow={doneNow}
          skillsPassed={skillsPassed}
          streak={streak}
          onPreview={isCoach ? () => setPreview(levelIndex - 1) : undefined}
        />
      </Section>

      {levelUp !== null && levelUp >= 0 && (
        <LevelUp
          finished={levelUp}
          childName={childName}
          onClose={() => {
            setPreview(null);
            clearLevelUp();
          }}
        />
      )}
    </>
  );
}
