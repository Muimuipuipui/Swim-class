"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import CoachNav from "../../components/CoachNav";
import ClassPicker from "../../components/ClassPicker";
import { useCoachData } from "../../components/useCoachData";
import { supabase } from "../../../lib/supabase";
import { levelName } from "../../../lib/display";
import { LEVELS } from "../../../lib/skills";
import type { ClassSlot } from "../../../lib/classes";

// students.id is text: a readable name plus a short random tail, e.g. "max-tan-k3f9".
function newId(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "swimmer";
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}

// Add a swimmer: name, level, pick a class, and (optionally) the parent.
export default function NewSwimmerPage() {
  const router = useRouter();
  const coach = useCoachData();
  const [name, setName] = useState("");
  const [level, setLevel] = useState("S1");
  const [slot, setSlot] = useState<ClassSlot | null>(null);
  const [parent, setParent] = useState(""); // "" none yet, "__new" type one, else an existing email
  const [newEmail, setNewEmail] = useState("");
  const [saving, setSaving] = useState(false);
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

  // One "Same parent as …" entry per parent email already on file.
  const families = Array.from(
    coach.roster.reduce((m, s) => {
      const e = (s.email ?? "").trim().toLowerCase();
      if (e) m.set(e, [...(m.get(e) ?? []), s.name]);
      return m;
    }, new Map<string, string[]>()),
  ).sort((a, b) => a[1][0].localeCompare(b[1][0]));

  const email = parent === "__new" ? newEmail.trim().toLowerCase() : parent;
  const emailOk = parent !== "__new" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  const first = name.trim().split(/\s+/)[0] || "swimmer";
  const ready = name.trim() && slot && emailOk && !saving;

  const save = async () => {
    if (!slot) return;
    setSaving(true);
    setError("");
    const id = newId(name.trim());
    const { error: err } = await supabase.from("students").insert({
      id,
      name: name.trim(),
      level,
      day: slot.day,
      time: slot.time,
      location: slot.location,
      programme: slot.programme,
      email: email || null,
    });
    setSaving(false);
    if (err) {
      console.error("Failed to add swimmer:", err);
      setError(`Couldn't add ${first}. Check your connection and try again.`);
      return;
    }
    router.replace(`/student?id=${encodeURIComponent(id)}&from=students`);
  };

  return (
    <div className="stage">
      <div className="phone">
        <div className="top-band">
          <Link className="back" href="/students">‹ Students</Link>
          <h2>New swimmer</h2>
        </div>
        <div className="phone-body">
          {error && <div className="acct-notice error" role="alert">{error}</div>}
          <label className="pick-field">
            <span className="pick-label">Name</span>
            <input className="pick-select" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" autoComplete="off" />
          </label>
          <label className="pick-field">
            <span className="pick-label">Level</span>
            <select className="pick-select" value={level} onChange={(e) => setLevel(e.target.value)}>
              {LEVELS.map((l) => (
                <option key={l.code} value={l.code}>
                  {levelName(l.code)}
                </option>
              ))}
            </select>
          </label>
          <div className="pick-label" style={{ marginTop: 14 }}>Pick a class</div>
          <ClassPicker roster={coach.roster.filter((s) => !s.stoppedOn)} value={slot} onChange={setSlot} />
          <label className="pick-field">
            <span className="pick-label">Parent</span>
            <select className="pick-select" value={parent} onChange={(e) => setParent(e.target.value)}>
              <option value="">No parent email yet</option>
              <option value="__new">Type a new email…</option>
              {families.map(([e, names]) => (
                <option key={e} value={e}>
                  Same parent as {names.join(", ")}
                </option>
              ))}
            </select>
          </label>
          {parent === "__new" && (
            <input
              className="pick-select"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="parent@email.com"
              autoComplete="off"
              aria-label="Parent email"
            />
          )}
          <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} disabled={!ready} onClick={save}>
            {saving ? "Adding…" : `Add ${name.trim() ? first : "swimmer"}`}
          </button>
          {!slot && name.trim() && <p className="skills-hint" style={{ textAlign: "center" }}>Pick a class to finish.</p>}
        </div>
        <CoachNav active="/students" />
      </div>
    </div>
  );
}
