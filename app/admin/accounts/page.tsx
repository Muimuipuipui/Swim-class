"use client";

import { useCallback, useEffect, useState } from "react";
import CoachNav from "../../components/CoachNav";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { isOwnerEmail } from "../../../lib/auth";

type KidRef = { id: string; name: string };
type Kid = KidRef & { email: string | null };
type Account = {
  id: string;
  email: string;
  createdAt: string;
  lastSignIn: string | null;
  isCoach: boolean;
  kids: KidRef[];
};
type Data = { accounts: Account[]; kids: Kid[]; waiting: Kid[] };
type Notice = { tone: "ok" | "error"; text: string; password?: string; email?: string };

async function token() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}

async function api(method: "GET" | "POST", body?: object) {
  const res = await fetch("/api/admin/accounts", {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Something went wrong");
  return json;
}

function when(iso: string | null) {
  if (!iso) return "Never logged in";
  const d = new Date(iso);
  return `Last logged in ${d.toLocaleDateString("en-SG", { day: "numeric", month: "short", timeZone: "Asia/Singapore" })}`;
}

// Shows a password once so the coach can copy it and send it to the parent.
function PasswordNotice({ n, onClose }: { n: Notice; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Login for ${n.email}\nPassword: ${n.password}\n${window.location.origin}/login`;
  return (
    <div className={`acct-notice ${n.tone}`}>
      <div>{n.text}</div>
      {n.password && (
        <>
          <div className="acct-password">{n.password}</div>
          <p className="acct-small">
            Send this to the parent. They can change it any time from &quot;Forgot password&quot; on the login page.
          </p>
          <div className="acct-actions">
            <button
              className="btn btn-sm btn-primary"
              onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}
            >
              {copied ? "Copied" : "Copy login details"}
            </button>
            <button className="btn btn-sm acct-ghost" onClick={onClose}>Done</button>
          </div>
        </>
      )}
    </div>
  );
}

function AccountCard({
  a,
  kids,
  busy,
  run,
}: {
  a: Account;
  kids: Kid[];
  busy: boolean;
  run: (label: string, fn: () => Promise<Notice | void>) => void;
}) {
  const [pick, setPick] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const others = kids.filter((k) => !a.kids.some((m) => m.id === k.id));
  const owner = (k: Kid) => (k.email ? ` (now with ${k.email})` : "");

  const act = (label: string, fn: () => Promise<Notice | void>) =>
    run(label, async () => {
      const n = await fn();
      if (n) setNotice(n);
    });

  return (
    <div className="card acct-card">
      <div className="acct-head">
        <div style={{ minWidth: 0 }}>
          <div className="acct-email">{a.email}</div>
          <div className="acct-small">{when(a.lastSignIn)}</div>
        </div>
        <span className={a.isCoach ? "pill pill-sun" : "pill pill-green"}>{a.isCoach ? "Coach" : "Parent"}</span>
      </div>

      {!a.isCoach && (
        <>
          <div className="acct-label">Kids they can see</div>
          {a.kids.length === 0 && <p className="acct-small">No kids linked yet, so this parent sees an empty page.</p>}
          <div className="acct-kids">
            {a.kids.map((k) => (
              <span key={k.id} className="acct-kid">
                {k.name}
                <button
                  aria-label={`Unlink ${k.name}`}
                  disabled={busy}
                  onClick={() =>
                    act(`Unlinking ${k.name}`, async () => {
                      await api("POST", { action: "unlink", studentId: k.id });
                    })
                  }
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          {others.length > 0 && (
            <div className="acct-link-row">
              <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Child to link">
                <option value="">Link a child…</option>
                {others.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                    {owner(k)}
                  </option>
                ))}
              </select>
              <button
                className="btn btn-sm btn-primary"
                disabled={!pick || busy}
                onClick={() =>
                  act("Linking", async () => {
                    await api("POST", { action: "link", studentId: pick, email: a.email });
                    setPick("");
                  })
                }
              >
                Link
              </button>
            </div>
          )}
        </>
      )}

      <div className="acct-label">Password</div>
      <div className="acct-actions">
        <button
          className="btn btn-sm acct-ghost"
          disabled={busy}
          onClick={() =>
            act("Sending reset email", async () => {
              const { error } = await supabase.auth.resetPasswordForEmail(a.email, {
                redirectTo: `${window.location.origin}/auth/reset-password`,
              });
              if (error) throw error;
              return { tone: "ok", text: `Sent a "set your password" email to ${a.email}.` };
            })
          }
        >
          Email a reset link
        </button>
        {!a.isCoach && (
          <button
            className="btn btn-sm acct-ghost"
            disabled={busy}
            onClick={() =>
              act("Making a new password", async () => {
                const r = await api("POST", { action: "set_password", userId: a.id });
                return { tone: "ok", text: "New password set. The old one no longer works.", password: r.password, email: a.email };
              })
            }
          >
            Make a new password
          </button>
        )}
      </div>
      {notice && <PasswordNotice n={notice} onClose={() => setNotice(null)} />}
    </div>
  );
}

export default function AdminAccountsPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [created, setCreated] = useState<Notice | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user || !isOwnerEmail(data.user.email)) router.replace("/login");
      else setReady(true);
    });
  }, [router]);

  const load = useCallback(
    () =>
      api("GET")
        .then((d: Data) => {
          setData(d);
          setLoadError("");
        })
        .catch((e) => setLoadError(e instanceof Error ? e.message : "Could not load accounts")),
    [],
  );

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label);
    setError("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy("");
    }
  };

  const create = (forEmail = email) =>
    run("Creating login", async () => {
      const r = await api("POST", { action: "create", email: forEmail, password: password || undefined });
      setCreated({
        tone: "ok",
        text: `Login created for ${r.email}.`,
        password: r.password,
        email: r.email,
      });
      setEmail("");
      setPassword("");
    });

  if (!ready) {
    return (
      <div className="stage">
        <div className="phone">
          <div className="phone-body">
            <div className="card"><p>Loading…</p></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="stage">
      <div className="phone">
        <CoachNav />
        <div className="phone-header">
          <div>
            <h2>Accounts</h2>
            <div className="sub">Who can log in, and which kids they see</div>
          </div>
        </div>
        <div className="phone-body">
          {busy && <div className="acct-busy">{busy}…</div>}
          {error && <div className="acct-notice error">{error}</div>}

          <div className="card">
            <div className="kicker">Add a parent login</div>
            <input
              className="acct-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="parent@example.com"
              autoComplete="off"
            />
            <input
              className="acct-input"
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (leave empty to make one)"
              autoComplete="off"
            />
            <button className="btn btn-coral btn-block" onClick={() => create()} disabled={!!busy || !email}>
              Create login
            </button>
            {created && <PasswordNotice n={created} onClose={() => setCreated(null)} />}
          </div>

          {data && data.waiting.length > 0 && (
            <div className="card">
              <div className="kicker">Kids whose parent can&apos;t log in yet</div>
              {data.waiting.map((k) => (
                <div key={k.id} className="acct-waiting">
                  <div style={{ minWidth: 0 }}>
                    <strong>{k.name}</strong>
                    <div className="acct-small">{k.email}</div>
                  </div>
                  <button className="btn btn-sm btn-primary" disabled={!!busy} onClick={() => create(k.email ?? "")}>
                    Create login
                  </button>
                </div>
              ))}
            </div>
          )}

          {loadError && (
            <div className="acct-notice error">
              {loadError}{" "}
              <button className="btn btn-sm acct-ghost" onClick={load}>Try again</button>
            </div>
          )}
          {!data && !loadError && <div className="card"><p className="muted">Loading accounts…</p></div>}

          {data && (
            <>
              <div className="acct-count">
                {data.accounts.length} {data.accounts.length === 1 ? "login" : "logins"}
              </div>
              {data.accounts.map((a) => (
                <AccountCard key={a.id} a={a} kids={data.kids} busy={!!busy} run={run} />
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
