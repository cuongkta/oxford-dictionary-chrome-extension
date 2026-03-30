// ── Overlay management ────────────────────────────────────────────────────────

function handleEsc(e) {
  if (e.key === 'Escape') removeOverlay();
}

function removeOverlay() {
  const existing = document.getElementById('oxford-overlay');
  if (existing) existing.remove();
  document.removeEventListener('keydown', handleEsc);
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Shared overlay builder ────────────────────────────────────────────────────

function showOverlayElement(contentHtml) {
  removeOverlay();
  const el = document.createElement('div');
  el.id = 'oxford-overlay';
  el.innerHTML = `
    <button id="oxford-close" aria-label="Close">✕</button>
    ${contentHtml}
  `;
  document.body.appendChild(el);

  el.querySelector('#oxford-close').addEventListener('click', removeOverlay);
  document.addEventListener('keydown', handleEsc);

  setTimeout(() => {
    document.addEventListener('click', function outsideHandler(e) {
      if (!el.contains(e.target)) {
        removeOverlay();
        document.removeEventListener('click', outsideHandler);
      }
    });
  }, 0);

  document.addEventListener('visibilitychange', function visHandler() {
    if (document.hidden) {
      removeOverlay();
      document.removeEventListener('visibilitychange', visHandler);
    }
  });

  return el;
}

// ── Message listener ──────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'showLoading') {
    showOverlayElement(`<div class="oxford-loading">Looking up "<strong>${escHtml(msg.word)}</strong>"…</div>`);
    return;
  }

  if (msg.action === 'showError') {
    showOverlayElement(`<p class="oxford-error">${escHtml(msg.error)}</p>`);
    return;
  }

  if (msg.action !== 'showOverlay') return;

  const d = msg.data;
  showOverlayElement(`
    <div class="oxford-word-row">
      <strong class="oxford-word">${escHtml(d.word)}</strong>
      <span class="oxford-type">${escHtml(d.type)}</span>
    </div>
    <div class="oxford-ipa" title="${escHtml(d.ipa)}">${escHtml(d.ipa)}</div>
    <p class="oxford-meaning">${escHtml(d.meaning)}</p>
    ${d.example ? `<p class="oxford-example">"${escHtml(d.example)}"</p>` : ''}
    <a class="oxford-link" href="${escHtml(d.sourceUrl)}" target="_blank" rel="noopener">View full entry →</a>
    ${d.hasMultiple
      ? `<p class="oxford-notice">Multiple definitions — <a href="${escHtml(d.sourceUrl)}" target="_blank" rel="noopener">see all</a></p>`
      : ''}
  `);
});
