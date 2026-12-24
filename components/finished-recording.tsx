"use client";
import { useEffect, useState } from "react";
import type { Project } from "@/lib/types";

type Recording = { data: string; code: string; started: number; error?: string };
type Runtime = {sendMessage: (id: string, msg: object) => Promise<Recording>};
export default function FinishedRecording({projects}: {projects: Project[]}) {
  const [capture,setCapture] = useState("");
  const [audio,setAudio] = useState<Recording>();
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const key = params.get("capture"), id = params.get("recorder");
    if (!key || !id || !/^[a-p]{32}$/.test(id)) return;
    let mounted = true;
    void (async () => {
      setCapture(key);
      try {
        const runtime = (window as Window & {chrome?: {runtime?: Runtime}}).chrome?.runtime;
        if (!runtime) throw Error("Open this link in the Chrome profile with the updated MeetIntel extension installed.");
        const result = await runtime.sendMessage(id,{type:"read-finished-recording",capture:key});
        if (!result?.data?.startsWith("data:audio/webm") || result.error)
          throw Error(result?.error || "Could not retrieve recording. Open it again from Saved meetings in the extension.");
        if (mounted) setAudio(result);
      } catch(e) { if (mounted) setError((e as Error).message); }
    })();
    return () => { mounted = false; };
  },[]);
  if (!capture) return null;
  const writable = projects.filter(p => p.role !== "client");
  return <section className="panel import-form">
    <h2>{audio ? "Meeting audio received" : "Receive meeting audio"}</h2>
    {!audio && !error && <p role="status">Fetching your finished recording…</p>}
    {audio && <form onSubmit={async e => {
      e.preventDefault();
      if (busy) return;
      const form = new FormData(e.currentTarget);
      setBusy(true); setError("");
      try {
        const blob = await (await fetch(audio.data)).blob();
        form.set("audio",blob,"meeting.webm");
        form.set("captureId",capture);
        form.set("date",new Date(audio.started).toISOString());
        const r = await fetch("/api/recordings",{method:"POST",body:form});
        const result = await r.json();
        if (!r.ok || !result.meetingId) throw Error(result.error || "Report generation failed.");
        window.location.assign("/meetings/"+encodeURIComponent(result.meetingId));
      } catch(e) { setError((e as Error).message); setBusy(false); }
    }}>
      <audio controls src={audio.data} aria-label="Finished meeting recording" />
      <label>Meeting title<input name="title" defaultValue={"Google Meet · "+audio.code} maxLength={180} required /></label>
      <label>Project<select name="projectId" defaultValue={writable.length === 1 ? writable[0].id : ""} required>
        <option value="">Choose a project</option>
        {writable.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select></label>
      <button className="button" disabled={busy || !writable.length}>{busy ? "Transcribing meeting…" : "Generate meeting intelligence"}</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
