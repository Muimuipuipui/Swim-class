"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { OWNER_EMAIL } from "../../lib/auth";

function destinationForEmail(email: string | null | undefined): string {
  return email === OWNER_EMAIL ? "/" : "/parent";
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        router.replace(destinationForEmail(data.user.email));
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) {
          router.replace(destinationForEmail(session.user.email));
        }
      }
    );

    return () => subscription.subscription.unsubscribe();
  }, [router]);

  const sendLoginLink = async () => {
    if (!email) return;
    setStatus("sending");
    setErrorMessage("");

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo:
          typeof window !== "undefined"
            ? `${window.location.origin}/login`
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
            <h2>Parent Login</h2>
            <div className="sub">We&apos;ll email you a login link</div>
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
              disabled={status === "sending" || !email}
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
