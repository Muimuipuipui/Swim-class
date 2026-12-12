"use client";

import { useState } from "react";
import { LEVELS, STAGES } from "../../lib/skills";
import { PATHS, leadsTo, type PathKey, type TreeNode } from "../../lib/skillTree";
import { BADGES } from "../../lib/badges";
import { levelName } from "../../lib/display";
import StageMeter from "./StageMeter";

type Props = {
  nodes: TreeNode[];
  levelIndex: number;
  childFirstName: string;
  // Skills that opened up / were passed since this phone last looked.
  unlocked: string[];
  passed: string[];
};

function shortCode(code: string): string {
  const badge = { S4: "🥉", S5: "🥈", S6: "🥇" }[code];
  return badge ?? code;
}

function range(from: number, to: number): string {
  const a = levelName(LEVELS[from].code);
  const b = levelName(LEVELS[to].code);
  return from === to ? a : `${a} to ${b}`;
}

// The parent's skill tree: one path at a time (Floating, Breathing, Strokes, Safety),
// showing how the skill being learned now leads to the next one, all the way to Gold.
export default function SkillTree({ nodes, levelIndex, childFirstName, unlocked, passed }: Props) {
  // Start on the path where something just changed, else the one with the most going on now.
  const busiest = (): PathKey => {
    const fresh = nodes.find((n) => unlocked.includes(n.skill.id) || passed.includes(n.skill.id));
    if (fresh) return fresh.path;
    let best: PathKey = PATHS[0].key;
    let most = -1;
    for (const p of PATHS) {
      const count = nodes.filter(
        (n) => n.path === p.key && n.levelIndex === levelIndex && (n.status === "learning" || n.status === "next")
      ).length;
      if (count > most) {
        most = count;
        best = p.key;
      }
    }
    return best;
  };
  const [path, setPath] = useState<PathKey>(busiest);
  const [showEarlier, setShowEarlier] = useState(false);
  const [showLater, setShowLater] = useState(false);

  const onPath = nodes.filter((n) => n.path === path);
  const earlier = onPath.filter((n) => n.levelIndex < levelIndex);
  const now = onPath.filter((n) => n.levelIndex === levelIndex);
  // The next level that has skills on this path is shown open; later ones fold away.
  const nextIndex = onPath.find((n) => n.levelIndex > levelIndex)?.levelIndex;
  const nextUp = onPath.filter((n) => n.levelIndex === nextIndex);
  const later = onPath.filter((n) => nextIndex !== undefined && n.levelIndex > nextIndex);

  const current = LEVELS[levelIndex];
  const badge = BADGES[levelIndex];
  const left = nodes.filter((n) => n.levelIndex === levelIndex && n.status !== "passed").length;
  const total = current.skills.length;

  const node = (n: TreeNode, first = false) => {
    const isNew = unlocked.includes(n.skill.id);
    const justPassed = passed.includes(n.skill.id);
    const lead = n.levelIndex === levelIndex && n.status !== "passed" ? leadsTo(nodes, n.skill.id) : undefined;
    return (
      <li key={n.skill.id} className={`tree-node ${n.status}${isNew ? " pop" : ""}${first ? " first" : ""}`}>
        {isNew && (
          <span className="tree-splash" aria-hidden="true">
            <i className="r1" />
            <i className="r2" />
            <i className="d1" />
            <i className="d2" />
            <i className="d3" />
            <i className="d4" />
          </span>
        )}
        <span className="tree-dot" aria-hidden="true">
          {n.status === "passed" ? "✓" : n.status === "learning" ? "★" : n.status === "next" ? (isNew ? "🔓" : "→") : "🔒"}
        </span>
        <span className="tree-box">
          {isNew && <span className="tree-new">✨ Just unlocked</span>}
          <span className="tree-label">
            {n.skill.label}
            {justPassed && <span aria-label="Just passed"> 🎉</span>}
          </span>
          {n.status === "learning" && (
            <span className="tree-meta">
              <StageMeter stage={n.stage} /> {STAGES[n.stage]}
            </span>
          )}
          {n.status === "next" && !isNew && <span className="tree-meta">Up next</span>}
          {n.status === "locked" && n.after && n.levelIndex === levelIndex && (
            <span className="tree-meta">Opens after “{n.after.label}”</span>
          )}
          {lead && lead.levelIndex > levelIndex && (
            <span className="tree-lead">
              Leads to {levelName(lead.level.code)}: {lead.skill.label}
            </span>
          )}
        </span>
      </li>
    );
  };

  return (
    <div className="tree">
      <p className="hint">
        Each skill builds on the one before it. Pick a path to see where {childFirstName} is and
        what comes next.
      </p>

      <div className="tree-strip" aria-label={`Level ${levelIndex + 1} of ${LEVELS.length}: ${levelName(current.code)}`}>
        {LEVELS.map((l, i) => (
          <span key={l.code} className="tree-strip-step">
            {i > 0 && <span className={`tree-strip-line${i <= levelIndex ? " done" : ""}`} />}
            <span
              className={`tree-strip-dot${i < levelIndex ? " done" : i === levelIndex ? " now" : ""}`}
              title={levelName(l.code)}
            >
              {shortCode(l.code)}
            </span>
          </span>
        ))}
      </div>

      <div className="tree-tabs" role="tablist">
        {PATHS.map((p) => (
          <button
            key={p.key}
            role="tab"
            aria-selected={p.key === path}
            className={`tree-tab${p.key === path ? " on" : ""}`}
            onClick={() => {
              setPath(p.key);
              setShowEarlier(false);
              setShowLater(false);
            }}
          >
            {p.emoji} {p.label}
          </button>
        ))}
      </div>

      <ul className="tree-path">
        {earlier.length > 0 &&
          (showEarlier ? (
            earlier.map((n, i) => node(n, i === 0))
          ) : (
            <li className="tree-node fold first">
              <span className="tree-dot" aria-hidden="true">✓</span>
              <button className="tree-box tree-more" onClick={() => setShowEarlier(true)}>
                <span>
                  {range(earlier[0].levelIndex, earlier[earlier.length - 1].levelIndex)} · {earlier.length}{" "}
                  {earlier.length === 1 ? "skill" : "skills"} passed
                </span>
                <span className="tree-show">Show ›</span>
              </button>
            </li>
          ))}

        <li className="tree-level">
          {levelName(current.code)} <span className="tree-tag now">Learning now</span>
        </li>
        {now.length ? (
          now.map((n, i) => node(n, earlier.length === 0 && i === 0))
        ) : (
          <li className="tree-empty">No {PATHS.find((p) => p.key === path)?.label.toLowerCase()} skills in this level.</li>
        )}

        {nextUp.length > 0 && (
          <>
            <li className="tree-level">
              {levelName(nextUp[0].level.code)}{" "}
              <span className="tree-tag later">{nextUp[0].levelIndex === levelIndex + 1 ? "Next level" : "Later"}</span>
            </li>
            {nextUp.map((n) => node(n))}
          </>
        )}

        {later.length > 0 &&
          (showLater ? (
            later.map((n) => node(n))
          ) : (
            <li className="tree-node locked">
              <span className="tree-dot" aria-hidden="true">⋯</span>
              <button className="tree-box tree-more" onClick={() => setShowLater(true)}>
                <span>
                  {range(later[0].levelIndex, later[later.length - 1].levelIndex)} · {later.length} more{" "}
                  {later.length === 1 ? "skill" : "skills"}
                </span>
                <span className="tree-show">Show ›</span>
              </button>
            </li>
          ))}
      </ul>

      {badge && (
        <div className="tree-goal">
          <span className="badge-medal small now" style={{ background: badge.colour }} aria-hidden="true">
            {badge.emoji}
          </span>
          <span className="tree-goal-text">
            <strong>
              {left === 0
                ? `Ready for the ${badge.name} badge!`
                : `${left} ${left === 1 ? "skill" : "skills"} to the ${badge.name} badge`}
            </strong>
            <span className="tree-goal-bar">
              <span style={{ width: `${((total - left) / total) * 100}%` }} />
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
