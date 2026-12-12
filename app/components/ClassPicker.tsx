"use client";

import { useState } from "react";
import type { Student } from "../../lib/roster";
import { WEEK_DAYS, classesInUse, formatTime, shortDays, slotKey, type ClassSlot } from "../../lib/classes";

// Start times from 6am to 9pm, every 15 minutes.
const STARTS = Array.from({ length: (21 - 6) * 4 + 1 }, (_, i) => 6 * 60 + i * 15);
const LENGTHS = [30, 45, 60, 90];

// Pick a class: tap one already in use, or build a new one with buttons (no typing
// the day or time, so a typo can't make a second "ghost" class).
export default function ClassPicker({
  roster,
  value,
  onChange,
}: {
  roster: Student[];
  value: ClassSlot | null;
  onChange: (slot: ClassSlot | null) => void;
}) {
  const classes = classesInUse(roster);
  const places = [...new Set(roster.map((s) => s.location).filter(Boolean))].sort();
  const pickedKey = value ? slotKey(value) : "";
  const pickedExisting = classes.some((c) => c.key === pickedKey);
  const [building, setBuilding] = useState(!!value && !pickedExisting);

  const [days, setDays] = useState<string[]>(["Saturday"]);
  const [start, setStart] = useState(9 * 60);
  const [length, setLength] = useState(60);
  const [place, setPlace] = useState(places[0] ?? "");
  const [otherPlace, setOtherPlace] = useState("");
  const [programme, setProgramme] = useState("Private");

  const emit = (next: Partial<{ days: string[]; start: number; length: number; place: string; otherPlace: string; programme: string }>) => {
    const d = next.days ?? days;
    const p = (next.place ?? place) === "__other" ? (next.otherPlace ?? otherPlace).trim() : next.place ?? place;
    const ordered = WEEK_DAYS.filter((w) => d.includes(w));
    onChange(
      ordered.length && p
        ? { day: ordered.join("/"), time: formatTime(next.start ?? start, next.length ?? length), location: p, programme: next.programme ?? programme }
        : null,
    );
  };

  return (
    <div className="class-picker">
      {classes.map((c) => (
        <button
          type="button"
          key={c.key}
          className={`class-card-pick${c.key === pickedKey && !building ? " on" : ""}`}
          onClick={() => {
            setBuilding(false);
            onChange({ day: c.day, time: c.time, location: c.location, programme: c.programme });
          }}
        >
          <span>
            <b>
              {shortDays(c.day)} {c.time}
            </b>
            <small>
              {c.location} · {c.programme || "Class"} ·{" "}
              {c.names.length > 2 ? `${c.names.length} swimmers` : c.names.join(", ")}
            </small>
          </span>
          {c.key === pickedKey && !building && <span aria-hidden="true">✓</span>}
        </button>
      ))}
      <button
        type="button"
        className={`class-card-pick new${building ? " on" : ""}`}
        onClick={() => {
          setBuilding(true);
          emit({});
        }}
      >
        <span>
          <b>+ New class</b>
          <small>Pick the day, time and place</small>
        </span>
      </button>

      {building && (
        <div className="new-class">
          <div className="pick-label">Day</div>
          <div className="chip-row">
            {WEEK_DAYS.map((d) => {
              const on = days.includes(d);
              return (
                <button
                  type="button"
                  key={d}
                  className={`chip${on ? " on" : ""}`}
                  aria-pressed={on}
                  onClick={() => {
                    const next = on ? days.filter((x) => x !== d) : [...days, d];
                    setDays(next);
                    emit({ days: next });
                  }}
                >
                  {d.slice(0, 3)}
                </button>
              );
            })}
          </div>
          <div className="pick-two">
            <label>
              <span className="pick-label">Starts</span>
              <select
                className="pick-select"
                value={start}
                onChange={(e) => {
                  setStart(Number(e.target.value));
                  emit({ start: Number(e.target.value) });
                }}
              >
                {STARTS.map((m) => (
                  <option key={m} value={m}>
                    {formatTime(m, 0).split("–")[0].replace(/(am|pm)$/, "")}
                    {m < 720 ? "am" : "pm"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="pick-label">Length</span>
              <select
                className="pick-select"
                value={length}
                onChange={(e) => {
                  setLength(Number(e.target.value));
                  emit({ length: Number(e.target.value) });
                }}
              >
                {LENGTHS.map((l) => (
                  <option key={l} value={l}>
                    {l} min
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            <span className="pick-label">Place</span>
            <select
              className="pick-select"
              value={place}
              onChange={(e) => {
                setPlace(e.target.value);
                emit({ place: e.target.value });
              }}
            >
              {places.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
              <option value="__other">Somewhere new…</option>
            </select>
          </label>
          {place === "__other" && (
            <input
              className="pick-select"
              placeholder="Name of the new place"
              value={otherPlace}
              onChange={(e) => {
                setOtherPlace(e.target.value);
                emit({ otherPlace: e.target.value });
              }}
            />
          )}
          <div className="pick-label">Type</div>
          <div className="chip-row">
            {["Private", "Group"].map((p) => (
              <button
                type="button"
                key={p}
                className={`chip${programme === p ? " on" : ""}`}
                aria-pressed={programme === p}
                onClick={() => {
                  setProgramme(p);
                  emit({ programme: p });
                }}
              >
                {p}
              </button>
            ))}
          </div>
          {value && (
            <p className="skills-hint">
              New class: {value.day} {value.time} at {value.location}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
