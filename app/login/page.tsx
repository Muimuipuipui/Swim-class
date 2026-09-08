"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";

type Role = "coach" | "parent";

export default function LoginPage() {
  const [role, setRole] = useState<Role | null>(null);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const [errorMessage, setErrorMessage] = useState("");

  const sendLoginLink = async () => {
    if (!email || !role) return;
    setStatus("sending");
    setErrorMessage("");

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo:
          typeof window !== "undefined"
            ? `${window.location.origin}/auth/callback?role=${role}`
            : undefined,
      },
    });

    if (error) {
      setStatus("error");
      setErrorMessage(error.message);
      return;
    }

    setStatus("sent");
  };

  return (
    <div className="stage">
      <div className="phone">
        <div className="phone-header">
          <div>
            <h2>Login</h2>
            <div className="sub">We&apos;ll email you a login link</div>
          </div>
        </div>
        <div className="phone-body">
          <div className="card">
            <div className="subtab-row">
              <button
                className={`subtab${role === "coach" ? " active" : ""}`}
                onClick={() => setRole("coach")}
              >
                I&apos;m the Coach
              </button>
              <button
                className={`subtab${role === "parent" ? " active" : ""}`}
                onClick={() => setRole("parent")}
              >
                I&apos;m a Parent
              </button>
            </div>

            <div className="kicker">Email address</div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={{
                width: "100%",
                border: "1.5px solid var(--line)",
                borderRadius: "8px",
                padding: "10px 12px",
                fontSize: "14px",
                fontFamily: "inherit",
                color: "var(--ink)",
                background: "#fff",
                marginBottom: "12px",
              }}
            />
            <button
              className="btn btn-coral btn-block"
              onClick={sendLoginLink}
              disabled={status === "sending" || !email || !role}
            >
              {status === "sending" ? "Sending…" : "Send login link"}
            </button>
            {status === "sent" && (
              <p style={{ marginTop: "10px", fontSize: "13px", color: "var(--green)" }}>
                Check your email for a login link.
              </p>
            )}
            {status === "error" && (
              <p style={{ marginTop: "10px", fontSize: "13px", color: "var(--red)" }}>
                {errorMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
