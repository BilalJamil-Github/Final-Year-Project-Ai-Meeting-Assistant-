import "server-only";
import { db, check } from "./db";
import { seal, unseal } from "./crypto";
type Credentials = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
};
export async function jiraToken(email: string) {
  const c = check(
    await db()
      .from("mi_connections")
      .select("secret")
      .eq("email", email)
      .eq("provider", "jira")
      .single(),
  );
  let t = unseal<Credentials>(c.secret);
  if (t.expires_at < Date.now() + 60000) {
    const r = await fetch("https://auth.atlassian.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "refresh_token",
        client_id: process.env.JIRA_CLIENT_ID,
        client_secret: process.env.JIRA_CLIENT_SECRET,
        refresh_token: t.refresh_token,
      }),
    });
    if (!r.ok) throw new Error("Reconnect Jira: authorization expired");
    const data = await r.json();
    t = { ...data, expires_at: Date.now() + data.expires_in * 1000 };
    check(
      await db()
        .from("mi_connections")
        .update({ secret: seal(t) })
        .eq("email", email)
        .eq("provider", "jira"),
    );
  }
  return t.access_token;
}
export async function jira(
  email: string,
  path: string,
  init: RequestInit = {},
) {
  const r = await fetch(`https://api.atlassian.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${await jiraToken(email)}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok)
    throw new Error(
      `Jira request failed (${r.status}). Check project permissions and required issue fields.`,
    );
  return r.json();
}
export async function allowedSite(
  email: string,
  id: string,
): Promise<{ id: string; url: string; name: string }> {
  const sites = await jira(email, "/oauth/token/accessible-resources");
  const site = sites.find((s: { id: string }) => s.id === id);
  if (!site) throw new Error("Jira site is not authorized");
  return site;
}
