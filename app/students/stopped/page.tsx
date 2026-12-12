"use client";

import Link from "next/link";
import { useState } from "react";
import CoachNav from "../../components/CoachNav";
import { useCoachData } from "../../components/useCoachData";
import { supabase } from "../../../lib/supabase";
import { levelName, shortDate, fromDateKey } from "../../../lib/display";
import type { Student } from "../../../lib/roster";

// Tables that hold a swimmer's records. Delete forever clears these, then the swimmer.
const RECORD_TABLES = ["attendance", "skill_history", "skill_ticks", "lesson_notes", "credits"];

// Swimmers whose lessons stopped: bring them back, or (for mistakes) delete forever.
export default function StoppedPage() {
  const coach = useCoachData();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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

  const stopped = coach.everyone
    .filter((s) => s.stoppedOn)
    .sort((a, b) => (b.stoppedOn ?? "").localeCompare(a.stoppedOn ?? ""));

  const bringBack = async (s: Student) => {
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.from("students").update({ stopped_on: null }).eq("id", s.id).select("id");
    setBusy(false);
    if (err || !data?.length) setError(`Couldn't bring ${s.name} back. Try again.`);
    else coach.reloadRoster();
  };

  const deleteForever = async (s: Student) => {
    setBusy(true);
    setError("");
    for (const table of RECORD_TABLES) {
      const { error: err } = await supabase.from(table).delete().eq("student_id", s.id);
      // A table this database doesn't have is fine; anything else stops the delete.
      if (err && !/does not exist|schema cache/i.test(err.message)) {
        setBusy(false);
        setError(`Couldn't delete ${s.name}'s records. Nothing else was removed. Try again.`);
        return;
      }
    }
    const { error: err } = await supabase.from("students").delete().eq("id", s.id);
    setBusy(false);
    if (err) {
      setError(`Couldn't delete ${s.name}. Try again.`);
      return;
    }
    setDeleting(null);
    setTyped("");
    coach.reloadRoster();
  };

  return (
    <div className="stage">
      <div className="phone">
        <div className="top-band">
          <Link className="back" href="/students">‹ Students</Link>
          <h2>Stopped lessons</h2>
          <div className="sub">History kept, hidden from Today</div>
        </div>
        <div className="phone-body">
          {error && <div className="acct-notice error" role="alert">{error}</div>}
          {coach.rosterStatus === "loading" && <p className="muted">Loading…</p>}
          {coach.rosterStatus === "ready" && stopped.length === 0 && (
            <div className="card">
              <p className="muted">Nobody has stopped lessons.</p>
            </div>
          )}
          {stopped.map((s) => (
            <div key={s.id} className="card" style={{ marginBottom: 10 }}>
              <div className="class-row" style={{ marginBottom: 0 }}>
                <Link href={`/student?id=${encodeURIComponent(s.id)}&from=students`} style={{ minWidth: 0, color: "inherit", textDecoration: "none" }}>
                  <div className="acct-email">{s.name}</div>
                  <div className="acct-small">
                    {levelName(s.level)} · stopped {shortDate(fromDateKey(s.stoppedOn!))}
                  </div>
                </Link>
                <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => bringBack(s)}>
                  Bring back
                </button>
              </div>
              {deleting === s.id ? (
                <div style={{ marginTop: 10 }}>
                  <p className="acct-small">
                    This deletes {s.name} and every lesson, skill and note forever. It can&apos;t be undone. Type{" "}
                    <b>{s.name}</b> to confirm.
                  </p>
                  <input
                    className="pick-select"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    aria-label={`Type ${s.name} to confirm`}
                    autoComplete="off"
                  />
                  <div className="step-row" style={{ marginTop: 8 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => { setDeleting(null); setTyped(""); }}>
                      Cancel
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      disabled={busy || typed.trim().toLowerCase() !== s.name.trim().toLowerCase()}
                      onClick={() => deleteForever(s)}
                    >
                      Delete forever
                    </button>
                  </div>
                </div>
              ) : (
                <button className="link-btn quiet" style={{ color: "var(--red)" }} onClick={() => { setDeleting(s.id); setTyped(""); }}>
                  Delete forever…
                </button>
              )}
            </div>
          ))}
          <p className="skills-hint" style={{ textAlign: "center" }}>
            Delete forever is only for mistakes, like a swimmer added twice.
          </p>
        </div>
        <CoachNav active="/students" />
      </div>
    </div>
  );
}
