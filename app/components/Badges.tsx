"use client";

import { BADGES } from "../../lib/badges";
import { LEVELS } from "../../lib/skills";
import { levelName } from "../../lib/display";

type Props = {
  levelIndex: number;
  childFirstName: string;
  // "7/13" on the badge being worked on.
  doneNow: number;
  skillsPassed: number;
  streak: number;
  onPreview?: () => void;
};

// Every level's sea-creature badge: earned ones light up, the current one shows
// progress, later ones stay grey until they are earned.
export default function Badges({ levelIndex, childFirstName, doneNow, skillsPassed, streak, onPreview }: Props) {
  const working = BADGES[levelIndex];
  return (
    <div>
      <div className="badge-stats">
        <div className="badge-stat">
          <b>{levelIndex}</b>
          <span>{levelIndex === 1 ? "badge" : "badges"} earned</span>
        </div>
        <div className="badge-stat sun">
          <b>{skillsPassed}</b>
          <span>skills passed</span>
        </div>
        <div className="badge-stat">
          <b>{streak}</b>
          <span>{streak === 1 ? "lesson" : "lessons"} in a row</span>
        </div>
      </div>
      <p className="hint">
        Finish a level to earn its badge.
        {working ? ` ${childFirstName} is working on the ${working.name} badge.` : ""}
      </p>
      <div className="badge-grid">
        {BADGES.map((b, i) => {
          const state = i < levelIndex ? "earned" : i === levelIndex ? "now" : "locked";
          return (
            <div key={b.level} className={`badge ${state}`}>
              <span className="badge-medal" style={{ background: b.colour }} aria-hidden="true">
                {b.emoji}
                {state === "earned" && <span className="badge-tick">✓</span>}
                {state === "now" && (
                  <span className="badge-count">
                    {doneNow}/{LEVELS[i].skills.length}
                  </span>
                )}
              </span>
              <span className="badge-name">{b.name}</span>
              <span className="badge-level">
                {levelName(b.level)}
                {state === "now" ? " · now" : ""}
              </span>
              <span className="sr-only">
                {state === "earned" ? "Earned" : state === "now" ? "Working on it" : "Not yet"}
              </span>
            </div>
          );
        })}
      </div>
      {onPreview && levelIndex > 0 && (
        <button className="text-button" onClick={onPreview}>
          Coach only: preview the level-up screen
        </button>
      )}
    </div>
  );
}
