import { z } from "zod";
import { db, check } from "@/lib/db";
import { requireUser, sameOrigin, projectAccess, failure } from "@/lib/authz";
import { syncGoogle } from "@/lib/google/sync";
export const maxDuration = 120;
export async function GET() {
  try {
    const user = await requireUser();
    const settings = check(await db().from("mi_meet_sync").select("project_id,enabled,checked_at,error,since_at").eq("email", user.email).maybeSingle());
    return Response.json({ settings });
  } catch (e) { return failure(e); }
}
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    const body = z.discriminatedUnion("action", [
      z.object({ action: z.literal("save"), projectId: z.string().uuid(), enabled: z.boolean() }),
      z.object({ action: z.literal("sync") }),
    ]).parse(await req.json());
    if (body.action === "sync") return Response.json(await syncGoogle(user.email));
    await projectAccess(body.projectId, user, ["pm", "developer"]);
    const previous = check(await db().from("mi_meet_sync").select("project_id,since_at").eq("email", user.email).maybeSingle());
    check(await db().from("mi_meet_sync").upsert({ email: user.email, project_id: body.projectId,
      enabled: body.enabled, since_at: previous?.since_at || new Date().toISOString(),
      next_page: null, error: null }, { onConflict: "email" }));
    return Response.json({ saved: true });
  } catch (e) { return failure(e); }
}
