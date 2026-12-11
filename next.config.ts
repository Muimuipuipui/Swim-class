import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Baked from the same public URL the browser client uses. Includes the websocket
// origin so Supabase auth and realtime are not blocked.
function supabaseConnectSrc(): string {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    const wsProtocol = url.protocol === "https:" ? "wss:" : "ws:";
    return `${url.origin} ${wsProtocol}//${url.host}`;
  } catch {
    return "";
  }
}

const supabaseConnect = supabaseConnectSrc();

// Static CSP (no nonce): Next.js inline bootstrap and the app's style attributes
// need 'unsafe-inline'. Development also needs 'unsafe-eval' for React debugging.
// Google fonts, YouTube embeds, and this project's Supabase origin stay allowed.
const cspHeader = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' blob: data:",
  `connect-src 'self'${supabaseConnect ? ` ${supabaseConnect}` : ""}`,
  "frame-src https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: cspHeader },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Microphone stays available on this origin for the lesson-note speech button.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(self), geolocation=(), payment=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
