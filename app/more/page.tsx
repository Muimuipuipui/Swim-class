"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CoachNav from "../components/CoachNav";
import Brand from "../components/Brand";
import { supabase } from "../../lib/supabase";
import { isOwnerEmail } from "../../lib/auth";

const ITEMS = [
  { href: "/admin/accounts", label: "Parent accounts", hint: "Create logins and link them to swimmers" },
  { href: "/parent", label: "Parent view", hint: "See the app the way a parent does" },
  { href: "/account", label: "Change password", hint: "Your own coach login" },
];

// Things the coach uses once in a while, kept off the poolside screens.
export default function MorePage() {
  const router = useRouter();
  const [ok, setOk] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user || !isOwnerEmail(data.user.email)) router.replace("/login");
      else setOk(true);
    });
  }, [router]);

  return (
    <div className="stage">
      <div className="phone">
        <div className="top-band">
          <h2>More</h2>
        </div>
        <div className="phone-body">
          {ok ? (
            <>
              <div className="menu-list">
                {ITEMS.map((item) => (
                  <Link key={item.href} className="menu-item" href={item.href}>
                    <span>
                      {item.label}
                      <small>{item.hint}</small>
                    </span>
                    <span className="chev">›</span>
                  </Link>
                ))}
                <button
                  className="menu-item danger"
                  onClick={async () => {
                    await supabase.auth.signOut();
                    router.replace("/login");
                  }}
                >
                  Log out
                </button>
              </div>
              <div style={{ marginTop: 24, display: "flex", justifyContent: "center", opacity: 0.8 }}>
                <Brand />
              </div>
            </>
          ) : (
            <p className="muted">Loading…</p>
          )}
        </div>
        <CoachNav />
      </div>
    </div>
  );
}
