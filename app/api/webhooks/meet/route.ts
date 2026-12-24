import { OAuth2Client } from "google-auth-library";
import { after } from "next/server";
import { db, check } from "@/lib/db";
import { ingest, runMeeting } from "@/lib/pipeline";
export const maxDuration = 120;
export async function POST(req: Request) {
  try {
    const jwt = req.headers.get("authorization")?.replace(/^Bearer /, "");
    if (
      !jwt ||
      !process.env.PUBSUB_AUDIENCE ||
      !process.env.PUBSUB_SERVICE_ACCOUNT
    )
      return Response.json({ error: "Unauthenticated push" }, { status: 401 });
    const ticket = await new OAuth2Client().verifyIdToken({
      idToken: jwt,
      audience: process.env.PUBSUB_AUDIENCE,
    });
    const claims = ticket.getPayload();
    if (
      !claims?.email_verified ||
      claims.email !== process.env.PUBSUB_SERVICE_ACCOUNT
    )
      return Response.json(
        { error: "Untrusted push identity" },
        { status: 403 },
      );
    const body = await req.json(),
      attrs = body.message?.attributes || {};
    const id = attrs["ce-id"] || body.message?.messageId,
      source = String(attrs["ce-source"] || "").replace(
        "//workspaceevents.googleapis.com/",
        "",
      );
    if (!id || !body.message?.data)
      return Response.json(
        { error: "Invalid Pub/Sub envelope" },
        { status: 400 },
      );
    const event = JSON.parse(
      Buffer.from(body.message.data, "base64").toString("utf8"),
    );
    const sub = check(
      await db()
        .from("mi_subscriptions")
        .select("*")
        .eq("id", source)
        .maybeSingle(),
    );
    if (!sub || sub.state === "DISCONNECTED")
      return Response.json({ ignored: true });
    const type = String(attrs["ce-type"] || "");
    if (type.includes("subscription")) {
      check(
        await db()
          .from("mi_subscriptions")
          .update({
            state: type.includes("suspended")
              ? "SUSPENDED"
              : type.includes("deleted")
                ? "EXPIRED"
                : "RENEWAL_REQUIRED",
          })
          .eq("id", source),
      );
      return Response.json({ ok: true });
    }
    const existing = check(
      await db()
        .from("mi_events")
        .select("event_id")
        .eq("event_id", id)
        .maybeSingle(),
    );
    if (existing) return Response.json({ duplicate: true });
    const resource = event.transcript?.name;
    const conference =
      resource?.split("/transcripts/")[0] || event.conferenceRecord?.name;
    if (
      conference &&
      [
        "google.workspace.meet.conference.v2.ended",
        "google.workspace.meet.transcript.v2.fileGenerated",
      ].includes(type)
    ) {
      const meeting = await ingest({
        projectId: sub.project_id,
        email: sub.email,
        title: "Google Meet conference",
        segments: [],
        source: "Google Meet API",
        date:
          event.conferenceRecord?.startTime ||
          attrs["ce-time"] ||
          new Date().toISOString(),
        conference,
        resource,
      });
      if (resource)
        check(
          await db()
            .from("mi_jobs")
            .update({
              resource_name: resource,
              state: "pending",
              attempts: 0,
              run_after: new Date().toISOString(),
            })
            .eq("meeting_id", meeting.id)
            .in("state", ["pending", "failed"]),
        );
      check(
        await db().from("mi_events").upsert(
          {
            event_id: id,
            subscription_id: source,
            payload: { type, conference },
          },
          { onConflict: "event_id", ignoreDuplicates: true },
        ),
      );
      after(() => runMeeting(meeting.id));
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "Push processing failed; delivery will retry" },
      { status: 503 },
    );
  }
}
