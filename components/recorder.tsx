"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Draft = {
  blob: Blob;
  captureId: string;
  date: string;
  title: string;
  projectId: string;
};
type Project = { id: string; name: string; role: string };
async function draftStore(value?: Draft | null): Promise<Draft | undefined> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("mi-audio-draft", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("draft");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      "draft",
      value === undefined ? "readonly" : "readwrite",
    );
    const s = tx.objectStore("draft");
    const r =
      value === undefined
        ? s.get("current")
        : value === null
          ? s.delete("current")
          : s.put(value, "current");
    let result: Draft | undefined;
    r.onsuccess = () => {
      result = r.result as Draft | undefined;
    };
    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
export default function Recorder() {
  const [projects, setProjects] = useState<Project[]>([]),
    [projectId, setProject] = useState(""),
    [title, setTitle] = useState("Meeting recording");
  const [consent, setConsent] = useState(false),
    [status, setStatus] = useState("Loading your projects…"),
    [error, setError] = useState("");
  const [active, setActive] = useState(false),
    [busy, setBusy] = useState(false),
    [draft, setDraft] = useState<Draft>(),
    [url, setUrl] = useState("");
  const [seconds, setSeconds] = useState(0),
    [levels, setLevels] = useState([0, 0]),
    [micMuted, setMicMuted] = useState(false),
    [meetingId, setMeetingId] = useState("");
  const media = useRef<MediaRecorder | null>(null),
    streams = useRef<MediaStream[]>([]),
    context = useRef<AudioContext | null>(null),
    interval = useRef<ReturnType<typeof setInterval> | null>(null),
    micTrack = useRef<MediaStreamTrack | null>(null);
  const stop = () => {
    if (media.current?.state === "recording") media.current.stop();
  };
  const release = () => {
    if (interval.current) clearInterval(interval.current);
    interval.current = null;
    streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streams.current = [];
    void context.current?.close();
    context.current = null;
  };
  useEffect(() => {
    let gone = false;
    fetch("/api/workspace")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        if (gone) return;
        const p = d.projects.filter((x: Project) => x.role !== "client");
        setProjects(p);
        setProject((old) => old || p[0]?.id || "");
        setStatus("Ready to record.");
      })
      .catch((e) => {
        if (!gone) setError(e.message);
      });
    draftStore()
      .then((d) => {
        if (d && !gone) {
          setDraft(d);
          setProject(d.projectId);
          setTitle(d.title);
          setStatus(
            "Your previous audio is saved here. Play it or retry creating the report.",
          );
        }
      })
      .catch(() => {
        if (!gone)
          setError(
            "Browser storage is unavailable. Enable site storage before recording.",
          );
      });
    return () => {
      gone = true;
    };
  }, []);
  useEffect(() => {
    if (!draft) return;
    const u = URL.createObjectURL(draft.blob);
    // Synchronize the externally allocated Blob URL; cleanup revokes the resource.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [draft]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    if (active || busy) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active, busy]);
  useEffect(
    () => () => {
      if (media.current?.state === "recording") media.current.stop();
      streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      if (interval.current) clearInterval(interval.current);
      void context.current?.close();
    },
    [],
  );
  async function start() {
    setError("");
    setBusy(true);
    setMeetingId("");
    try {
      if (!navigator.mediaDevices?.getDisplayMedia || !window.MediaRecorder)
        throw new Error("Use desktop Chrome or Edge at localhost or HTTPS.");
      // The permission picker must be opened directly from the button click.
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: { suppressLocalAudioPlayback: false } as MediaTrackConstraints,
      });
      streams.current = [display];
      if (!display.getAudioTracks().length)
        throw new Error(
          "No meeting audio shared. Try again: choose Chrome Tab → your Meet tab → enable Share tab audio.",
        );
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      streams.current.push(mic);
      micTrack.current = mic.getAudioTracks()[0];
      setMicMuted(false);
      const ctx = new AudioContext();
      context.current = ctx;
      await ctx.resume();
      const destination = ctx.createMediaStreamDestination();
      const analysers = [display, mic].map((s) => {
        const source = ctx.createMediaStreamSource(
          new MediaStream(s.getAudioTracks()),
        );
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        source.connect(destination);
        return analyser;
      });
      // Never connect captured audio to speakers: Meet continues its own playback.
      const mime = ["audio/webm;codecs=opus", "audio/webm"].find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      if (!mime)
        throw new Error(
          "This browser cannot record WebM audio. Use desktop Chrome or Edge.",
        );
      const recorder = new MediaRecorder(destination.stream, {
        mimeType: mime,
        audioBitsPerSecond: 48000,
      });
      media.current = recorder;
      const parts: Blob[] = [];
      const meta = {
        captureId: crypto.randomUUID(),
        date: new Date().toISOString(),
        title,
        projectId,
      };
      let size = 0;
      let saves = Promise.resolve();
      recorder.ondataavailable = (e) => {
        if (!e.data.size) return;
        parts.push(e.data);
        size += e.data.size;
        const snapshot = { ...meta, blob: new Blob(parts, { type: mime }) };
        saves = saves
          .then(() => draftStore(snapshot))
          .then(() => {})
          .catch(() => {
            setError(
              "Could not save audio in browser storage. Stop and download the recording before closing this page.",
            );
          });
        if (size > 11 * 1024 * 1024) stop();
      };
      recorder.onerror = () => {
        setError(
          "Recording interrupted. Any captured audio will remain available below.",
        );
        stop();
      };
      recorder.onstop = () => {
        release();
        setActive(false);
        const saved = { ...meta, blob: new Blob(parts, { type: mime }) };
        setDraft(saved);
        setStatus("Recording stopped. Listen to it, then create your report.");
        void saves
          .then(() => draftStore(saved))
          .catch(() =>
            setError("Download your recording now; browser storage failed."),
          );
      };
      display.getVideoTracks()[0].onended = stop;
      mic.getAudioTracks()[0].onended = () => {
        setError(
          "Microphone disconnected. Recording stopped to avoid losing your voice.",
        );
        stop();
      };
      recorder.start(5000);
      setActive(true);
      setSeconds(0);
      setStatus(
        "Recording meeting audio and your microphone. Keep this page open; you can switch to Meet.",
      );
      const began = Date.now();
      interval.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - began) / 1000);
        setSeconds(elapsed);
        setLevels(
          analysers.map((a) => {
            const data = new Uint8Array(a.fftSize);
            a.getByteTimeDomainData(data);
            return Math.min(
              100,
              Math.sqrt(
                data.reduce((s, v) => s + (v - 128) ** 2, 0) / data.length,
              ) * 5,
            );
          }),
        );
        if (elapsed >= 1800) stop();
      }, 250);
    } catch (e) {
      release();
      setError(e instanceof Error ? e.message : "Could not start recording.");
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (!draft) return;
    setBusy(true);
    setError("");
    setStatus(
      "Uploading audio and transcribing speech. This may take a few minutes…",
    );
    try {
      const form = new FormData();
      for (const k of ["captureId", "date", "title", "projectId"] as const)
        form.append(k, draft[k]);
      form.append("audio", draft.blob, "meeting.webm");
      const r = await fetch("/api/recordings", {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(240000),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Upload failed");
      setMeetingId(data.meetingId);
      setStatus("Transcript saved. Your report is processing; open it below.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Upload failed. Your audio is still saved.",
      );
      setStatus("Your audio is retained. Fix the error and retry.");
    } finally {
      setBusy(false);
    }
  }
  async function clear() {
    if (
      !confirm(
        "Delete this saved recording from this browser? Download it first if you need a copy.",
      )
    )
      return;
    await draftStore(null);
    setDraft(undefined);
    setUrl("");
    setMeetingId("");
    setStatus("Ready to record.");
  }
  return (
    <main className="record-page">
      <Link href="/">← Workspace</Link>
      <p className="eyebrow">MEETING AUDIO</p>
      <h1>Record meeting</h1>
      <p>
        Capture both sides of your call, then turn the conversation into a
        report. No extension or captions needed.
      </p>
      <section className="record-card">
        <ol>
          <li>
            Join Google Meet in another tab. Tell participants you are
            recording.
          </li>
          <li>
            Click Start recording. Select{" "}
            <strong>Chrome Tab → your Meet tab</strong> and turn on{" "}
            <strong>Share tab audio</strong>.
          </li>
          <li>
            Allow your microphone. Keep this page open while you talk. Use
            headphones to reduce echo.
          </li>
        </ol>
        <p>
          Audio stays in this browser until you click Create report, which sends
          it to the server and Gemini for transcription. Maximum 30 minutes per
          recording, 12 MB. Record longer meetings in parts.
        </p>
      </section>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      <section className="record-card">
        <label>
          Project
          <select
            value={projectId}
            disabled={active || busy || !!draft}
            onChange={(e) => setProject(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {!projects.length && (
          <p>
            <Link href="/projects">Create a project</Link> or{" "}
            <a href="/api/auth/google">sign in with Google</a> first.
          </p>
        )}
        <label>
          Meeting title
          <input
            value={title}
            maxLength={180}
            disabled={active || busy || !!draft}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        {!draft && !active && (
          <label className="record-consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />{" "}
            Participants know and agree that I am recording this call.
          </label>
        )}
        <p role="status">{status}</p>
        {active ? (
          <>
            <h2>
              ● Recording {Math.floor(seconds / 60)}:
              {String(seconds % 60).padStart(2, "0")}
            </h2>
            {["Meeting audio", "Your microphone"].map((label, i) => (
              <label key={label}>
                {label}
                <meter min={0} max={100} value={levels[i]} />
                {levels[i] > 2
                  ? "Sound detected"
                  : "Quiet — check this source while someone speaks"}
              </label>
            ))}
            <button
              className="button secondary"
              onClick={() => {
                const muted = !micMuted;
                if (micTrack.current) micTrack.current.enabled = !muted;
                setMicMuted(muted);
              }}
            >
              {micMuted ? "Unmute recording mic" : "Mute recording mic"}
            </button>
            <p>
              Meet’s mute button does not mute this separate recording
              microphone.
            </p>
            <button className="button" onClick={stop}>
              Stop recording
            </button>
          </>
        ) : (
          !draft && (
            <button
              className="button"
              disabled={busy || !projectId || !title.trim() || !consent}
              onClick={start}
            >
              {busy ? "Opening permissions…" : "Start recording"}
            </button>
          )
        )}
        {draft && !active && (
          <>
            <h2>Listen before creating your report</h2>
            <audio controls src={url} />
            <p>
              {(draft.blob.size / 1024 / 1024).toFixed(2)} MB · Saved on this
              browser. Keep a download for your own backup.
            </p>
            <a className="button secondary" href={url} download="meeting.webm">
              Download audio
            </a>
            {meetingId ? (
              <Link className="button" href={`/meetings/${meetingId}`}>
                Open meeting report
              </Link>
            ) : (
              <button
                className="button"
                disabled={busy || draft.blob.size > 12 * 1024 * 1024}
                onClick={submit}
              >
                {busy ? "Transcribing…" : "Create report"}
              </button>
            )}
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => void clear()}
            >
              New recording
            </button>
          </>
        )}
      </section>
    </main>
  );
}
