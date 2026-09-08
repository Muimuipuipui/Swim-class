import { createClient } from "@supabase/supabase-js";
import { OWNER_EMAIL } from "./auth";

export async function verifyOwnerFromRequest(req: Request): Promise<boolean> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return false;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const client = createClient(url, anonKey);

  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return false;

  return data.user.email === OWNER_EMAIL;
}
