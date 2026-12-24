(() => {
  let active = false,
    timer = null,
    ids = new WeakMap(),
    last = new Map();
  function scan() {
    if (!active) return;
    const rows = globalThis.MeetCaptionAdapter.rows();
    chrome.runtime
      .sendMessage({
        type: "captionStatus",
        status: rows.length
          ? "Capturing visible captions"
          : "Waiting for captions. Enable captions; if already enabled, this Meet layout may not be supported.",
      })
      .catch(() => {});
    for (const row of rows) {
      let id = ids.get(row.element);
      const prior = id ? last.get(id) : null;
      if (
        !id ||
        (prior &&
          (prior.speaker !== row.speaker ||
            (!row.text.startsWith(prior.text) &&
              !prior.text.startsWith(row.text))))
      ) {
        id = crypto.randomUUID();
        ids.set(row.element, id);
      }
      if (last.get(id)?.text === row.text) continue;
      last.set(id, { text: row.text, speaker: row.speaker });
      chrome.runtime
        .sendMessage({
          type: "segment",
          id,
          speaker: row.speaker,
          text: row.text,
          timestamp: new Date().toISOString(),
        })
        .catch(() => {});
    }
  }
  function start() {
    active = true;
    if (!timer) timer = setInterval(scan, 700);
    scan();
  }
  function stop() {
    active = false;
    if (timer) clearInterval(timer);
    timer = null;
  }
  chrome.runtime.onMessage.addListener((m, _s, reply) => {
    if (m.type === "start") {
      ids = new WeakMap();
      last = new Map();
      start();
      reply({ ok: true });
    }
    if (m.type === "stop") {
      scan();
      stop();
      reply({ ok: true });
    }
  });
  chrome.runtime
    .sendMessage({ type: "resume" })
    .then((r) => {
      if (r?.active) start();
    })
    .catch(() => {});
})();
