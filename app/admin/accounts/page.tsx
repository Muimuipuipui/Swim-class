"use client";

import { useCallback, useEffect, useState } from "react";
import CoachNav from "../../components/CoachNav";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { isOwnerEmail } from "../../../lib/auth";

type KidRef = { id: string; name: string };
type Kid = KidRef & { email: string | null; extraEmails?: string[] };
type Account = {
  id: string;
  email: string;
  createdAt: string;
  lastSignIn: string | null;
  isCoach: boolean;
  kids: KidRef[];
};
type Data = { accounts: Account[]; kids: Kid[]; waiting: Kid[]; extraParentsReady?: boolean };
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
  logins,
  busy,
  run,
}: {
  a: Account;
  kids: Kid[];
  logins: Set<string>;
  busy: boolean;
  run: (label: string, fn: () => Promise<Notice | void>) => void;
}) {
  const [pick, setPick] = useState("");
  const [otherEmail, setOtherEmail] = useState("");
  const typedOther = otherEmail.trim().toLowerCase();
  const otherValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(typedOther) && typedOther !== a.email.toLowerCase();
  // Everyone else who can see this family's kids (mum, dad, grandma...).
  const myKids = kids.filter((k) => a.kids.some((m) => m.id === k.id));
  const coParents = Array.from(
    new Set(myKids.flatMap((k) => [k.email ?? "", ...(k.extraEmails ?? [])].map((e) => e.trim().toLowerCase()))),
  ).filter((e) => e && e !== a.email.toLowerCase());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [open, setOpen] = useState(false);
  const others = kids.filter((k) => !a.kids.some((m) => m.id === k.id));
  const owner = (k: Kid) => (k.email ? ` (now with ${k.email})` : "");

  const act = (label: string, fn: () => Promise<Notice | void>) =>
    run(label, async () => {
      const n = await fn();
      if (n) setNotice(n);
    });

  return (
    <div className="card acct-card">
      <button className="acct-head acct-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Avatars names={a.isCoach ? ["Coach"] : a.kids.map((k) => k.name)} />
        <div style={{ minWidth: 0, flex: 1, textAlign: "left" }}>
          <div className="acct-email">{a.isCoach ? "You (coach)" : a.kids.length ? familyName(a.kids.map((k) => k.name)) : "No kids linked"}</div>
          <div className="acct-small">{a.email}</div>
          <div className="acct-small">{when(a.lastSignIn)}</div>
        </div>
        <span className="chev" aria-hidden="true">{open ? "⌄" : "›"}</span>
      </button>
      {open && (<>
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
                      await api("POST", { action: "unlink", studentId: k.id, email: a.email });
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

          {a.kids.length > 0 && (
            <>
              <div className="acct-label">Other parents</div>
              {coParents.length === 0 ? (
                <p className="acct-small">Only this login can see {familyName(a.kids.map((k) => k.name))}.</p>
              ) : (
                <div className="acct-kids">
                  {coParents.map((e) => (
                    <span key={e} className="acct-kid acct-coparent">
                      {e}
                      <span className="acct-small">{logins.has(e) ? "can log in" : "no login yet"}</span>
                    </span>
                  ))}
                </div>
              )}
              <div className="acct-link-row">
                <input
                  className="acct-input"
                  style={{ margin: 0, flex: 1, minWidth: 0 }}
                  type="email"
                  value={otherEmail}
                  onChange={(e) => setOtherEmail(e.target.value)}
                  placeholder="Another parent's email"
                  aria-label="Another parent's email"
                  autoComplete="off"
                />
                <button
                  className="btn btn-sm btn-primary"
                  disabled={!otherValid || busy}
                  onClick={() =>
                    act("Adding parent", async () => {
                      const names = familyName(a.kids.map((k) => k.name));
                      await api("POST", { action: "add_parent", email: typedOther, studentIds: a.kids.map((k) => k.id) });
                      setOtherEmail("");
                      try {
                        const r = await api("POST", { action: "create", email: typedOther });
                        return {
                          tone: "ok",
                          text: `Login made for ${r.email}. They now see ${names}.`,
                          password: r.password,
                          email: r.email,
                        };
                      } catch (e) {
                        if (!/already a login/i.test(e instanceof Error ? e.message : "")) throw e;
                        return { tone: "ok", text: `${typedOther} already had a login. They now see ${names} too.` };
                      }
                    })
                  }
                >
                  Add parent
                </button>
              </div>
              <p className="acct-small">Gives them their own login to see the same kids.</p>
            </>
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
      </>)}
      {notice && <PasswordNotice n={notice} onClose={() => setNotice(null)} />}
    </div>
  );
}

// "Zayden & Zaylynn", "Ella, Evans & Oli".
function familyName(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

// Little round initials, one per kid, overlapping like a family photo.
function Avatars({ names }: { names: string[] }) {
  const colors = ["#0E9AA7", "#FFC845", "#FF7A59", "#2EBE4F"];
  return (
    <span className="avatars" aria-hidden="true">
      {(names.length ? names : ["?"]).slice(0, 3).map((n, i) => (
        <span key={i} className="avatar" style={{ background: colors[i % colors.length] }}>
          {n.charAt(0).toUpperCase()}
        </span>
      ))}
    </span>
  );
}

// One family whose parent email is on file but has no login yet: one tap to create it.
function FamilyCard({ email, kids, busy, onCreate }: { email: string; kids: Kid[]; busy: boolean; onCreate: (email: string) => void }) {
  return (
    <div className="card family-card">
      <Avatars names={kids.map((k) => k.name)} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="acct-email">{familyName(kids.map((k) => k.name))}</div>
        <div className="acct-small">{email}</div>
      </div>
      <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => onCreate(email)}>
        Create login
      </button>
    </div>
  );
}

// One kid whose parent can't log in yet. With an email on file it is one tap; without one,
// type the parent's email, which links the kid to it and creates the login.
function WaitingRow({
  kid,
  busy,
  onCreate,
}: {
  kid: Kid;
  busy: boolean;
  onCreate: (email: string, linkStudentId?: string) => Promise<void>;
}) {
  const [typed, setTyped] = useState("");
  const email = typed.trim().toLowerCase();
  const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  return (
    <div className="card family-card" style={{ flexWrap: "wrap" }}>
      <Avatars names={[kid.name]} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="acct-email">{kid.name}</div>
        <div className="acct-small">Type the parent&apos;s email to make their login</div>
      </div>
      <div style={{ display: "flex", gap: 6, width: "100%" }}>
        <input
          className="acct-input"
          style={{ margin: 0, flex: 1, minWidth: 0 }}
          type="email"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Parent's email"
          aria-label={`Parent email for ${kid.name}`}
          autoComplete="off"
        />
        <button
          className="btn btn-sm btn-primary"
          disabled={busy || !valid}
          onClick={() => onCreate(email, kid.id)}
        >
          Create login
        </button>
      </div>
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
  const [tab, setTab] = useState<"need" | "have" | "add">("need");
  const [query, setQuery] = useState("");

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

  // linkStudentId: a swimmer with no parent email yet. Save the typed email on them first,
  // so the new login sees them. If that email already has a login, linking is all it takes.
  const create = (forEmail = email, linkStudentId?: string) =>
    run(linkStudentId ? "Saving email and creating login" : "Creating login", async () => {
      if (linkStudentId) await api("POST", { action: "link", studentId: linkStudentId, email: forEmail });
      try {
        const r = await api("POST", { action: "create", email: forEmail, password: password || undefined });
        setCreated({ tone: "ok", text: `Login created for ${r.email}.`, password: r.password, email: r.email });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        if (!linkStudentId || !/already a login/i.test(msg)) throw e;
        setCreated({ tone: "ok", text: `${forEmail} already has a login, so the swimmer was added to it.` });
      }
      setEmail("");
      setPassword("");
      window.scrollTo({ top: 0, behavior: "smooth" });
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

  const q = query.trim().toLowerCase();
  const match = (names: string[], mail: string) => !q || `${names.join(" ")} ${mail}`.toLowerCase().includes(q);
  const waiting = data?.waiting ?? [];
  const families = Array.from(
    waiting
      .filter((k) => k.email)
      .reduce((m, k) => m.set(k.email!.toLowerCase(), [...(m.get(k.email!.toLowerCase()) ?? []), k]), new Map<string, Kid[]>()),
  )
    .map(([mail, kids]) => ({ mail, kids: kids.sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => a.kids[0].name.localeCompare(b.kids[0].name))
    .filter((f) => match(f.kids.map((k) => k.name), f.mail));
  const noEmail = waiting
    .filter((k) => !k.email)
    .sort((a, b) => a.name.localeCompare(b.name))
    .filter((k) => match([k.name], ""));
  const parents = (data?.accounts ?? [])
    .filter((a) => !a.isCoach)
    .sort((a, b) => (a.kids[0]?.name ?? "~").localeCompare(b.kids[0]?.name ?? "~"))
    .filter((a) => match(a.kids.map((k) => k.name), a.email));
  const coach = (data?.accounts ?? []).filter((a) => a.isCoach);
  const logins = new Set((data?.accounts ?? []).map((a) => a.email.toLowerCase()));
  const needCount = families.length + noEmail.length;

  return (
    <div className="stage">
      <div className="phone">
        <div className="top-band">
          <h2>Parent accounts</h2>
          <div className="sub">
            {data
              ? `${data.accounts.filter((a) => !a.isCoach).length} parents can log in · ${
                  new Set(waiting.map((k) => k.email?.toLowerCase() || k.id)).size
                } still need a login`
              : "Who can log in, and which kids they see"}
          </div>
        </div>
        <div className="phone-body">
          {busy && <div className="acct-busy">{busy}…</div>}
          {error && <div className="acct-notice error">{error}</div>}
          {created && <PasswordNotice n={created} onClose={() => setCreated(null)} />}

          <div className="seg" role="tablist" aria-label="Accounts">
            {([
              ["need", `Need a login${data ? ` (${new Set(waiting.map((k) => k.email?.toLowerCase() || k.id)).size})` : ""}`],
              ["have", `Can log in${data ? ` (${data.accounts.filter((a) => !a.isCoach).length})` : ""}`],
              ["add", "+ Add"],
            ] as const).map(([key, label]) => (
              <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? "on" : ""} onClick={() => setTab(key)}>
                {label}
              </button>
            ))}
          </div>

          {tab !== "add" && (
            <input
              className="search-box"
              type="search"
              placeholder="Search by swimmer or email"
              aria-label="Search accounts"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}

          {loadError && (
            <div className="acct-notice error">
              {loadError}{" "}
              <button className="btn btn-sm acct-ghost" onClick={load}>Try again</button>
            </div>
          )}
          {!data && !loadError && <div className="card"><p className="muted">Loading accounts…</p></div>}

          {data && tab === "need" && (
            <>
              {needCount === 0 && (
                <div className="card"><p className="muted">{q ? "Nobody matches that search." : "Every family can log in. 🎉"}</p></div>
              )}
              {families.length > 0 && (
                <>
                  <div className="letter">Ready to create · {families.length}</div>
                  {families.map((f) => (
                    <FamilyCard key={f.mail} email={f.mail} kids={f.kids} busy={!!busy} onCreate={(e) => create(e)} />
                  ))}
                </>
              )}
              {noEmail.length > 0 && (
                <>
                  <div className="letter">Need a parent email · {noEmail.length}</div>
                  {noEmail.map((k) => (
                    <WaitingRow key={k.id} kid={k} busy={!!busy} onCreate={(e, id) => create(e, id)} />
                  ))}
                </>
              )}
            </>
          )}

          {data && tab === "have" && (
            <>
              {parents.length === 0 && <div className="card"><p className="muted">{q ? "Nobody matches that search." : "No parent logins yet."}</p></div>}
              {parents.map((a) => (
                <AccountCard key={a.id} a={a} kids={data.kids} logins={logins} busy={!!busy} run={run} />
              ))}
              {!q && coach.map((a) => (
                <AccountCard key={a.id} a={a} kids={data.kids} logins={logins} busy={!!busy} run={run} />
              ))}
              <p className="skills-hint" style={{ textAlign: "center" }}>Tap a family to link kids, add another parent or reset their password.</p>
            </>
          )}

          {tab === "add" && (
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
              <p className="acct-small" style={{ marginTop: 8 }}>
                Then link their kids on the Can log in tab.
              </p>
            </div>
          )}
        </div>
        <CoachNav />
      </div>
    </div>
  );
}
