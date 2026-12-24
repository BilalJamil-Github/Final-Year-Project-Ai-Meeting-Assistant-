import {
  requireUser,
  projectAccess,
  orgPM,
  sameOrigin,
  audit,
  failure,
  HttpError,
} from "@/lib/authz";
import { db, check } from "@/lib/db";
import { z } from "zod";
import { token, hash } from "@/lib/crypto";
import { after } from "next/server";
import { runMeeting } from "@/lib/pipeline";
export const maxDuration = 120;
export async function GET() {
  try {
    const user = await requireUser();
    const memberships = check(
      await db()
        .from("mi_members")
        .select("org_id,role")
        .eq("email", user.email),
    );
    const organizations = [];
    for (const m of memberships) {
      const o = check(
        await db()
          .from("mi_organizations")
          .select("id,name")
          .eq("id", m.org_id)
          .single(),
      );
      organizations.push({ ...o, role: m.role });
    }
    const projects = [];
    for (const o of organizations) {
      const rows = check(
        await db().from("mi_projects").select("*").eq("org_id", o.id),
      );
      for (const p of rows) {
        try {
          projects.push(await projectAccess(p.id, user));
        } catch (e) {
          if (!(e instanceof HttpError)) throw e;
        }
      }
    }
    const internal = projects
        .filter((p) => p.role !== "client")
        .map((p) => p.id),
      client = projects.filter((p) => p.role === "client").map((p) => p.id);
    const meetings = internal.length
      ? check(
          await db()
            .from("mi_meetings")
            .select("*")
            .in("project_id", internal)
            .order("created_at", { ascending: false }),
        )
      : [];
    if (client.length) {
      const safe = check(
        await db()
          .from("mi_meetings")
          .select(
            "id,project_id,title,occurred_at,approved_client,created_at,source",
          )
          .in("project_id", client)
          .not("approved_client", "is", null),
      );
      meetings.push(
        ...safe.map((m) => ({
          ...m,
          status: "ready",
          segments: [],
          analysis: null,
          error: null,
          conference_name: null,
        })),
      );
    }
    const tasks = internal.length
      ? check(
          await db().from("mi_tasks").select("*").in("project_id", internal),
        )
      : [];
    const scope = internal.length
      ? check(
          await db().from("mi_scope").select("*").in("project_id", internal),
        )
      : [];
    const activity = internal.length
      ? check(
          await db()
            .from("mi_audit")
            .select("id,action,created_at")
            .in("project_id", internal)
            .order("created_at", { ascending: false })
            .limit(30),
        )
      : [];
    const notifications = check(
      await db()
        .from("mi_notifications")
        .select("id,message,read")
        .eq("email", user.email)
        .order("created_at", { ascending: false })
        .limit(20),
    );
    const connections = check(
      await db()
        .from("mi_connections")
        .select("provider,label")
        .eq("email", user.email),
    );
    const subscriptions = check(
      await db()
        .from("mi_subscriptions")
        .select("id,target,expires_at,state,project_id")
        .eq("email", user.email),
    );
    return Response.json(
      {
        user,
        organizations,
        projects: projects.map((p) =>
          p.role === "client"
            ? { ...p, scope: "", exclusions: "", description: "" }
            : p,
        ),
        meetings,
        tasks,
        scope,
        activity,
        notifications,
        connections,
        subscriptions,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return failure(e);
  }
}
const action = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("workspace"),
    name: z.string().min(2).max(100),
  }),
  z.object({
    action: z.literal("project"),
    orgId: z.string().uuid(),
    name: z.string().min(2).max(100),
    description: z.string().max(2000),
    scope: z.string().max(20000),
    exclusions: z.string().max(10000),
  }),
  z.object({
    action: z.literal("scopeBaseline"),
    projectId: z.string().uuid(),
    scope: z.string().max(20000),
    exclusions: z.string().max(10000),
  }),
  z.object({
    action: z.literal("member"),
    projectId: z.string().uuid(),
    email: z.string().email(),
    role: z.enum(["developer", "client"]),
  }),
  z.object({
    action: z.literal("task"),
    id: z.string().uuid(),
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(5000).optional(),
    owner: z.string().max(150).nullable().optional(),
    deadline: z.string().max(100).nullable().optional(),
    priority: z.enum(["Low", "Medium", "High"]).optional(),
    status: z.enum(["To Do", "In Progress", "Blocked", "Done"]).optional(),
  }),
  z.object({
    action: z.literal("scope"),
    id: z.string().uuid(),
    status: z.enum([
      "Needs Review",
      "Confirmed In Scope",
      "Change Request",
      "Approved",
      "Rejected",
    ]),
  }),
  z.object({ action: z.literal("retry"), id: z.string().uuid() }),
  z.object({
    action: z.literal("share"),
    id: z.string().uuid(),
    report: z.object({
      summary: z.string().max(12000),
      decisions: z.array(z.string()),
      deliverables: z.array(z.string()),
      nextSteps: z.array(z.string()),
      questions: z.array(z.string()),
    }),
  }),
  z.object({ action: z.literal("revokeShares"), id: z.string().uuid() }),
  z.object({
    action: z.literal("disconnect"),
    provider: z.enum(["google", "jira"]),
  }),
  z.object({ action: z.literal("extensionToken") }),
  z.object({ action: z.literal("readNotifications") }),
]);
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    const v = action.parse(await req.json());
    let result: unknown = { ok: true };
    if (v.action === "workspace") {
      result = {
        id: check(
          await db().rpc("mi_create_workspace", {
            p_name: v.name,
            p_email: user.email,
          }),
        ),
      };
    }
    if (v.action === "project") {
      await orgPM(v.orgId, user);
      result = check(
        await db()
          .from("mi_projects")
          .insert({
            org_id: v.orgId,
            name: v.name,
            description: v.description,
            scope: v.scope,
            exclusions: v.exclusions,
          })
          .select()
          .single(),
      );
    }
    if (v.action === "scopeBaseline") {
      await projectAccess(v.projectId, user, ["pm"]);
      check(
        await db()
          .from("mi_projects")
          .update({ scope: v.scope, exclusions: v.exclusions })
          .eq("id", v.projectId),
      );
      await audit(v.projectId, user.email, "Updated project scope baseline");
    }
    if (v.action === "member") {
      const p = await projectAccess(v.projectId, user, ["pm"]);
      const email = v.email.toLowerCase();
      check(
        await db()
          .from("mi_members")
          .upsert(
            { org_id: p.org_id, email, role: v.role },
            { onConflict: "org_id,email", ignoreDuplicates: true },
          ),
      );
      check(
        await db()
          .from("mi_project_members")
          .upsert({ project_id: p.id, email, role: v.role }),
      );
      await audit(p.id, user.email, `Granted ${v.role} access to ${email}`);
    }
    if (v.action === "task") {
      const t = check(
        await db().from("mi_tasks").select("*").eq("id", v.id).single(),
      );
      const p = await projectAccess(t.project_id, user, ["pm", "developer"]);
      const { action: _, id, ...patch } = v;
      void _;
      if (
        p.role === "developer" &&
        (t.owner?.toLowerCase() !== user.email.toLowerCase() ||
          Object.keys(patch).some((k) => k !== "status"))
      )
        throw new HttpError(
          403,
          "Developers may update only their own task status; PM assigns by email.",
        );
      check(await db().from("mi_tasks").update(patch).eq("id", id));
      await audit(p.id, user.email, `Updated task: ${t.title}`);
    }
    if (v.action === "scope") {
      const s = check(
        await db()
          .from("mi_scope")
          .select("project_id,title")
          .eq("id", v.id)
          .single(),
      );
      await projectAccess(s.project_id, user, ["pm"]);
      check(
        await db().from("mi_scope").update({ status: v.status }).eq("id", v.id),
      );
      await audit(s.project_id, user.email, `${v.status}: ${s.title}`);
    }
    if (["retry", "share", "revokeShares"].includes(v.action) && "id" in v) {
      const m = check(
        await db().from("mi_meetings").select("*").eq("id", v.id).single(),
      );
      await projectAccess(m.project_id, user, ["pm"]);
      if (v.action === "retry") {
        const job = check(
          await db()
            .from("mi_jobs")
            .select("state,locked_at")
            .eq("meeting_id", v.id)
            .maybeSingle(),
        );
        if (
          job?.state === "running" &&
          Date.parse(job.locked_at) > Date.now() - 300000
        )
          throw new Error("This meeting is already processing");
        check(
          await db()
            .from("mi_jobs")
            .update({
              state: "pending",
              attempts: 0,
              run_after: new Date().toISOString(),
            })
            .eq("meeting_id", v.id),
        );
        check(
          await db()
            .from("mi_meetings")
            .update({ status: "queued", error: null })
            .eq("id", v.id),
        );
        after(() => runMeeting(v.id));
      }
      if (v.action === "share") {
        if (!m.analysis) throw new Error("Process the meeting before sharing");
        const raw = token();
        check(
          await db()
            .from("mi_shares")
            .insert({
              token_hash: hash(raw),
              meeting_id: m.id,
              report: v.report,
              expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
              created_by: user.email,
            }),
        );
        check(
          await db()
            .from("mi_meetings")
            .update({ approved_client: v.report })
            .eq("id", m.id),
        );
        await audit(
          m.project_id,
          user.email,
          "Approved and shared client report",
        );
        result = { url: `${process.env.NEXT_PUBLIC_APP_URL}/share/${raw}` };
      }
      if (v.action === "revokeShares") {
        check(await db().from("mi_shares").delete().eq("meeting_id", m.id));
        check(
          await db()
            .from("mi_meetings")
            .update({ approved_client: null })
            .eq("id", m.id),
        );
        await audit(m.project_id, user.email, "Revoked client report access");
      }
    }
    if (v.action === "disconnect") {
      check(
        await db()
          .from("mi_connections")
          .delete()
          .eq("email", user.email)
          .eq("provider", v.provider),
      );
      if (v.provider === "google")
        check(
          await db()
            .from("mi_subscriptions")
            .update({ state: "DISCONNECTED" })
            .eq("email", user.email),
        );
    }
    if (v.action === "extensionToken") {
      const raw = token();
      check(
        await db().from("mi_extension_tokens").delete().eq("email", user.email),
      );
      check(
        await db()
          .from("mi_extension_tokens")
          .insert({
            email: user.email,
            token_hash: hash(raw),
            expires_at: new Date(Date.now() + 86400000).toISOString(),
          }),
      );
      result = { token: raw };
    }
    if (v.action === "readNotifications")
      check(
        await db()
          .from("mi_notifications")
          .update({ read: true })
          .eq("email", user.email),
      );
    return Response.json(result);
  } catch (e) {
    return failure(e);
  }
}
