"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { OWNER_EMAIL } from "../../lib/auth";
import Brand from "../components/Brand";

type Mode = "signin" | "reset";

function destinationForEmail(email: string | null | undefined): string {
  return email === OWNER_EMAIL ? "/" : "/parent";
}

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

const linkButtonStyle = {
  marginTop: "10px",
  background: "none",
  border: 0,
  color: "var(--blue)",
  fontSize: "15px",
  fontWeight: 700,
  minHeight: "44px",
  cursor: "pointer",
  padding: 0,
} as const;

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "working" | "error" | "message">(
    "idle"
  );
  const [message, setMessage] = useState("");

  const switchMode = (next: Mode) => {
    setMode(next);
    setStatus("idle");
    setMessage("");
  };

  const signIn = async () => {
    setStatus("working");
    setMessage("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }

    router.replace(destinationForEmail(data.user?.email));
  };

  const sendResetLink = async () => {
    setStatus("working");
    setMessage("");

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });

    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }

    setStatus("message");
    setMessage("Check your email for a link to set your password.");
  };

  const submit = () => {
    if (mode === "signin") signIn();
    else sendResetLink();
  };

  const submitLabel = mode === "signin" ? "Log in" : "Send reset link";

  return (
    <div className="stage">
      <div className="phone">
        <div className="phone-header">
          <div>
            <Brand />
            <h2 style={{ marginTop: "18px" }}>{mode === "signin" ? "Log in" : "Set your password"}</h2>
            <div className="sub">
              {mode === "signin"
                ? "Log in with your email and password"
                : "We'll email you a link to set your password"}
            </div>
          </div>
        </div>
        <div className="phone-body">
          <div className="card">
            <div className="kicker">Email address</div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={inputStyle}
            />

            {mode === "signin" && (
              <>
                <div className="kicker">Password</div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && email && password) submit();
                  }}
                  placeholder="••••••••"
                  style={inputStyle}
                />
              </>
            )}

            <button
              className="btn btn-coral btn-block"
              onClick={submit}
              disabled={
                status === "working" || !email || (mode === "signin" && !password)
              }
            >
              {status === "working" ? "Working…" : submitLabel}
            </button>

            {mode === "signin" && (
              <button style={linkButtonStyle} onClick={() => switchMode("reset")}>
                Forgot your password, or logging in for the first time?
              </button>
            )}
            {mode === "reset" && (
              <button style={linkButtonStyle} onClick={() => switchMode("signin")}>
                Back to log in
              </button>
            )}

            {status === "error" && (
              <p style={{ marginTop: "10px", fontSize: "13px", color: "var(--red)" }}>
                {message}
              </p>
            )}
            {status === "message" && (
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
