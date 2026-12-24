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
export async function GET(req: Request) {
  try {
    const u = await requireUser(),
      url = new URL(req.url),
      site = url.searchParams.get("site"),
      project = url.searchParams.get("project");
    if (!site)
      return Response.json({
        sites: await jira(u.email, "/oauth/token/accessible-resources"),
      });
    await allowedSite(u.email, site);
    const base = `/ex/jira/${encodeURIComponent(site)}/rest/api/3`;
    if (project)
      return Response.json(
        await jira(
          u.email,
          `${base}/issue/createmeta/${encodeURIComponent(project)}/issuetypes?maxResults=100`,
        ),
      );
    return Response.json(
      await jira(u.email, `${base}/project/search?maxResults=100`),
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const u = await requireUser();
    const v = z
      .object({
        taskId: z.string().uuid(),
        site: z.string().uuid(),
        project: z.string().min(1).max(80),
        issueType: z.string().regex(/^\d+$/),
        approved: z.literal(true),
      })
      .parse(await req.json());
    const t = check(
      await db().from("mi_tasks").select("*").eq("id", v.taskId).single(),
    );
    await projectAccess(t.project_id, u, ["pm"]);
    if (t.jira_key) return Response.json({ key: t.jira_key, url: t.jira_url });
    const site = await allowedSite(u.email, v.site);
    const claimed = check(
      await db()
        .from("mi_tasks")
        .update({ jira_state: "sending" })
        .eq("id", t.id)
        .eq("jira_state", "not_synced")
        .select("id")
        .maybeSingle(),
    );
    if (!claimed)
      throw new Error(
        "Jira sync is in progress or needs reconciliation. Check Jira before retrying; automatic retries are disabled to avoid duplicates.",
      );
    try {
      const body = {
        fields: {
          project: { key: v.project },
          issuetype: { id: v.issueType },
          summary: t.title,
          labels: [`mi-${t.id}`],
          description: {
            type: "doc",
            version: 1,
            content: [
              {
                type: "paragraph",
                content: [
                  {
                    type: "text",
                    text: [
                      t.description,
                      "Acceptance criteria:",
                      ...(t.acceptance_criteria || []),
                      `Meeting: ${process.env.NEXT_PUBLIC_APP_URL}/meetings/${t.meeting_id}`,
                    ].join("\n"),
                  },
                ],
              },
            ],
          },
        },
      };
      const issue = await jira(u.email, `/ex/jira/${v.site}/rest/api/3/issue`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      const url = `${site.url}/browse/${issue.key}`;
      check(
        await db()
          .from("mi_tasks")
          .update({ jira_key: issue.key, jira_url: url, jira_state: "synced" })
          .eq("id", t.id),
      );
      await audit(t.project_id, u.email, `Created Jira issue ${issue.key}`);
      return Response.json({ key: issue.key, url });
    } catch (e) {
      check(
        await db()
          .from("mi_tasks")
          .update({
            jira_state: /failed \(40[0134]|422\)/.test(String(e))
              ? "not_synced"
              : "needs_reconciliation",
          })
          .eq("id", t.id),
      );
      throw e;
    }
  } catch (e) {
    return failure(e);
  }
}
