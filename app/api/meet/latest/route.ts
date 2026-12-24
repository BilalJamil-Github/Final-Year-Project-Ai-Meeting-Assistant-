import { google } from "googleapis";
import { googleClient } from "@/lib/google/auth";
import { requireUser, failure } from "@/lib/authz";
export async function GET() {
  try {
    const u = await requireUser();
    const meet = google.meet({
      version: "v2",
      auth: await googleClient(u.email),
    });
    const records = await meet.conferenceRecords.list({ pageSize: 20 });
    const out = [];
    for (const r of records.data.conferenceRecords || []) {
      let pageToken: string | undefined;
      const transcripts = [];
      do {
        const t = await meet.conferenceRecords.transcripts.list({
          parent: r.name!,
          pageSize: 100,
          pageToken,
        });
        transcripts.push(...(t.data.transcripts || []));
        pageToken = t.data.nextPageToken || undefined;
      } while (pageToken);
      out.push({
        conferenceRecord: r.name,
        startTime: r.startTime,
        transcripts,
      });
    }
    return Response.json({ records: out });
  } catch (e) {
    return failure(e);
  }
}
