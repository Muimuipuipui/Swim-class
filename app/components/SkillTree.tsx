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

function range(from: number, to: number): string {
  const a = levelName(LEVELS[from].code);
  const b = levelName(LEVELS[to].code);
  return from === to ? a : `${a} to ${b}`;
}

// The parent's skill tree: one path at a time (Floating, Breathing, Strokes, Safety),
// showing how the skill being learned now leads to the next one, all the way to Gold.
export default function SkillTree({
  nodes,
  levelIndex,
  childFirstName,
  unlocked,
  passed,
  achievedOn,
  levelStartedOn,
}: Props) {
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
  const [showNext, setShowNext] = useState(false);
  const [showLater, setShowLater] = useState(false);
  // A level dot the parent tapped, to see every skill of that level. null = the paths view.
  const [viewLevel, setViewLevel] = useState<number | null>(null);

  const onPath = nodes.filter((n) => n.path === path);
  const earlier = onPath.filter((n) => n.levelIndex < levelIndex);
  const now = onPath.filter((n) => n.levelIndex === levelIndex);
  // Only the first couple of skills of the next level show; the rest fold away.
  const nextIndex = onPath.find((n) => n.levelIndex > levelIndex)?.levelIndex;
  const nextUp = onPath.filter((n) => n.levelIndex === nextIndex);
  const later = onPath.filter((n) => nextIndex !== undefined && n.levelIndex > nextIndex);
  const NEXT_SHOWN = 2;
  // Folded: the first couple, plus any the coach has already started early.
  const nextShown = nextUp.filter((n, i) => i < NEXT_SHOWN || n.stage > 0);

  const resetFolds = () => {
    setShowEarlier(false);
    setShowNext(false);
    setShowLater(false);
  };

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

  // Skills with a small heading for each level, e.g. when "Show" opens several levels at once.
  const byLevel = (list: TreeNode[], firstNode = false) => {
    const out: ReactNode[] = [];
    list.forEach((n, i) => {
      if (i === 0 || list[i - 1].levelIndex !== n.levelIndex) {
        out.push(
          <li key={`h-${n.level.code}`} className="tree-level">
            {levelName(n.level.code)}
            {n.levelIndex < levelIndex && <span className="tree-tag done">Passed</span>}
          </li>
        );
      }
      out.push(node(n, firstNode && i === 0));
    });
    return out;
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
  const viewing = viewLevel === null ? null : LEVELS[viewLevel];
  const viewNodes = viewLevel === null ? [] : nodes.filter((n) => n.levelIndex === viewLevel);

  // The badge strip under the tree follows the level being looked at.
  const shownIndex = viewLevel ?? levelIndex;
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
    const pathInfo = PATHS.find((p) => p.key === path);
    let sub: string;
    if (viewLevel === null && pathInfo) {
      const pathDone = now.filter((n) => n.status === "passed").length;
      const pathGoing = now.filter((n) => n.status === "learning").length;
      sub = now.length
        ? `${pathInfo.emoji} ${pathInfo.label}: ${pathDone} of ${now.length} passed here${pathGoing ? `, ${pathGoing} on the way` : ""}`
        : `${pathInfo.emoji} No ${pathInfo.label.toLowerCase()} skills in this level${
            nextUp.length ? `. More in ${levelName(nextUp[0].level.code)}` : ""
          }`;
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
        Each skill builds on the one before it. Pick a path to see where {childFirstName} is and
        what comes next, or tap a level to see all its skills.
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
                    className={`tree-strip-dot${i < levelIndex ? " done" : i === levelIndex ? " now" : ""}${
                      viewLevel === i ? " picked" : ""
                    }`}
                    title={levelName(l.code)}
                    aria-label={`${levelName(l.code)}: ${levelState(i)}`}
                    aria-pressed={viewLevel === i}
                    onClick={() => setViewLevel(viewLevel === i ? null : i)}
                  >
                    {shortCode(l.code)}
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      ))}

      {viewing && viewLevel !== null ? (
        <div className="tree-levelview">
          <button className="tree-back" onClick={() => setViewLevel(null)}>
            ‹ Back to paths
          </button>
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
              ? `${childFirstName} passed all ${viewNodes.length} skills in this level.`
              : viewLevel === levelIndex
                ? `${viewNodes.filter((n) => n.status === "passed").length} of ${viewNodes.length} passed so far.`
                : startedEarly(viewLevel)
                  ? `${childFirstName} has already started ${startedEarly(viewLevel)} of these ${viewNodes.length} skills.`
                  : `${viewNodes.length} skills to learn here later.`}
          </p>
          {viewLevel === levelIndex && ahead}
          <ul className="tree-path">
            {viewNodes.map((n, i) => node(n, i === 0, true))}
          </ul>
        </div>
      ) : (
        <>
          <div className="tree-tabs" role="tablist">
            {PATHS.map((p) => (
              <button
                key={p.key}
                role="tab"
                aria-selected={p.key === path}
                className={`tree-tab${p.key === path ? " on" : ""}`}
                onClick={() => {
                  setPath(p.key);
                  resetFolds();
                }}
              >
                {p.emoji} {p.label}
              </button>
            ))}
          </div>

          <ul className="tree-path">
            {earlier.length > 0 &&
              (showEarlier ? (
                byLevel(earlier, true)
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
            {ahead && <li className="tree-ahead-row">{ahead}</li>}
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
                  {nextUp.some((n) => n.stage > 0) && <span className="tree-tag now">Started early</span>}
                </li>
                {(showNext ? nextUp : nextShown).map((n) => node(n))}
                {!showNext && nextUp.length > nextShown.length && (
                  <li className="tree-node locked">
                    <span className="tree-dot" aria-hidden="true">⋯</span>
                    <button className="tree-box tree-more" onClick={() => setShowNext(true)}>
                      <span>
                        {nextUp.length - nextShown.length} more in {levelName(nextUp[0].level.code)}
                      </span>
                      <span className="tree-show">Show ›</span>
                    </button>
                  </li>
                )}
              </>
            )}

            {later.length > 0 &&
              (showLater ? (
                byLevel(later)
              ) : (
                <li className="tree-node locked">
                  <span className="tree-dot" aria-hidden="true">⋯</span>
                  <button className="tree-box tree-more" onClick={() => setShowLater(true)}>
                    <span>
                      Then {range(later[0].levelIndex, later[later.length - 1].levelIndex)} · {later.length} more{" "}
                      {later.length === 1 ? "skill" : "skills"}
                    </span>
                    <span className="tree-show">Show ›</span>
                  </button>
                </li>
              ))}
          </ul>
        </>
      )}

      {goal}
    </div>
  );
}
