import { z } from "zod";
import {
  requireUser,
  sameOrigin,
  projectAccess,
  audit,
  failure,
} from "@/lib/authz";
import { jira, allowedSite } from "@/lib/jira";
import { db, check } from "@/lib/db";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const u = await requireUser();
    const v = z
      .object({
        taskId: z.string().uuid(),
        site: z.string().uuid(),
        issueKey: z.string().regex(/^[A-Z][A-Z0-9_]*-\d+$/),
      })
      .parse(await req.json());
    const t = check(
      await db().from("mi_tasks").select("*").eq("id", v.taskId).single(),
    );
    await projectAccess(t.project_id, u, ["pm"]);
    if (t.jira_key) return Response.json({ key: t.jira_key, url: t.jira_url });
    const site = await allowedSite(u.email, v.site);
    const issue = await jira(
      u.email,
      `/ex/jira/${v.site}/rest/api/3/issue/${v.issueKey}?fields=labels`,
    );
    if (!issue.fields?.labels?.includes(`mi-${t.id}`))
      throw new Error(
        "The Jira issue does not contain this task’s unique integration label.",
      );
    const url = `${site.url}/browse/${issue.key}`;
    check(
      await db()
        .from("mi_tasks")
        .update({ jira_key: issue.key, jira_url: url, jira_state: "synced" })
        .eq("id", t.id),
    );
    await audit(t.project_id, u.email, `Reconciled Jira issue ${issue.key}`);
    return Response.json({ key: issue.key, url });
  } catch (e) {
    return failure(e);
  }
}
