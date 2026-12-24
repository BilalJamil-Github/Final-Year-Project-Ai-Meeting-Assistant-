import { NextRequest, NextResponse } from "next/server";
import {
  getGoogleAuthUrl,
  getGoogleTokens,
  saveGoogle,
} from "@/lib/google/auth";
import { SESSION_COOKIE, createSession } from "@/lib/google/session";
import { token } from "@/lib/crypto";
function explain(e: unknown) {
  const err = e as {
    message?: string;
    response?: { data?: { error?: string; error_description?: string } };
  };
  const g = err?.response?.data;
  const msg = [g?.error, g?.error_description, err?.message]
    .filter(Boolean)
    .join(" - ");
  if (/redirect_uri_mismatch/i.test(msg))
    return "redirect_uri_mismatch: GOOGLE_REDIRECT_URI must exactly match an Authorized redirect URI in Google Cloud Console (http://localhost:3000/api/auth/google).";
  if (/invalid_grant/i.test(msg))
    return "invalid_grant: this Google code was already used or expired (do not refresh the callback page). Click Continue with Google again.";
  if (/invalid_client|unauthorized_client/i.test(msg))
    return "invalid_client: GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are wrong or from a different OAuth client. Restart npm run dev after editing .env.";
  if (/TOKEN_ENCRYPTION_KEY/.test(msg))
    return "TOKEN_ENCRYPTION_KEY must be 64 hex characters. Run: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\" and paste it in .env, then restart.";
  if (/relation .* does not exist|schema cache|Could not find the table/i.test(msg))
    return "Supabase tables are missing. Run database/001_schema.sql (and 002_meet_sync.sql) in the Supabase SQL Editor.";
  if (/Invalid API key|JWT|apikey/i.test(msg))
    return "Supabase key is wrong. SUPABASE_SERVICE_ROLE_KEY must be the service_role key (not anon/publishable).";
  if (/fetch failed|ENOTFOUND/i.test(msg))
    return "Cannot reach Supabase/Google. Check NEXT_PUBLIC_SUPABASE_URL and your internet.";
  return msg || "Unexpected server error";
}
export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get("code");
    if (req.nextUrl.searchParams.has("error"))
      return NextResponse.redirect(new URL("/login?error=denied", req.url));
    if (!code) {
      const state = token(),
        res = NextResponse.redirect(getGoogleAuthUrl(state));
      res.cookies.set("mi_oauth_state", state, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 600,
      });
      return res;
    }
    const state = req.nextUrl.searchParams.get("state");
    if (!state || state !== req.cookies.get("mi_oauth_state")?.value) {
      const res = NextResponse.redirect(
        new URL(
          "/login?error=state&detail=" +
            encodeURIComponent(
              "Login session expired or cookie was blocked. Open http://localhost:3000/login (same host as NEXT_PUBLIC_APP_URL) and try again.",
            ),
          req.url,
        ),
      );
      res.cookies.delete("mi_oauth_state");
      return res;
    }
    const { tokens, profile } = await getGoogleTokens(code);
    await saveGoogle(profile.email!, tokens);
    const session = await createSession({
      email: profile.email!,
      name: profile.name || profile.email!,
    });
    const res = NextResponse.redirect(new URL("/dashboard", req.url));
    res.cookies.delete("mi_oauth_state");
    res.cookies.set(SESSION_COOKIE, session, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 604800,
    });
    return res;
  } catch (e) {
    const detail = explain(e);
    console.error("[auth/google] login failed:", e);
    const res = NextResponse.redirect(
      new URL(
        "/login?error=failed&detail=" + encodeURIComponent(detail),
        req.url,
      ),
    );
    res.cookies.delete("mi_oauth_state");
    return res;
  }
}
