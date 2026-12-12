"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Today", icon: "🏊", match: (p: string) => p === "/" },
  { href: "/students", label: "Students", icon: "👧", match: (p: string) => p.startsWith("/student") },
  { href: "/attendance", label: "Attendance", icon: "✅", match: (p: string) => p === "/attendance" },
  {
    href: "/more",
    label: "More",
    icon: "☰",
    match: (p: string) => ["/more", "/admin/accounts", "/account", "/parent"].includes(p),
  },
];

// The tab bar along the bottom of every coach page, within thumb reach on a phone.
// `active` lights a tab other than the page's own, e.g. Today while a swimmer opened from Today is showing.
export default function CoachNav({ active }: { active?: string } = {}) {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Coach pages">
      {TABS.map((t) => {
        const on = active ? t.href === active : t.match(path);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`tabbar-tab${on ? " on" : ""}`}
            aria-current={on ? "page" : undefined}
          >
            <span className="tabbar-icon" aria-hidden="true">{t.icon}</span>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
