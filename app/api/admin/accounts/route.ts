import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createSupabaseAdminClient } from "../../../../lib/supabaseAdmin";
import { verifyOwnerFromRequest } from "../../../../lib/verifyOwner";
import { isOwnerEmail } from "../../../../lib/auth";

// Coach-only account admin, so the coach never has to open Supabase.
// GET  -> every login account, which kids are linked to it, and every kid.
// POST -> one action: create, set_password, link, unlink.
// Kids are linked to a parent login by students.email (same as the parent page uses).

type Kid = { id: string; name: string; email: string | null };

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
    const [users, kidsRes] = await Promise.all([
      allUsers(admin),
      admin.from("students").select("id, name, email").order("name"),
    ]);
    if (kidsRes.error) return bad(kidsRes.error.message, 500);
    const kids = (kidsRes.data ?? []) as Kid[];
    const norm = (e: string | null | undefined) => (e ?? "").trim().toLowerCase();

    const accounts = users
      .map((u) => ({
        id: u.id,
        email: u.email ?? "",
        createdAt: u.created_at,
        lastSignIn: u.last_sign_in_at ?? null,
        isCoach: isOwnerEmail(u.email),
        kids: kids.filter((k) => norm(k.email) && norm(k.email) === norm(u.email)).map((k) => ({ id: k.id, name: k.name })),
      }))
      .sort((a, b) => Number(b.isCoach) - Number(a.isCoach) || a.email.localeCompare(b.email));

    // Kids whose parent email has no login yet.
    const loginEmails = new Set(users.map((u) => norm(u.email)));
    // Every kid whose parent can't log in: no parent email yet, or an email with no login.
    const waiting = kids.filter((k) => !norm(k.email) || !loginEmails.has(norm(k.email)));

    return NextResponse.json({ accounts, kids, waiting });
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

  if (action === "link" || action === "unlink") {
    const studentId = String(body.studentId ?? "");
    if (!studentId) return bad("Missing child.");
    const email = action === "link" ? String(body.email ?? "").trim().toLowerCase() : null;
    if (action === "link" && !email) return bad("Missing account email.");
    const { error } = await admin.from("students").update({ email }).eq("id", studentId);
    if (error) return bad(error.message, 500);
    return NextResponse.json({ ok: true });
  }

  return bad("Unknown action.");
}
