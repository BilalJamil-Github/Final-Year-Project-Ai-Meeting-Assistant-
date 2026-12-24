(() => {
  const joined = () => [...document.querySelectorAll('button,[role="button"]')].some(b =>
    b.getClientRects().length && (b.getAttribute('aria-label')?.toLowerCase().includes('leave call') ||
    [...b.querySelectorAll('i,span')].some(i => i.textContent.trim() === 'call_end')));
  let watching = false;
  const left = () => {
    if (watching) chrome.runtime.sendMessage({channel:'left'}).catch(() => {});
    watching = false;
  };
  chrome.runtime.onMessage.addListener((m, _, reply) => {
    if (m.channel === 'check-call') {
      const inside = joined();
      if (inside && m.watch) watching = true;
      reply({inside});
    }
  });
  function update() {
    if (!watching) return;
    if (!joined()) return left();
    const buttons = [...document.querySelectorAll('button,[role="button"]')];
    const unmuted = buttons.some(b => b.getClientRects().length &&
      /^turn off microphone\b/i.test(b.getAttribute('aria-label') || ''));
    chrome.runtime.sendMessage({channel:'mic-state',unmuted}).catch(() => {});
  }
  new MutationObserver(update).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['aria-label','data-is-muted']});
  setInterval(update, 800);
  window.addEventListener('pagehide', left);
})();
