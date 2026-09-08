"use client";

import { useEffect, useState } from "react";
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

type LogEntry = {
  email: string;
  status: "ok" | "error";
  detail: string;
};

async function upsertAccount(
  email: string,
  password: string,
  accessToken: string
): Promise<LogEntry> {
  try {
    const res = await fetch("/api/admin/upsert-account", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json();
    if (!res.ok) {
      return { email, status: "error", detail: body.error ?? "Unknown error" };
    }
    return { email, status: "ok", detail: body.status };
  } catch (err) {
    return {
      email,
      status: "error",
      detail: err instanceof Error ? err.message : "Request failed",
    };
  }
}

export default function AdminAccountsPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [singleStatus, setSingleStatus] = useState<"idle" | "working">("idle");
  const [singleResult, setSingleResult] = useState<LogEntry | null>(null);

  const [bulkStatus, setBulkStatus] = useState<"idle" | "working">("idle");
  const [bulkLog, setBulkLog] = useState<LogEntry[]>([]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user || data.user.email !== OWNER_EMAIL) {
        router.replace("/login");
        return;
      }
      setAuthChecked(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!session?.user || session.user.email !== OWNER_EMAIL) {
          router.replace("/login");
          return;
        }
        setAuthChecked(true);
      }
    );

    return () => subscription.subscription.unsubscribe();
  }, [router]);

  const getAccessToken = async (): Promise<string | null> => {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  };

  const saveSingleAccount = async () => {
    if (!email || !password) return;
    setSingleStatus("working");
    setSingleResult(null);

    const token = await getAccessToken();
    if (!token) {
      setSingleResult({ email, status: "error", detail: "No active session" });
      setSingleStatus("idle");
      return;
    }

    const result = await upsertAccount(email, password, token);
    setSingleResult(result);
    setSingleStatus("idle");
  };

  const resetEveryoneToDefault = async () => {
    setBulkStatus("working");
    setBulkLog([]);

    const token = await getAccessToken();
    if (!token) {
      setBulkLog([{ email: "-", status: "error", detail: "No active session" }]);
      setBulkStatus("idle");
      return;
    }

    const { data, error } = await supabase
      .from("students")
      .select("email")
      .not("email", "is", null);

    if (error) {
      setBulkLog([{ email: "-", status: "error", detail: error.message }]);
      setBulkStatus("idle");
      return;
    }

    const parentEmails = Array.from(
      new Set((data ?? []).map((row) => row.email).filter((e): e is string => !!e))
    );
    const allEmails = Array.from(new Set([OWNER_EMAIL, ...parentEmails]));

    const results: LogEntry[] = [];
    for (const targetEmail of allEmails) {
      const result = await upsertAccount(targetEmail, "password123", token);
      results.push(result);
      setBulkLog([...results]);
    }

    setBulkStatus("idle");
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
        <div className="phone-header">
          <div>
            <h2>Manage Accounts</h2>
            <div className="sub">Owner only — create or reset a login</div>
          </div>
        </div>
        <div className="phone-body">
          <div className="card">
            <div className="kicker">Create or update one account</div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="parent@example.com"
              style={inputStyle}
            />
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              style={inputStyle}
            />
            <button
              className="btn btn-coral btn-block"
              onClick={saveSingleAccount}
              disabled={singleStatus === "working" || !email || !password}
            >
              {singleStatus === "working" ? "Saving…" : "Save account"}
            </button>
            {singleResult && (
              <p
                style={{
                  marginTop: "10px",
                  fontSize: "13px",
                  color:
                    singleResult.status === "ok" ? "var(--green)" : "var(--red)",
                }}
              >
                {singleResult.email}: {singleResult.detail}
              </p>
            )}
          </div>

          <div className="card">
            <div className="kicker">Bulk reset</div>
            <p style={{ fontSize: "12.5px", color: "var(--slate)", marginBottom: "10px" }}>
              Sets your account and every student&apos;s parent email (from the
              students table) to the password <b>password123</b>. Use this once
              to bootstrap logins, then change your own password.
            </p>
            <button
              className="btn btn-outline btn-block"
              onClick={resetEveryoneToDefault}
              disabled={bulkStatus === "working"}
            >
              {bulkStatus === "working"
                ? "Working…"
                : "Set password123 for everyone"}
            </button>
            {bulkLog.length > 0 && (
              <div style={{ marginTop: "10px" }}>
                {bulkLog.map((entry, i) => (
                  <div
                    key={i}
                    style={{
                      fontSize: "12.5px",
                      color:
                        entry.status === "ok" ? "var(--green)" : "var(--red)",
                    }}
                  >
                    {entry.email}: {entry.detail}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
