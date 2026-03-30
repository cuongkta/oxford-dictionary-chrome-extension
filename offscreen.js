chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.action !== 'parseHtml') return;

  const doc = new DOMParser().parseFromString(msg.html, 'text/html');
  const type     = doc.querySelector('.pos')?.textContent.trim()  || '—';
  const ipa      = doc.querySelector('.phon')?.textContent.trim() || '—';
  const meaning  = doc.querySelector('.def')?.textContent.trim()  || '—';
  const hasMultiple = doc.querySelectorAll('.def').length > 1;
  const sourceUrl = `https://www.oxfordlearnersdictionaries.com/definition/english/${encodeURIComponent(msg.word)}`;

  sendResponse({ word: msg.word, type, ipa, meaning, hasMultiple, sourceUrl });
  return true;
});
