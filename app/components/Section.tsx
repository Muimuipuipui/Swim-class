"use client";

import type { ReactNode } from "react";

// A card that starts folded: just its title and a one-line summary.
// Tap the header to open it.
export default function Section({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string;
  summary: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className={`card fold${open ? " open" : ""}`}>
      <button className="fold-head" onClick={onToggle} aria-expanded={open}>
        <span className="fold-text">
          <span className="section-title">{title}</span>
          {!open && <span className="fold-summary">{summary}</span>}
        </span>
        <span className="fold-chev" aria-hidden="true">›</span>
      </button>
      {open && <div className="fold-body">{children}</div>}
    </div>
  );
}
