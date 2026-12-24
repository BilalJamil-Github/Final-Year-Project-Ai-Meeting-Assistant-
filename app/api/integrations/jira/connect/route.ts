import { NextRequest, NextResponse } from "next/server";
import { requireUser, failure } from "@/lib/authz";
import { token } from "@/lib/crypto";
export async function GET(req: NextRequest) {
  try {
    await requireUser();
    if (!process.env.JIRA_CLIENT_ID)
      throw new Error("Configure Jira OAuth credentials first");
    const state = token();
    const url = new URL("https://auth.atlassian.com/authorize");
    url.search = new URLSearchParams({
      audience: "api.atlassian.com",
      client_id: process.env.JIRA_CLIENT_ID,
      scope: "read:jira-work write:jira-work read:jira-user offline_access",
      redirect_uri:
        process.env.JIRA_REDIRECT_URI ||
        new URL("/api/integrations/jira/callback", req.url).href,
      state,
      response_type: "code",
      prompt: "consent",
    }).toString();
    const res = NextResponse.redirect(url);
    res.cookies.set("mi_jira_state", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 600,
      path: "/",
    });
    return res;
  } catch (e) {
    return failure(e);
  }
}
