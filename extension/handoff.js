const defaultWebsite = 'http://localhost:3000';
function websiteOrigin(input) {
  const url = new URL(input);
  if (url.protocol !== 'https:' && !(url.hostname === 'localhost' && url.protocol === 'http:'))
    throw Error('Use an HTTPS website or http://localhost.');
  return url.origin;
}
async function openRecording(item) {
  const url = new URL('/meetings/new', websiteOrigin(item.website));
  url.hash = new URLSearchParams({recorder:chrome.runtime.id, capture:item.key}).toString();
  await chrome.tabs.create({url:url.href});
}
chrome.runtime.onMessageExternal.addListener((msg,sender,reply) => {
  if (msg?.type !== 'read-finished-recording' || !sender.url || sender.frameId !== 0 ||
      !/^[a-f0-9-]{36}$/.test(msg.capture || '')) return;
  (async () => {
    const page = new URL(sender.url);
    if (page.pathname !== '/meetings/new') throw Error('Open the meeting import page.');
    const item = await archive('readonly',s => s.get(msg.capture));
    if (!item?.website || page.origin !== item.website) throw Error('Recording unavailable for this website.');
    const data = await new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(item.blob);
    });
    return {data,code:item.code,started:item.started};
  })().then(reply,e => reply({error:e.message}));
  return true;
});
