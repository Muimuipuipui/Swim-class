"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { OWNER_EMAIL } from "../../lib/auth";
import CoachNav from "../components/CoachNav";

const inputStyle = {
  width: "100%",
  border: "2px solid var(--line)",
  borderRadius: "14px",
  padding: "12px 14px",
  fontSize: "16px",
  fontFamily: "inherit",
  color: "var(--ink)",
  background: "#fff",
  marginBottom: "12px",
} as const;

export default function AccountPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "working" | "error" | "success">(
    "idle"
  );
  const [message, setMessage] = useState("");
  const [isCoach, setIsCoach] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.replace("/login");
        return;
      }
      setIsCoach(data.user.email === OWNER_EMAIL);
      setAuthChecked(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!session?.user) {
          router.replace("/login");
          return;
        }
        setAuthChecked(true);
      }
    );

    return () => subscription.subscription.unsubscribe();
  }, [router]);

  const changePassword = async () => {
    if (!password) return;
    setStatus("working");
    setMessage("");

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }

    setStatus("success");
    setMessage("Password updated.");
    setPassword("");
  };

  if (!authChecked) {
    return (
      <div className="stage">
        <div className="phone">
          <div className="phone-body">
            <div className="card">
              <p>Loading…</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="stage">
      <div className="phone">
        {isCoach && <CoachNav />}
        {!isCoach && (
          <div className="phone-header">
            <Link href="/parent" className="back-link">‹ Back to my swimmer</Link>
          </div>
        )}
        <div className="phone-header">
          <div>
            <h2>Change Password</h2>
            <div className="sub">Set a new password for your account</div>
          </div>
        </div>
        <div className="phone-body">
          <div className="card">
            <div className="kicker">New password</div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={inputStyle}
            />
            <button
              className="btn btn-coral btn-block"
              onClick={changePassword}
              disabled={status === "working" || !password}
            >
              {status === "working" ? "Saving…" : "Save password"}
            </button>
            {status === "error" && (
              <p style={{ marginTop: "10px", fontSize: "13px", color: "var(--red)" }}>
                {message}
              </p>
            )}
            {status === "success" && (
              <p style={{ marginTop: "10px", fontSize: "13px", color: "var(--green)" }}>
                {message}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
