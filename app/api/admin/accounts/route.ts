import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createSupabaseAdminClient } from "../../../../lib/supabaseAdmin";
import { verifyOwnerFromRequest } from "../../../../lib/verifyOwner";
import { isOwnerEmail } from "../../../../lib/auth";

// Coach-only account admin, so the coach never has to open Supabase.
// GET  -> every login account, which kids are linked to it, and every kid.
// POST -> one action: create, set_password, link, unlink.
// Kids are linked to a parent login by students.email (the main parent), and any number of
// extra parents in the student_parents table (supabase/extra-parents.sql).

type Kid = { id: string; name: string; email: string | null; extraEmails: string[] };

const norm = (e: string | null | undefined) => (e ?? "").trim().toLowerCase();

// Extra parent emails per swimmer. Empty when supabase/extra-parents.sql has not been run yet.
async function extraParents(admin: ReturnType<typeof createSupabaseAdminClient>) {
  const { data, error } = await admin.from("student_parents").select("student_id, email");
  const byKid = new Map<string, string[]>();
  if (error) return { byKid, ready: false };
  for (const r of data ?? []) byKid.set(r.student_id, [...(byKid.get(r.student_id) ?? []), norm(r.email)]);
  return { byKid, ready: true };
}

const NOT_READY = "The database needs a one-time update before a second parent can be added.";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

// Unambiguous letters and digits. 20 characters is well over 100 bits of entropy.
const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function generatePassword(length = 20): string {
  const alphabet = PASSWORD_ALPHABET;
  const limit = 256 - (256 % alphabet.length);
  const chars: string[] = [];
  while (chars.length < length) {
    for (const byte of randomBytes(length)) {
      if (byte >= limit) continue;
      chars.push(alphabet[byte % alphabet.length]);
      if (chars.length === length) break;
    }
  }
  return chars.join("");
}

async function blockCoachAccount(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  userId: string,
) {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user) return bad("Account not found.", 404);
  if (isOwnerEmail(data.user.email)) {
    return bad("The coach account can't be changed from here.", 403);
  }
  return null;
}

async function allUsers(admin: ReturnType<typeof createSupabaseAdminClient>) {
  const users = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 200) break;
  }
  return users;
}

export async function GET(req: NextRequest) {
  if (!(await verifyOwnerFromRequest(req))) return bad("Not authorized", 403);
  const admin = createSupabaseAdminClient();

  try {
    const [users, kidsRes, extras] = await Promise.all([
      allUsers(admin),
      admin.from("students").select("id, name, email").order("name"),
      extraParents(admin),
    ]);
    if (kidsRes.error) return bad(kidsRes.error.message, 500);
    const kids: Kid[] = ((kidsRes.data ?? []) as Omit<Kid, "extraEmails">[]).map((k) => ({
      ...k,
      extraEmails: (extras.byKid.get(k.id) ?? []).filter((e) => e !== norm(k.email)),
    }));
    const sees = (k: Kid, email: string | null | undefined) =>
      !!norm(email) && (norm(k.email) === norm(email) || k.extraEmails.includes(norm(email)));

    const accounts = users
      .map((u) => ({
        id: u.id,
        email: u.email ?? "",
        createdAt: u.created_at,
        lastSignIn: u.last_sign_in_at ?? null,
        isCoach: isOwnerEmail(u.email),
        kids: kids.filter((k) => sees(k, u.email)).map((k) => ({ id: k.id, name: k.name })),
      }))
      .sort((a, b) => Number(b.isCoach) - Number(a.isCoach) || a.email.localeCompare(b.email));

    // Kids whose parent email has no login yet.
    const loginEmails = new Set(users.map((u) => norm(u.email)));
    // Every kid nobody can log in for: no parent email yet, or only emails with no login.
    const waiting = kids.filter((k) => ![k.email, ...k.extraEmails].some((e) => norm(e) && loginEmails.has(norm(e))));

    return NextResponse.json({ accounts, kids, waiting, extraParentsReady: extras.ready });
  } catch (err) {
    return bad(err instanceof Error ? err.message : "Could not load accounts", 500);
  }
}

