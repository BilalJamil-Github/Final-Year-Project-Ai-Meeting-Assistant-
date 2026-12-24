const el = id => document.getElementById(id);
async function act(op, kind) {
  el('start').disabled = el('stop').disabled = true;
  try {
    const result = await chrome.runtime.sendMessage({channel:'audio',op,kind,website:el('website').value,own:el('own').checked});
    const r = op === 'state' ? result : await chrome.runtime.sendMessage({channel:'audio',op:'state'});
    el('start').disabled = r.active || !el('consent').checked;
    el('stop').disabled = !r.active;
    el('markers').hidden = !r.active;
    el('message').textContent = result.error || r.error || (r.active ? 'Recording · '+r.marks+' marked moments' : op === 'stop' ? 'Saved. Your website will open with the audio.' : 'Join a Google Meet call to record.');
  } catch(e) { el('message').textContent = e.message; }
}
el('consent').onchange = () => act('state');
el('start').onclick = () => act('start');
el('stop').onclick = () => act('stop');
for(const b of el('markers').querySelectorAll('button')) b.onclick = () => act('mark',b.textContent);
chrome.storage.local.get('recordingWebsite').then(s => { if(s.recordingWebsite) el('website').value = s.recordingWebsite; act('state'); });
