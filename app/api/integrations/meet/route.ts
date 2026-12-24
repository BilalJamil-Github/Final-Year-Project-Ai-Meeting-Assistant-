import { z } from "zod";
import { requireUser, sameOrigin, projectAccess, failure } from "@/lib/authz";
import { googleClient } from "@/lib/google/auth";
import { db, check } from "@/lib/db";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const u = await requireUser();
    const v = z
      .object({
        projectId: z.string().uuid(),
        space: z.string().regex(/^spaces\/[A-Za-z0-9_-]+$/),
        subscription: z
          .string()
          .regex(/^subscriptions\/[A-Za-z0-9_-]+$/)
          .optional(),
      })
      .parse(await req.json());
    await projectAccess(v.projectId, u, ["pm"]);
    const client = await googleClient(u.email);
    if (!process.env.GOOGLE_PUBSUB_TOPIC)
      throw new Error("Configure Google Pub/Sub first");
    if (v.subscription) {
      const owned = check(
        await db()
          .from("mi_subscriptions")
          .select("id")
          .eq("id", v.subscription)
          .eq("email", u.email)
          .eq("project_id", v.projectId)
          .maybeSingle(),
      );
      if (!owned) throw new Error("Subscription not found");
    }
    const op = await client.request<{
      name: string;
      done?: boolean;
      response?: { name: string; expireTime: string; state: string };
      error?: { message: string };
    }>({
      url: `https://workspaceevents.googleapis.com/v1/${v.subscription || "subscriptions"}`,
      method: v.subscription ? "PATCH" : "POST",
      params: v.subscription ? { updateMask: "ttl" } : undefined,
      data: v.subscription
        ? { ttl: "604800s" }
        : {
            targetResource: `//meet.googleapis.com/${v.space}`,
            eventTypes: [
              "google.workspace.meet.conference.v2.ended",
              "google.workspace.meet.transcript.v2.fileGenerated",
            ],
            notificationEndpoint: {
              pubsubTopic: process.env.GOOGLE_PUBSUB_TOPIC,
            },
            ttl: "604800s",
          },
    });
    let operation = op.data;
    for (let i = 0; i < 8 && !operation.done; i++) {
      await new Promise((r) => setTimeout(r, 500));
      operation = (
        await client.request<typeof operation>({
          url: `https://workspaceevents.googleapis.com/v1/${operation.name}`,
        })
      ).data;
    }
    if (operation.error) throw new Error(operation.error.message);
    if (!operation.done || !operation.response)
      throw new Error(
        `Google subscription still pending: ${operation.name}. Inspect in Google Cloud before retrying.`,
      );
    const s = operation.response;
    check(
      await db().from("mi_subscriptions").upsert({
        id: s.name,
        email: u.email,
        project_id: v.projectId,
        target: v.space,
        expires_at: s.expireTime,
        state: s.state,
      }),
    );
    return Response.json({ subscription: s });
  } catch (e) {
    return failure(e);
  }
}
