document.addEventListener('DOMContentLoaded', () => {
  const input     = document.getElementById('search');
  const btn       = document.getElementById('search-btn');
  const resultEl  = document.getElementById('result');
  const historyEl = document.getElementById('mini-history-body');
  const viewAll   = document.getElementById('view-all');

  // ── Result rendering ──────────────────────────────────────────────────────

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function clampToTwoLines(el) {
    if (!el) return;
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
    const maxH = lineHeight * 2;
    if (el.scrollHeight <= maxH + 1) return;
    const full = el.title;
    let lo = 0, hi = full.length;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      el.textContent = full.slice(0, mid) + '\u2026';
      if (el.scrollHeight <= maxH + 1) lo = mid; else hi = mid;
    }
    el.textContent = full.slice(0, lo).trimEnd() + '\u2026';
  }

  function renderResult(data) {
    if (data.error) {
      resultEl.className = 'result-area error';
      resultEl.textContent = data.error;
      return;
    }
    resultEl.className = 'result-area result-card';
    resultEl.innerHTML = `
      <div class="result-word">
        <strong>${escHtml(data.word)}</strong>
        <span class="type">${escHtml(data.type)}</span>
      </div>
      <div class="ipa" title="${escHtml(data.ipa)}">${escHtml(data.ipa)}</div>
      <p class="meaning" title="${escHtml(data.meaning)}">${escHtml(data.meaning)}</p>
      ${data.example ? `<p class="example">"${escHtml(data.example)}"</p>` : ''}
      <a class="oxford-link" href="${escHtml(data.sourceUrl)}" target="_blank">View full entry →</a>
      ${data.hasMultiple
        ? `<p class="notice">Multiple definitions found — <a href="${escHtml(data.sourceUrl)}" target="_blank">see all</a></p>`
        : ''}
    `;
    clampToTwoLines(resultEl.querySelector('.meaning'));
  }

  // ── Mini history rendering ────────────────────────────────────────────────

  function renderHistory(history) {
    historyEl.innerHTML = '';
    if (!history || !history.length) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="4" class="empty-row">No lookups yet.</td>';
      historyEl.appendChild(tr);
      return;
    }
    history.slice(0, 5).forEach(e => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="cell-word">${escHtml(e.word)}</td>
        <td class="cell-type">${escHtml(e.type)}</td>
        <td class="cell-ipa" title="${escHtml(e.ipa)}">${escHtml(e.ipa)}</td>
        <td class="cell-meaning" title="${escHtml(e.meaning)}">${escHtml(e.meaning)}</td>
      `;
      historyEl.appendChild(tr);
    });
  }

  // ── Lookup ────────────────────────────────────────────────────────────────

  function doLookup() {
    const word = input.value.trim();
    if (!word) {
      resultEl.className = 'result-area error';
      resultEl.textContent = 'Please enter a word.';
      return;
    }
    resultEl.className = 'result-area loading';
    resultEl.textContent = 'Looking up…';
    btn.disabled = true;

    chrome.runtime.sendMessage({ action: 'lookup', word }, (res) => {
      btn.disabled = false;
      renderResult(res);
      chrome.runtime.sendMessage({ action: 'getHistory' }, renderHistory);
    });
  }

  // ── Event listeners ───────────────────────────────────────────────────────

  btn.addEventListener('click', doLookup);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') doLookup(); });

  viewAll.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('history.html') });
  });

  // ── Init ──────────────────────────────────────────────────────────────────

  chrome.runtime.sendMessage({ action: 'getHistory' }, renderHistory);
  input.focus();
});
