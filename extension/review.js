const main = document.querySelector('main');
const element = (tag,text) => Object.assign(document.createElement(tag),{textContent:text});
async function load() {
  const calls = await archive('readonly',s => s.getAll());
  if (!calls.length) main.textContent = 'No saved meetings yet.';
  for (const c of calls.sort((a,b) => b.started-a.started)) {
    const card = element('article','');
    const url = URL.createObjectURL(c.blob);
    const audio = Object.assign(document.createElement('audio'),{controls:true,src:url});
    card.append(element('h2',c.code),element('p',new Date(c.started).toLocaleString()+' · '+Math.round(c.duration/1000)+' seconds'),audio);
    for (const mark of c.marks) {
      const sec = Math.floor(mark.ms/1000);
      const b = element('button',Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')+' '+mark.kind);
      b.onclick = () => { audio.currentTime = mark.ms/1000; void audio.play(); };
      card.append(b);
    }
    const download = Object.assign(element('a','Download audio'),{href:url,download:c.code+'-'+c.started+'.webm'});
    const del = element('button','Delete recording');
    del.onclick = async () => {
      if (!confirm('Delete this saved call and its marks?')) return;
      await archive('readwrite',s => s.delete(c.key));
      audio.pause(); URL.revokeObjectURL(url); card.remove();
    };
    const open = element('button','Open audio on website');
    open.onclick = async () => {
      const result = await chrome.runtime.sendMessage({channel:'reopen',key:c.key});
      if (result?.error) open.textContent = result.error;
    };
    card.append(open,download,del); main.append(card);
  }
}
load().catch(e => { main.textContent = e.message; });
