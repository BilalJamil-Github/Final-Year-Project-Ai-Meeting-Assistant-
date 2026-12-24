import { NextRequest, NextResponse } from "next/server";
import { requireUser, failure } from "@/lib/authz";
import { db, check } from "@/lib/db";
import { seal } from "@/lib/crypto";
export async function GET(req: NextRequest) {
  try {
    const u = await requireUser();
    const state = req.nextUrl.searchParams.get("state"),
      code = req.nextUrl.searchParams.get("code");
    if (!code || !state || state !== req.cookies.get("mi_jira_state")?.value)
      throw new Error("Invalid Jira OAuth state");
    const r = await fetch("https://auth.atlassian.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "authorization_code",
        client_id: process.env.JIRA_CLIENT_ID,
        client_secret: process.env.JIRA_CLIENT_SECRET,
        code,
        redirect_uri: process.env.JIRA_REDIRECT_URI,
      }),
    });
    if (!r.ok) throw new Error("Jira token exchange failed");
    const data = await r.json();
    check(
      await db()
        .from("mi_connections")
        .upsert({
          email: u.email,
          provider: "jira",
          label: "Atlassian Jira",
          secret: seal({
            ...data,
            expires_at: Date.now() + data.expires_in * 1000,
          }),
        }),
    );
    const res = NextResponse.redirect(new URL("/integrations", req.url));
    res.cookies.delete("mi_jira_state");
    return res;
  } catch (e) {
    return failure(e);
  }
}
