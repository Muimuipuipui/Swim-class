"use client";

import Link from "next/link";
import { useState } from "react";
import CoachNav from "../components/CoachNav";
import { levelName } from "../../lib/display";
import { useCoachData } from "../components/useCoachData";

// Every swimmer in one A to Z list, with a search box. Tap one to open their screen.
export default function StudentsPage() {
  const coach = useCoachData();
  const [query, setQuery] = useState("");

  if (!coach.authChecked) {
    return (
      <div className="stage">
        <div className="phone">
          <div className="phone-body">
            <p className="muted">Loading…</p>
          </div>
        </div>
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const list = [...coach.roster]
    .filter((s) => !q || `${s.name} ${s.location} ${levelName(coach.levelOf(s))}`.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
  let lastLetter = "";
  const stoppedCount = coach.everyone.filter((s) => s.stoppedOn).length;

  return (
    <div className="stage">
      <div className="phone">
        <div className="top-band">
          <h2>Students</h2>
          <div className="sub">{coach.roster.length} swimmers</div>
        </div>
        <div className="phone-body">
          <Link className="btn btn-sun btn-block" style={{ marginBottom: 12 }} href="/students/new">
            + Add a swimmer
          </Link>
          <input
            className="search-box"
            type="search"
            placeholder="Search by name, place or level"
            aria-label="Search swimmers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {coach.rosterStatus === "loading" ? (
            <p className="muted">Loading swimmers…</p>
          ) : coach.rosterStatus === "error" ? (
            <div className="card">
              <p className="muted">Couldn&apos;t load swimmers. Check your connection and try again.</p>
              <button className="btn btn-outline btn-sm" style={{ marginTop: 12 }} onClick={coach.retryRoster}>
                Try again
              </button>
            </div>
          ) : list.length === 0 ? (
            <p className="muted">No swimmers match “{query}”.</p>
          ) : (
            list.map((s) => {
              const letter = s.name.charAt(0).toUpperCase();
              const showLetter = !q && letter !== lastLetter;
              lastLetter = letter;
              return (
                <div key={s.id}>
                  {showLetter && <div className="letter">{letter}</div>}
                  <Link className="menu-item" style={{ borderRadius: 14, border: "1px solid var(--line)", marginBottom: 6, background: "var(--white)" }} href={`/student?id=${encodeURIComponent(s.id)}&from=students`}>
                    <span>
                      {s.name}
                      <small>
                        {levelName(coach.levelOf(s))} · {s.day} {s.time} · {s.location}
                      </small>
                    </span>
                    <span className="chev">›</span>
                  </Link>
                </div>
              );
            })
          )}
          {stoppedCount > 0 && (
            <Link className="btn btn-outline btn-sm btn-block" style={{ marginTop: 16 }} href="/students/stopped">
              Stopped lessons ({stoppedCount})
            </Link>
          )}
        </div>
        <CoachNav />
      </div>
    </div>
  );
}
