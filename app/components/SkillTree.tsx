"use client";

import { useState, type ReactNode } from "react";
import { DONE, LEVELS, STAGES } from "../../lib/skills";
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
  // Day each skill was marked (YYYY-MM-DD), to say when a badge was earned.
  achievedOn: (skillId: string) => string | undefined;
  // Day the child started their current level, if the coach set it.
  levelStartedOn?: string | null;
};

function monthYear(dateKey: string): string {
  const [y, m] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-SG", { month: "short", year: "numeric" });
}

function shortCode(code: string): string {
  const badge = { S4: "🥉", S5: "🥈", S6: "🥇" }[code];
  return badge ?? code;
}

// The parent's skill tree: level dots from Foundation 1 to Gold, and one list of the
// picked level's skills (the child's own level to start), with chips to show one kind.
export default function SkillTree({
  nodes,
  levelIndex,
  childFirstName,
  unlocked,
  passed,
  achievedOn,
  levelStartedOn,
}: Props) {
  // One list: the level picked on the dots (the child's own level to start), with an
  // optional filter for one kind of skill (Floating, Breathing, Strokes, Safety).
  const [filter, setFilter] = useState<PathKey | "all">("all");
  const [viewLevel, setViewLevel] = useState<number>(levelIndex);

  const current = LEVELS[levelIndex];
  const badge = BADGES[levelIndex];
  const left = nodes.filter((n) => n.levelIndex === levelIndex && n.status !== "passed").length;
  const total = current.skills.length;

  const node = (n: TreeNode, first = false, showPath = false) => {
    const p = showPath ? PATHS.find((x) => x.key === n.path) : undefined;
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
          {p && (
            <span className="tree-pathtag">
              {p.emoji} {p.label}
            </span>
          )}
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

  // Skills of a later level the coach has already started.
  const startedEarly = (i: number) => nodes.filter((n) => n.levelIndex === i && n.stage > 0).length;
  // The first later level the coach has already started, for an "already working on" line.
  const aheadIndex = LEVELS.findIndex((_, i) => i > levelIndex && startedEarly(i) > 0);
  const ahead =
    aheadIndex > 0 ? (
      <button className="tree-ahead" onClick={() => setViewLevel(aheadIndex)}>
        🚀 {levelName(current.code)} isn’t cleared yet, but {childFirstName} is already working on{" "}
        {levelName(LEVELS[aheadIndex].code)}: {startedEarly(aheadIndex)}{" "}
        {startedEarly(aheadIndex) === 1 ? "skill" : "skills"} started! <span className="tree-show">See ›</span>
      </button>
    ) : null;
  const levelState = (i: number) =>
    i < levelIndex ? "Passed" : i === levelIndex ? "Learning now" : startedEarly(i) ? "Started early" : "Not started yet";
  const viewing = LEVELS[viewLevel];
  const levelNodes = nodes.filter((n) => n.levelIndex === viewLevel);
  const viewNodes = filter === "all" ? levelNodes : levelNodes.filter((n) => n.path === filter);

  // The badge strip under the tree follows the level being looked at.
  const shownIndex = viewLevel;
  const shownBadge = BADGES[shownIndex];
  const earnedWhen = (i: number): string => {
    const dates = LEVELS[i].skills.map((sk) => achievedOn(sk.id)).filter(Boolean) as string[];
    if (dates.length) return `Earned in ${monthYear(dates.sort()[dates.length - 1])}`;
    if (i === levelIndex - 1 && levelStartedOn) return `Earned around ${monthYear(levelStartedOn)}`;
    return "Earned before lessons were tracked in the app";
  };
  let goal: ReactNode = null;
  if (shownBadge && shownIndex < levelIndex) {
    goal = (
      <div className="tree-goal">
        <span className="badge-medal small" style={{ background: shownBadge.colour }} aria-hidden="true">
          {shownBadge.emoji}
          <span className="badge-tick">✓</span>
        </span>
        <span className="tree-goal-text">
          <strong>{shownBadge.name} badge earned!</strong>
          <span className="tree-goal-sub">{earnedWhen(shownIndex)}</span>
        </span>
      </div>
    );
  } else if (shownBadge && shownIndex > levelIndex) {
    goal = (
      <div className="tree-goal">
        <span className="badge-medal small locked" style={{ background: shownBadge.colour }} aria-hidden="true">
          {shownBadge.emoji}
        </span>
        <span className="tree-goal-text">
          <strong>Too early for the {shownBadge.name} badge!</strong>
          {badge && (
            <span className="tree-goal-sub">
              Focus on the {badge.emoji} {badge.name} badge first
              {left > 0 ? `: ${left} ${left === 1 ? "skill" : "skills"} to go` : ""}.
            </span>
          )}
        </span>
      </div>
    );
  } else if (badge) {
    // The bar fills a little for every step (with help, on own, 3 in a row, test standard),
    // so it moves even while the last skill is still being learned.
    const here = nodes.filter((n) => n.levelIndex === levelIndex);
    const pct = Math.round((here.reduce((sum, n) => sum + Math.min(n.stage, DONE), 0) / (here.length * DONE)) * 100);
    const going = here.filter((n) => n.status === "learning").length;
    const pathInfo = PATHS.find((p) => p.key === filter);
    let sub: string;
    if (pathInfo) {
      const onPath = here.filter((n) => n.path === pathInfo.key);
      const pathDone = onPath.filter((n) => n.status === "passed").length;
      const pathGoing = onPath.filter((n) => n.status === "learning").length;
      sub = onPath.length
        ? `${pathInfo.emoji} ${pathInfo.label}: ${pathDone} of ${onPath.length} passed here${pathGoing ? `, ${pathGoing} on the way` : ""}`
        : `${pathInfo.emoji} No ${pathInfo.label.toLowerCase()} skills in this level`;
    } else {
      sub = `${total - left} of ${total} passed${going ? `, ${going} on the way` : ""}`;
    }
    goal = (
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
          <span className="tree-goal-sub">{sub}</span>
          <span className="tree-goal-barrow">
            <span className="tree-goal-bar" aria-hidden="true">
              <span style={{ width: `${pct}%` }} />
            </span>
            <span className="tree-goal-pct">{pct}%</span>
          </span>
        </span>
      </div>
    );
  }

  return (
    <div className="tree">
      <p className="hint">
        Tap a level to see its skills. Pick Floating, Breathing, Strokes or Safety to show just
        those.
      </p>

      {[
        { label: "Learn to swim", from: 0, to: 5 },
        { label: "SwimSafer", from: 5, to: LEVELS.length },
      ].map((row) => (
        <div key={row.label} className="tree-strip-row">
          <span className="tree-strip-label">{row.label}</span>
          <div className="tree-strip" role="group" aria-label={`${row.label} levels`}>
            {LEVELS.slice(row.from, row.to).map((l, j) => {
              const i = row.from + j;
              return (
                <span key={l.code} className="tree-strip-step">
                  {j > 0 && <span className={`tree-strip-line${i <= levelIndex ? " done" : ""}`} />}
                  <button
                    className={`tree-strip-dot${i < levelIndex ? " done" : i === levelIndex ? " now" : startedEarly(i) ? " early" : ""}${
                      viewLevel === i ? " picked" : ""
                    }`}
                    title={levelName(l.code)}
                    aria-label={`${levelName(l.code)}: ${levelState(i)}`}
                    aria-pressed={viewLevel === i}
                    onClick={() => setViewLevel(i)}
                  >
                    {shortCode(l.code)}
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      ))}

      <div className="tree-levelview">
        <div className="tree-levelview-head">
          <strong>{levelName(viewing.code)}</strong>
          <span
            className={`tree-tag ${
              viewLevel < levelIndex ? "done" : viewLevel === levelIndex || startedEarly(viewLevel) ? "now" : "later"
            }`}
          >
            {levelState(viewLevel)}
          </span>
        </div>
        <p className="hint">
          {viewLevel < levelIndex
            ? `${childFirstName} passed all ${levelNodes.length} skills in this level.`
            : viewLevel === levelIndex
              ? `${levelNodes.filter((n) => n.status === "passed").length} of ${levelNodes.length} passed so far.`
              : startedEarly(viewLevel)
                ? `${childFirstName} has already started ${startedEarly(viewLevel)} of these ${levelNodes.length} skills.`
                : `${levelNodes.length} skills to learn here later.`}
        </p>
        {viewLevel === levelIndex && ahead}
        <div className="tree-tabs" role="group" aria-label="Show one kind of skill">
          {[{ key: "all" as const, label: "All", emoji: "" }, ...PATHS].map((p) => (
            <button
              key={p.key}
              aria-pressed={p.key === filter}
              className={`tree-tab${p.key === filter ? " on" : ""}`}
              onClick={() => setFilter(p.key)}
            >
              {p.emoji ? `${p.emoji} ` : ""}
              {p.label}
            </button>
          ))}
        </div>
        <ul className="tree-path">
          {viewNodes.length ? (
            viewNodes.map((n, i) => node(n, i === 0, filter === "all"))
          ) : (
            <li className="tree-empty">No {PATHS.find((p) => p.key === filter)?.label.toLowerCase()} skills in this level.</li>
          )}
        </ul>
      </div>

      {goal}
    </div>
  );
}
