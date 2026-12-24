let current, lastError = '';
const kinds = ['Decision','Action item','Scope change'];
async function begin(m) {
  if (current) throw Error('Finish the current recording first.');
  const stream = await navigator.mediaDevices.getUserMedia({audio:{mandatory:{chromeMediaSource:'tab',chromeMediaSourceId:m.streamId}},video:false});
  const ctx = new AudioContext();
  let mic, gate;
  try {
    const remote = ctx.createMediaStreamSource(stream);
    remote.connect(ctx.destination);
    const mix = ctx.createMediaStreamDestination();
    remote.connect(mix);
    if (m.own) {
      try { mic = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false}); }
      catch { throw Error('Open Enable microphone for my voice, allow access, then start again.'); }
      gate = ctx.createGain();
      gate.gain.value = 0;
      ctx.createMediaStreamSource(mic).connect(gate).connect(mix);
    }
    await ctx.resume();
    const recorder = new MediaRecorder(mix.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:48000});
    const item = {key:crypto.randomUUID(),code:m.code,website:m.website,started:Date.now(),marks:[]};
    const chunks = [];
    const session = {id:m.id,recorder,item,gate};
    current = session;
    lastError = '';
    session.saved = new Promise(resolve => {
      recorder.ondataavailable = e => { if(e.data.size) chunks.push(e.data); };
      recorder.onstop = async () => {
        clearTimeout(session.timer);
        clearTimeout(session.muteTimer);
        mic?.getTracks().forEach(t => t.stop());
        stream.getTracks().forEach(t => t.stop());
        void ctx.close();
        item.duration = Date.now()-item.started;
        item.blob = new Blob(chunks,{type:recorder.mimeType});
        try {
          if (!item.blob.size) throw Error('No audio data received.');
          await archive('readwrite',s => s.put(item));
          chrome.runtime.sendMessage({channel:'finished',key:item.key}).catch(() => {});
        } catch(e) { lastError = 'Recording could not be saved: '+e.message; }
        current = undefined;
        chrome.runtime.sendMessage({channel:'badge',recording:false}).catch(() => {});
        resolve();
      };
    });
    stream.getAudioTracks()[0].onended = () => end(m.id);
    recorder.start(1000);
    chrome.runtime.sendMessage({channel:'badge',recording:true}).catch(() => {});
    session.timer = setTimeout(() => end(m.id),30*60000);
  } catch(e) {
    current = undefined;
    mic?.getTracks().forEach(t => t.stop());
    stream.getTracks().forEach(t => t.stop());
    void ctx.close();
    throw e;
  }
}
async function end(id) {
  const s = current;
  if (!s || (id !== undefined && id !== s.id)) return;
  clearTimeout(s.timer);
  if (s.recorder.state === 'recording') s.recorder.stop();
  await s.saved;
}
chrome.runtime.onMessage.addListener((m,sender,reply) => {
  if (m.channel !== 'engine' || sender.tab) return;
  (async () => {
    if (m.op === 'mic-state' && current && current.id === m.id && current.gate) {
      const session = current;
      clearTimeout(session.muteTimer);
      session.gate.gain.value = m.unmuted ? 1 : 0;
      session.muteTimer = setTimeout(() => { session.gate.gain.value = 0; },1800);
    }
    if (m.op === 'start') await begin(m);
    if (m.op === 'stop') await end(m.id);
    if (m.op === 'mark' && current && kinds.includes(m.kind))
      current.item.marks.push({kind:m.kind,ms:Date.now()-current.item.started});
    return {active:!!current,marks:current?.item.marks.length || 0,error:lastError};
  })().then(reply,e => reply({error:e.message}));
  return true;
});
