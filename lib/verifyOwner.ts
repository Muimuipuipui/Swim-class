import { createClient } from "@supabase/supabase-js";
import { isOwnerEmail } from "./auth";

export async function verifyOwnerFromRequest(req: Request): Promise<boolean> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return false;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Add both to .env.local (see .env.example) before using Supabase."
    );
  }
  const client = createClient(url, anonKey);

  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return false;

  return isOwnerEmail(data.user.email);
}
