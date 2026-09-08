"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { OWNER_EMAIL } from "../../../lib/auth";

const inputStyle = {
  width: "100%",
  border: "1.5px solid var(--line)",
  borderRadius: "8px",
  padding: "10px 12px",
  fontSize: "14px",
  fontFamily: "inherit",
  color: "var(--ink)",
  background: "#fff",
  marginBottom: "12px",
} as const;

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "working" | "error">("idle");
  const [message, setMessage] = useState("");

  const setNewPassword = async () => {
    if (!password) return;
    setStatus("working");
    setMessage("");

    const { data, error } = await supabase.auth.updateUser({ password });

    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }

    router.replace(data.user?.email === OWNER_EMAIL ? "/" : "/parent");
  };

  return (
    <div className="stage">
      <div className="phone">
        <div className="phone-header">
          <div>
            <h2>Set a password</h2>
            <div className="sub">Choose a password for future logins</div>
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
              onClick={setNewPassword}
              disabled={status === "working" || !password}
            >
              {status === "working" ? "Saving…" : "Save password"}
            </button>
            {status === "error" && (
              <p style={{ marginTop: "10px", fontSize: "13px", color: "var(--red)" }}>
                {message}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
