importScripts('db.js', 'handoff.js', 'audio-worker.js');
let pending = Promise.resolve();
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.channel) return;
  pending = pending
    .catch(() => {})
    .then(async () => {
      const stored = await chrome.storage.local.get(["capture", "settings"]);
      let c = stored.capture;
      if (msg.type === "resume")
        return { active: !!c?.active && c.tabId === sender.tab?.id };
      if (msg.type === "segment" || msg.type === "captionStatus") {
        if (
          !sender.url?.startsWith("https://meet.google.com/") ||
          !c?.active ||
          sender.tab?.id !== c.tabId
        )
          return { ok: false };
        if (msg.type === "segment") {
          const index = c.segments.findIndex((s) => s.key === msg.id);
          const row = {
            key: msg.id,
            speaker: String(msg.speaker).slice(0, 100),
            text: String(msg.text).slice(0, 6000),
            timestamp: msg.timestamp,
          };
          if (index >= 0)
            c.segments[index] = {
              ...row,
              timestamp: c.segments[index].timestamp,
            };
          else if (c.segments.length < 3000) c.segments.push(row);
        } else c.status = msg.status;
        await chrome.storage.local.set({ capture: c });
        return { ok: true };
      }
      if (sender.tab) return { ok: false };
      if (msg.type === "start") {
        if (c?.segments?.length && !c.uploaded)
          throw new Error("Upload or clear the previous capture first.");
        const [tab] = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        });
        if (!tab?.url?.startsWith("https://meet.google.com/"))
          throw new Error("Open your Google Meet tab first.");
        c = {
          tabId: tab.id,
          captureId: crypto.randomUUID(),
          active: true,
          date: new Date().toISOString(),
          title: tab.title || "Google Meet capture",
          segments: [],
          status: "Waiting for visible captions",
          uploaded: false,
        };
        await chrome.storage.local.set({ capture: c });
        try {
          await chrome.tabs.sendMessage(tab.id, { type: "start" });
        } catch {
          c.active = false;
          await chrome.storage.local.set({ capture: c });
          throw new Error(
            "Reload the Google Meet tab after installing the extension.",
          );
        }
        return { ok: true };
      }
      if (msg.type === "stop") {
        if (c) {
          try {
            await chrome.tabs.sendMessage(c.tabId, { type: "stop" });
          } catch {}
          c.active = false;
          c.status = "Stopped. Review and upload when ready.";
          await chrome.storage.local.set({ capture: c });
        }
        return { ok: true };
      }
      if (msg.type === "clear") {
        if (c?.active) throw new Error("Stop capture first");
        await chrome.storage.local.remove("capture");
        return { ok: true };
      }
      if (msg.type === "upload") {
        if (!c?.segments?.length) throw new Error("No captions captured.");
        if (c.active) throw new Error("Stop capture before uploading.");
        const s = stored.settings;
        if (!s?.token || !s?.projectId)
          throw new Error("Save pairing settings first.");
        const url = new URL(s.appUrl);
        if (
          url.protocol !== "https:" &&
          !(url.protocol === "http:" && url.hostname === "localhost")
        )
          throw new Error("Use HTTPS or localhost.");
        const payload = {
          projectId: s.projectId,
          captureId: c.captureId,
          title: c.title,
          date: c.date,
          segments: c.segments.map(({ speaker, text, timestamp }) => ({
            speaker,
            text,
            timestamp,
          })),
          ...(s.conference ? { conference: s.conference } : {}),
        };
        const r = await fetch(`${url.origin}/api/extension`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${s.token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Upload failed");
        c.uploaded = true;
        c.meetingUrl = `${url.origin}/meetings/${data.meetingId}`;
        c.status = "Uploaded. Open the meeting to see processing status.";
        await chrome.storage.local.set({ capture: c });
        return { ok: true };
      }
      return { ok: false };
    });
  pending.then(reply, (e) => reply({ error: e.message }));
  return true;
});
chrome.tabs.onRemoved.addListener((id) => {
  pending = pending
    .catch(() => {})
    .then(async () => {
      const { capture: c } = await chrome.storage.local.get("capture");
      if (c?.tabId === id) {
        c.active = false;
        c.status =
          "Meet tab closed. Capture saved locally. This does not mean the conference ended.";
        await chrome.storage.local.set({ capture: c });
      }
    });
});
