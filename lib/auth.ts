// Built-in coach login. Production keeps working when NEXT_PUBLIC_OWNER_EMAIL is unset.
const FALLBACK_OWNER_EMAIL = "muilincoln60@gmail.com";

// NEXT_PUBLIC_ so the same value is inlined for client pages and server routes.
export const OWNER_EMAIL = (
  process.env.NEXT_PUBLIC_OWNER_EMAIL?.trim() || FALLBACK_OWNER_EMAIL
).trim();

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === OWNER_EMAIL.toLowerCase();
}
