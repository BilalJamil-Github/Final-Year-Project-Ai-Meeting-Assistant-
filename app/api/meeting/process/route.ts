import { after } from "next/server";
import { z } from "zod";
import { sameOrigin, requireUser, projectAccess, failure } from "@/lib/authz";
import { normalizeTranscript } from "@/lib/transcript";
import { ingest, runMeeting } from "@/lib/pipeline";
export const maxDuration = 120;
const schema = z.object({
  projectId: z.string().uuid(),
  title: z.string().min(1).max(180),
  transcript: z.string().max(150000).default(""),
  date: z.string().datetime(),
  resourceName: z
    .string()
    .regex(/^conferenceRecords\/[^/]+\/transcripts\/[^/]+$/)
    .optional(),
});
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const u = await requireUser();
    const v = schema.parse(await req.json());
    await projectAccess(v.projectId, u, ["pm", "developer"]);
    if (!v.transcript.trim() && !v.resourceName)
      throw new Error("Paste a transcript or select a Google transcript");
    const meeting = await ingest({
      projectId: v.projectId,
      email: u.email,
      title: v.title,
      segments: normalizeTranscript(v.transcript),
      source: v.resourceName ? "Google Meet API" : "Manual Import",
      date: v.date,
      resource: v.resourceName,
      conference: v.resourceName?.split("/transcripts/")[0],
    });
    after(() => runMeeting(meeting.id));
    return Response.json({ meeting }, { status: 202 });
  } catch (e) {
    return failure(e);
  }
}