export async function POST(req: NextRequest) {
  if (!(await verifyOwnerFromRequest(req))) return bad("Not authorized", 403);
  const admin = createSupabaseAdminClient();
  const body = await req.json().catch(() => ({}));
  const action = body.action as string;

  if (action === "create") {
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad("That email doesn't look right.");
    if (isOwnerEmail(email)) return bad("The coach account can't be changed from here.", 403);
    const password = body.password ? String(body.password) : generatePassword();
    if (password.length < 6) return bad("Passwords need at least 6 characters.");
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) {
      const taken = /already|registered|exists/i.test(error.message);
      return bad(taken ? "There is already a login for that email." : error.message, taken ? 409 : 500);
    }
    return NextResponse.json({ id: data.user?.id, email, password });
  }

  if (action === "set_password") {
    const userId = String(body.userId ?? "");
    if (!userId) return bad("Missing account.");
    const blocked = await blockCoachAccount(admin, userId);
    if (blocked) return blocked;
    const password = body.password ? String(body.password) : generatePassword();
    if (password.length < 6) return bad("Passwords need at least 6 characters.");
    const { error } = await admin.auth.admin.updateUserById(userId, { password });
    if (error) return bad(error.message, 500);
    return NextResponse.json({ password });
  }

  if (action === "link") {
    const studentId = String(body.studentId ?? "");
    if (!studentId) return bad("Missing child.");
    const email = norm(body.email);
    if (!email) return bad("Missing account email.");
    const { error } = await admin.from("students").update({ email }).eq("id", studentId);
    if (error) return bad(error.message, 500);
    // Now the main parent, so drop any duplicate extra-parent row (ignored if the table is missing).
    await admin.from("student_parents").delete().eq("student_id", studentId).eq("email", email);
    return NextResponse.json({ ok: true });
  }

  // Unlink one parent from one kid. Without an email (older screens) the main parent is removed.
  if (action === "unlink") {
    const studentId = String(body.studentId ?? "");
    if (!studentId) return bad("Missing child.");
    const email = norm(body.email);
    const { data: kid, error: kidErr } = await admin.from("students").select("email").eq("id", studentId).single();
    if (kidErr || !kid) return bad("Child not found.", 404);

    if (email && norm(kid.email) !== email) {
      const { error } = await admin.from("student_parents").delete().eq("student_id", studentId).eq("email", email);
      if (error) return bad(error.message, 500);
      return NextResponse.json({ ok: true });
    }

    // Removing the main parent: an extra parent, if any, becomes the main one.
    const extras = await extraParents(admin);
    const next = (extras.byKid.get(studentId) ?? []).find((e) => e !== norm(kid.email)) ?? null;
    const { error } = await admin.from("students").update({ email: next }).eq("id", studentId);
    if (error) return bad(error.message, 500);
    if (next) await admin.from("student_parents").delete().eq("student_id", studentId).eq("email", next);
    return NextResponse.json({ ok: true });
  }

  // Let another parent (e.g. mum and dad) see the same kids with their own login.
  // Kids with no main parent yet get this email as their main one.
  if (action === "add_parent") {
    const email = norm(body.email);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad("That email doesn't look right.");
    if (isOwnerEmail(email)) return bad("The coach account can't be linked as a parent.", 403);
    const ids: string[] = Array.isArray(body.studentIds) ? body.studentIds.map(String).filter(Boolean) : [];
    if (!ids.length) return bad("Pick at least one child.");
    const { data: kids, error } = await admin.from("students").select("id, email").in("id", ids);
    if (error) return bad(error.message, 500);
    const rows = (kids ?? []).filter((k) => norm(k.email) && norm(k.email) !== email).map((k) => ({ student_id: k.id, email }));
    const noMain = (kids ?? []).filter((k) => !norm(k.email)).map((k) => k.id);
    if (rows.length) {
      const { error: insErr } = await admin.from("student_parents").upsert(rows, { onConflict: "student_id,email", ignoreDuplicates: true });
      if (insErr) return bad(/student_parents/.test(insErr.message) ? NOT_READY : insErr.message, 500);
    }
    if (noMain.length) {
      const { error: upErr } = await admin.from("students").update({ email }).in("id", noMain);
      if (upErr) return bad(upErr.message, 500);
    }
    return NextResponse.json({ ok: true });
  }

  return bad("Unknown action.");
}
