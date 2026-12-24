import type { Segment } from "./types";
export function normalizeTranscript(text: string): Segment[] {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((line, index) => {
      const time = line.match(/^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*/);
      const rest = time ? line.slice(time[0].length) : line;
      const speaker = rest.match(/^([^:]{1,80}):\s*(.+)$/);
      return {
        id: index + 1,
        speaker: speaker ? speaker[1] : "Speaker",
        text: speaker ? speaker[2] : rest,
        timestamp: time ? time[1] : null,
      };
    });
}
export function validateEvidence(
  analysis: import("./types").Analysis,
  segments: Segment[],
) {
  const ids = new Set(segments.map((s) => s.id));
  for (const list of [
    analysis.decisions,
    analysis.actionItems,
    analysis.technicalChanges,
    analysis.blockers,
    analysis.risks,
    analysis.scopeChanges,
  ])
    for (const item of list)
      if (item.evidence.some((id) => !ids.has(id)))
        throw new Error(
          "AI referenced a transcript segment that does not exist",
        );
  return analysis;
}
