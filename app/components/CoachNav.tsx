"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Brand from "./Brand";
import { supabase } from "../../lib/supabase";

const TABS = [
  { href: "/", label: "Classes" },
  { href: "/attendance", label: "Attendance" },
  { href: "/admin/accounts", label: "Accounts" },
  { href: "/parent", label: "Parents" },
  { href: "/account", label: "Password" },
];

// The same top bar on every coach page: logo, log out, and tabs to move between pages.
export default function CoachNav() {
  const path = usePathname();
  const router = useRouter();
  return (
    <div className="coach-nav">
      <div className="coach-nav-top">
        <Brand />
        <button
          className="btn btn-outline btn-sm header-action"
          onClick={async () => {
            await supabase.auth.signOut();
            router.replace("/login");
          }}
        >
          Log out
        </button>
      </div>
      <nav className="coach-tabs" aria-label="Coach pages">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={`coach-tab${path === t.href ? " on" : ""}`}
            aria-current={path === t.href ? "page" : undefined}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
