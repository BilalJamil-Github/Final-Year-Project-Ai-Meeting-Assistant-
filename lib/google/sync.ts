import "server-only";
import { google } from "googleapis";
import { db, check } from "@/lib/db";
import { projectAccess } from "@/lib/authz";
import { googleClient } from "./auth";
import { ingest } from "@/lib/pipeline";

// One page per pass; continuation avoids unbounded work and quota bursts.
export async function syncGoogle(email: string) {
  const now = new Date().toISOString();
  const settings = check(await db().from("mi_meet_sync")
    .update({ locked_until: new Date(Date.now() + 180000).toISOString() })
    .eq("email", email).eq("enabled", true)
    .or(`locked_until.is.null,locked_until.lt.${now}`).select().maybeSingle());
  if (!settings) return { queued: 0 };
  try {
    await projectAccess(settings.project_id, { email, name: email }, ["pm", "developer"]);
    const meet = google.meet({ version: "v2", auth: await googleClient(email) });
    const from = new Date(Math.max(new Date(settings.since_at).getTime(), Date.now() - 7 * 86400000)).toISOString();
    const response = await meet.conferenceRecords.list({
      pageSize: 10, filter: `start_time >= "${from}"`, pageToken: settings.next_page || undefined,
    });
    let queued = 0;
    for (const record of response.data.conferenceRecords || []) {
      if (!record.name || !record.endTime) continue;
      const existing = check(await db().from("mi_meetings").select("id")
        .eq("project_id", settings.project_id).eq("ingest_key", `conference:${record.name}`).maybeSingle());
      if (existing) continue;
      let token: string | undefined;
      const states: string[] = [];
      do {
        const t = await meet.conferenceRecords.transcripts.list({ parent: record.name, pageSize: 100, pageToken: token });
        states.push(...(t.data.transcripts || []).map(x => x.state || ""));
        token = t.data.nextPageToken || undefined;
      } while (token);
      if (!states.length || states.some(s => s !== "FILE_GENERATED")) continue;
      await ingest({ projectId: settings.project_id, email,
        title: `Google Meet · ${new Date(record.startTime || now).toLocaleString("en-GB", { timeZone: "UTC" })} UTC`,
        segments: [], source: "google_meet", date: record.startTime || now,
        conference: record.name, resource: record.name });
      queued++;
    }
    check(await db().from("mi_meet_sync").update({ checked_at: now, error: null,
      next_page: response.data.nextPageToken || null, locked_until: null }).eq("email", email));
    return { queued };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Google sync failed";
    check(await db().from("mi_meet_sync").update({ checked_at: now, error: message,
      next_page: null, locked_until: null }).eq("email", email));
    throw e;
  }
}
