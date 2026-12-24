import "server-only";
import { projectAccess } from "./authz";
import { db, check } from "./db";
import { hash } from "./crypto";
import { analyze } from "./gemini";
import { fetchMeetTranscript, fetchConferenceTranscript } from "./google/meet";
import type { Segment, Meeting } from "./types";
export async function ingest(input: {
  projectId: string;
  email: string;
  title: string;
  segments: Segment[];
  source: string;
  date: string;
  conference?: string;
  resource?: string;
  captureId?: string;
}) {
  const key = input.conference
    ? `conference:${input.conference}`
    : input.captureId
      ? `capture:${input.captureId}`
      : hash(JSON.stringify([input.date, input.segments]));
  const row = {
    project_id: input.projectId,
    created_by: input.email,
    title: input.title,
    segments: input.segments,
    source: input.source,
    occurred_at: input.date,
    conference_name: input.conference || null,
    ingest_key: key,
    status: input.segments.length ? "queued" : "awaiting_transcript",
  };
  const result = await db()
    .from("mi_meetings")
    .upsert(row, {
      onConflict: "project_id,ingest_key",
      ignoreDuplicates: true,
    })
    .select()
    .maybeSingle();
  if (result.error) throw new Error(result.error.message);
  const meeting =
    result.data ||
    check(
      await db()
        .from("mi_meetings")
        .select("*")
        .eq("project_id", input.projectId)
        .eq("ingest_key", key)
        .single(),
    );
  if (!meeting.analysis)
    check(
      await db()
        .from("mi_jobs")
        .upsert(
          {
            meeting_id: meeting.id,
            email: input.email,
            resource_name: input.resource || input.conference || null,
          },
          { onConflict: "meeting_id", ignoreDuplicates: true },
        ),
    );
  return meeting as Meeting;
}
export async function runJob(id: string) {
  const rows = check(await db().rpc("mi_claim_job", { p_id: id }));
  const job = rows?.[0];
  if (!job) return;
  try {
    const meeting = check(
      await db()
        .from("mi_meetings")
        .select("*")
        .eq("id", job.meeting_id)
        .single(),
    ) as Meeting;
    await projectAccess(
      meeting.project_id,
      { email: job.email, name: job.email },
      ["pm", "developer"],
    );
    let segments = meeting.segments;
    if (!segments.length) {
      const resource = job.resource_name;
      if (!resource) throw new Error("Transcript is not available yet");
      segments = resource.includes("/transcripts/")
        ? await fetchMeetTranscript(resource, job.email)
        : await fetchConferenceTranscript(resource, job.email);
      if (!segments.length)
        throw new Error("Transcript contains no speech entries yet");
      check(
        await db()
          .from("mi_meetings")
          .update({ segments, status: "processing" })
          .eq("id", meeting.id),
      );
    }
    if (JSON.stringify(segments).length > 180000)
      throw new Error(
        "Transcript exceeds current processing limit (180 KB). Split into smaller meetings.",
      );
    check(
      await db()
        .from("mi_meetings")
        .update({
          status: "processing",
          processing_model: process.env.GEMINI_MODEL || null,
        })
        .eq("id", meeting.id),
    );
    const project = check(
      await db()
        .from("mi_projects")
        .select("scope,exclusions")
        .eq("id", meeting.project_id)
        .single(),
    );
    const accepted = check(
      await db()
        .from("mi_scope")
        .select("title")
        .eq("project_id", meeting.project_id)
        .eq("status", "Approved"),
    );
    const output = await analyze(
      segments,
      [project.scope, ...accepted.map((x) => x.title)].join("\n"),
      project.exclusions,
      meeting.occurred_at,
    );
    check(await db().rpc("mi_finish_job", { p_job: id, p_analysis: output }));
  } catch (e) {
    const message = e instanceof Error ? e.message : "Processing failed";
    const stopped = job.attempts >= 5;
    check(
      await db()
        .from("mi_jobs")
        .update({
          state: stopped ? "failed" : "pending",
          error: message,
          run_after: new Date(
            Date.now() + Math.min(3600, 30 * 2 ** job.attempts) * 1000,
          ).toISOString(),
        })
        .eq("id", id),
    );
    check(
      await db()
        .from("mi_meetings")
        .update({
          status: stopped ? "failed" : "retry_pending",
          error: message,
        })
        .eq("id", job.meeting_id),
    );
  }
}
export async function runMeeting(id: string) {
  const job = check(
    await db().from("mi_jobs").select("id").eq("meeting_id", id).maybeSingle(),
  );
  if (job) await runJob(job.id);
}
