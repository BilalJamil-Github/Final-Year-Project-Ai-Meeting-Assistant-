const $ = (id) => document.getElementById(id);
async function render() {
  const { capture: c, settings: s } = await chrome.storage.local.get([
    "capture",
    "settings",
  ]);
  if (s)
    for (const k of ["appUrl", "projectId", "token", "conference"])
      $(k).value = s[k] || "";
  if (c) {
    $("status").textContent = c.status;
    $("count").textContent = `${c.segments.length} segments saved locally`;
    $("start").disabled = c.active;
    $("stop").disabled = !c.active;
    if (c.meetingUrl) {
      $("meeting").href = c.meetingUrl;
      $("meeting").hidden = false;
    }
  } else {
    $("count").textContent = "0 segments saved";
    $("start").disabled = false;
    $("meeting").hidden = true;
  }
}
for (const type of ["start", "stop", "upload", "clear"])
  $(type).onclick = async () => {
    if (type === "clear" && !confirm("Delete the locally saved capture?"))
      return;
    const r = await chrome.runtime.sendMessage({ type });
    if (r.error) $("status").textContent = r.error;
    else await render();
  };
$("save").onclick = async () => {
  try {
    const url = new URL($("appUrl").value);
    if (
      url.protocol !== "https:" &&
      !(url.protocol === "http:" && url.hostname === "localhost")
    )
      throw new Error("Use HTTPS or http://localhost");
    if (!(await chrome.permissions.request({ origins: [`${url.origin}/*`] })))
      throw new Error("App host permission was not granted");
    await chrome.storage.local.set({
      settings: {
        appUrl: url.origin,
        projectId: $("projectId").value.trim(),
        token: $("token").value.trim(),
        conference: $("conference").value.trim(),
      },
    });
    $("status").textContent = "Settings saved.";
  } catch (e) {
    $("status").textContent = e.message;
  }
};
chrome.storage.onChanged.addListener((changes) => {
  const c = changes.capture?.newValue;
  if (c) {
    $("status").textContent = c.status;
    $("count").textContent = `${c.segments.length} segments saved locally`;
  }
});
render();
