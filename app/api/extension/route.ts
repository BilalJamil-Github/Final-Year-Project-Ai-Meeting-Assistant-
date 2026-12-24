import { z } from "zod";
import { after } from "next/server";
import { db, check } from "@/lib/db";
import { hash } from "@/lib/crypto";
import { projectAccess, failure } from "@/lib/authz";
import { ingest, runMeeting } from "@/lib/pipeline";
export const maxDuration = 120;
export async function POST(req: Request) {
  try {
    const raw = req.headers.get("authorization")?.replace(/^Bearer /, "");
    if (!raw)
      return Response.json({ error: "Missing pairing token" }, { status: 401 });
    const auth = check(
      await db()
        .from("mi_extension_tokens")
        .select("email")
        .eq("token_hash", hash(raw))
        .gt("expires_at", new Date().toISOString())
        .maybeSingle(),
    );
    if (!auth)
      return Response.json(
        { error: "Pairing token expired; generate a new one" },
        { status: 401 },
      );
    const v = z
      .object({
        projectId: z.string().uuid(),
        title: z.string().min(1).max(180),
        date: z.string().datetime(),
        captureId: z.string().uuid(),
        conference: z
          .string()
          .regex(/^conferenceRecords\/[^/]+$/)
          .optional(),
        segments: z
          .array(
            z.object({
              speaker: z.string().max(100),
              text: z.string().max(6000),
              timestamp: z.string().nullable(),
            }),
          )
          .min(1)
          .max(3000),
      })
      .parse(await req.json());
    await projectAccess(v.projectId, { email: auth.email, name: auth.email }, [
      "pm",
      "developer",
    ]);
    if (JSON.stringify(v.segments).length > 150000)
      throw new Error("Capture too large; import in smaller parts");
    const m = await ingest({
      projectId: v.projectId,
      email: auth.email,
      title: v.title,
      source: "Chrome Extension",
      segments: v.segments.map((s, i) => ({ ...s, id: i + 1 })),
      date: v.date,
      captureId: v.captureId,
      conference: v.conference,
    });
    after(() => runMeeting(m.id));
    return Response.json({ meetingId: m.id, status: m.status });
  } catch (e) {
    return failure(e);
  }
}
