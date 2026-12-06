// Tools Ka Pitara extension popup — free counter is shared with the site via the same localStorage key when opened on the site; here we show the extension-local count.
chrome.storage.local.get(['tkp-free'], r => {
  const s = r['tkp-free'] || {};
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const left = s.day === today ? Math.max(0, 3 - (s.used || 0)) : 3;
  document.getElementById('free').textContent = 'Free downloads left today: ' + left + ' / 3';
});
