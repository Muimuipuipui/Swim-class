import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabaseAdmin";
import { verifyOwnerFromRequest } from "../../../../lib/verifyOwner";

export async function POST(req: NextRequest) {
  const isOwner = await verifyOwnerFromRequest(req);
  if (!isOwner) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { email, password } = await req.json();
  if (!email || !password) {
    return NextResponse.json(
      { error: "email and password are required" },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();

  const { error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (!createError) {
    return NextResponse.json({ status: "created" });
  }

  // Account already exists — find it and update its password instead.
  let userId: string | null = null;
  let page = 1;
  const perPage = 200;

  while (!userId) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const match = data.users.find((u) => u.email === email);
    if (match) {
      userId = match.id;
      break;
    }
    if (data.users.length < perPage) break;
    page += 1;
  }

  if (!userId) {
    return NextResponse.json({ error: createError.message }, { status: 500 });
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
    password,
  });

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ status: "password_updated" });
}
