const room = /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?(?:[?#].*)?$/;
const engine = (op, data = {}) => chrome.runtime.sendMessage({channel:'engine',op,...data});
const hasEngine = async () => (await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']})).length > 0;
let sequence = Promise.resolve();
function queue(fn) {
  const result = sequence.then(fn);
  sequence = result.catch(() => {});
  return result;
}
async function stopTab(id) {
  if (await hasEngine()) await engine('stop',{id});
}
chrome.tabs.onRemoved.addListener(id => queue(() => stopTab(id)));
chrome.tabs.onUpdated.addListener((id, change) => {
  if (change.status === 'loading' || change.url) queue(() => stopTab(id));
});
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m.channel === 'finished' && sender.url === chrome.runtime.getURL('engine.html')) {
    archive('readonly',s => s.get(m.key)).then(openRecording).then(() => reply({ok:true}),e => reply({error:e.message}));
    return true;
  }
  if (m.channel === 'reopen' && sender.url === chrome.runtime.getURL('review.html')) {
    (async () => {
      const item = await archive('readonly',s => s.get(m.key));
      if (!item) throw Error('Recording is missing.');
      if (!item.website) {
        const saved = await chrome.storage.local.get('recordingWebsite');
        item.website = websiteOrigin(saved.recordingWebsite || defaultWebsite);
        await archive('readwrite',s => s.put(item));
      }
      await openRecording(item);
    })().then(() => reply({ok:true}),e => reply({error:e.message}));
    return true;
  }
  if (m.channel === 'mic-state' && sender.tab && room.test(sender.url)) {
    engine('mic-state',{id:sender.tab.id,unmuted:m.unmuted === true}).catch(() => {});
    return;
  }
  if (m.channel === 'badge' && sender.url === chrome.runtime.getURL('engine.html')) {
    chrome.action.setBadgeText({text:m.recording ? 'REC' : ''});
    return;
  }
  if (m.channel === 'left' && sender.tab) {
    queue(() => stopTab(sender.tab.id));
    return;
  }
  if (m.channel !== 'audio' || sender.url !== chrome.runtime.getURL('popup.html')) return;
  queue(async () => {
    if (m.op === 'start') {
      const [tab] = await chrome.tabs.query({active:true,lastFocusedWindow:true});
      if (!room.test(tab?.url)) throw Error('Open the joined Google Meet call and click the extension there.');
      let call;
      try { call = await chrome.tabs.sendMessage(tab.id,{channel:'check-call',watch:true}); } catch {}
      if (!call?.inside) throw Error('Join the call first. If already joined, reload Meet and rejoin. A recognizable hang-up control is required.');
      if (!await hasEngine()) await chrome.offscreen.createDocument({url:'engine.html',reasons:['USER_MEDIA'],justification:'Record the selected Google Meet call while its popup is closed.'});
      const state = await engine('state');
      if (state.active) throw Error('A meeting is already recording.');
      const website = websiteOrigin(m.website || defaultWebsite);
      await chrome.storage.local.set({recordingWebsite:website});
      const streamId = await chrome.tabCapture.getMediaStreamId({targetTabId:tab.id});
      return engine('start',{id:tab.id,website,own:m.own === true,code:new URL(tab.url).pathname.slice(1),streamId});
    }
    if (!await hasEngine()) return {active:false};
    return engine(m.op,{kind:m.kind});
  }).then(reply,e => reply({error:e.message}));
  return true;
});
