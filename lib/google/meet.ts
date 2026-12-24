import "server-only";
import { google } from "googleapis";
import { googleClient } from "./auth";
import type { Segment } from "../types";
export async function fetchMeetTranscript(
  resourceName: string,
  email: string,
): Promise<Segment[]> {
  if (!/^conferenceRecords\/[^/]+\/transcripts\/[^/]+$/.test(resourceName))
    throw new Error("Invalid transcript resource");
  const api = google.meet({ version: "v2", auth: await googleClient(email) });
  let pageToken: string | undefined;
  const segments: Segment[] = [];
  const names = new Map<string, string>();
  do {
    const r = await api.conferenceRecords.transcripts.entries.list({
      parent: resourceName,
      pageSize: 100,
      pageToken,
    });
    for (const e of r.data.transcriptEntries || []) {
      let name = names.get(e.participant || "");
      if (!name && e.participant) {
        try {
          const p = await api.conferenceRecords.participants.get({
            name: e.participant,
          });
          name =
            p.data.signedinUser?.displayName ||
            p.data.anonymousUser?.displayName ||
            "Participant";
        } catch {
          name = "Participant";
        }
        names.set(e.participant, name);
      }
      if (e.text)
        segments.push({
          id: segments.length + 1,
          speaker: name || "Participant",
          text: e.text,
          timestamp: e.startTime || null,
        });
    }
    pageToken = r.data.nextPageToken || undefined;
  } while (pageToken);
  return segments;
}
export async function findTranscript(conference: string, email: string) {
  if (!/^conferenceRecords\/[^/]+$/.test(conference))
    throw new Error("Invalid conference record");
  const api = google.meet({ version: "v2", auth: await googleClient(email) });
  let pageToken: string | undefined;
  do {
    const r = await api.conferenceRecords.transcripts.list({
      parent: conference,
      pageSize: 100,
      pageToken,
    });
    const found = r.data.transcripts?.find((t) => t.state === "FILE_GENERATED");
    if (found?.name) return found.name;
    pageToken = r.data.nextPageToken || undefined;
  } while (pageToken);
  return null;
}

export async function fetchConferenceTranscript(conference: string, email: string): Promise<Segment[]> {
  if (!/^conferenceRecords\/[^/]+$/.test(conference)) throw new Error("Invalid conference record");
  const api = google.meet({ version: "v2", auth: await googleClient(email) });
  let pageToken: string | undefined;
  const resources: string[] = [];
  do {
    const r = await api.conferenceRecords.transcripts.list({ parent: conference, pageSize: 100, pageToken });
    for (const t of r.data.transcripts || []) {
      if (t.state !== "FILE_GENERATED") throw new Error("Waiting for all transcript sessions to finish");
      if (t.name) resources.push(t.name);
    }
    pageToken = r.data.nextPageToken || undefined;
  } while (pageToken);
  if (!resources.length) throw new Error("Waiting for Google to provide a transcript");
  const segments: Segment[] = [];
  for (const resource of resources) segments.push(...await fetchMeetTranscript(resource, email));
  segments.sort((a, b) => (a.timestamp || "").localeCompare(b.timestamp || ""));
  return segments.map((s, index) => ({ ...s, id: index + 1 }));
}
