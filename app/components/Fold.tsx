"use client";

import { useState, type ReactNode } from "react";

// A small folding group inside a card: a header with a one-line summary.
// Starts closed unless defaultOpen.
export default function Fold({
  title,
  summary,
  defaultOpen = false,
  children,
}: {
  title: string;
  summary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`group-fold${open ? " open" : ""}`}>
      <button className="group-fold-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="group-fold-text">
          <span className="group-fold-title">{title}</span>
          {summary && <span className="group-fold-summary">{summary}</span>}
        </span>
        <span className="fold-chev" aria-hidden="true">›</span>
      </button>
      {open && <div className="group-fold-body">{children}</div>}
    </div>
  );
}
