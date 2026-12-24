import "server-only";
import { google } from "googleapis";
import { db, check } from "@/lib/db";
import { seal, unseal } from "@/lib/crypto";
export function createOAuthClient() {
  if (!process.env.GOOGLE_CLIENT_ID?.trim() || !process.env.GOOGLE_CLIENT_SECRET?.trim())
    throw new Error("Google OAuth is not configured. Follow docs/SETUP.md.");
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI ||
      `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/auth/google`,
  );
}
export function getGoogleAuthUrl(state: string) {
  return createOAuthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    state,
    scope: [
      "openid",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile",
      "https://www.googleapis.com/auth/meetings.space.readonly",
    ],
  });
}
export async function getGoogleTokens(code: string) {
  const client = createOAuthClient();
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);
  const { data: profile } = await google
    .oauth2({ version: "v2", auth: client })
    .userinfo.get();
  if (!profile.email || !profile.verified_email)
    throw new Error("A verified Google email is required");
  return { tokens, profile };
}
export async function saveGoogle(email: string, tokens: object) {
  const existing = check(
    await db()
      .from("mi_connections")
      .select("secret")
      .eq("email", email)
      .eq("provider", "google")
      .maybeSingle(),
  );
  let previous: Record<string, unknown> = {};
  if (existing) {
    try {
      previous = unseal<Record<string, unknown>>(existing.secret);
    } catch {
      // Old row was encrypted with a different TOKEN_ENCRYPTION_KEY: overwrite it.
      previous = {};
    }
  }
  const merged = {
    ...previous,
    ...Object.fromEntries(Object.entries(tokens).filter(([, v]) => v != null)),
  };
  check(
    await db()
      .from("mi_connections")
      .upsert(
        { email, provider: "google", secret: seal(merged), label: email },
        { onConflict: "email,provider" },
      ),
  );
}
export async function googleClient(email: string) {
  const row = check(
    await db()
      .from("mi_connections")
      .select("secret")
      .eq("email", email)
      .eq("provider", "google")
      .maybeSingle(),
  );
  if (!row) throw new Error("Reconnect Google in Integrations");
  const client = createOAuthClient();
  client.setCredentials(unseal(row.secret));
  return client;
}
