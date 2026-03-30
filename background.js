// ─── Offscreen helper ────────────────────────────────────────────────────────

async function ensureOffscreen() {
  const existing = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT']
  });
  if (existing.length === 0) {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['DOM_PARSER'],
      justification: 'Parse Oxford HTML with DOMParser'
    });
  }
}

// ─── Fetch + parse ────────────────────────────────────────────────────────────

async function lookupWord(word) {
  const normalized = word.toLowerCase().trim();
  const url = `https://www.oxfordlearnersdictionaries.com/definition/english/${encodeURIComponent(normalized)}`;

  let html;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    if (res.status === 404) return { error: 'Word not found. Check spelling and try again.' };
    if (!res.ok)            return { error: 'Could not reach Oxford. Please try again.' };
    html = await res.text();
  } catch (e) {
    const offline = !navigator.onLine ||
      e.message?.includes('Failed to fetch') ||
      e.message?.includes('network');
    return { error: offline ? 'No internet connection.' : 'Could not reach Oxford. Please try again.' };
  }

  await ensureOffscreen();
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ action: 'parseHtml', html, word: normalized }, (result) => {
      resolve(result);
    });
  });
}

// ─── Storage upsert ───────────────────────────────────────────────────────────

async function saveToHistory(entry) {
  const { history = [] } = await chrome.storage.local.get('history');
  const idx = history.findIndex(e => e.word.toLowerCase() === entry.word.toLowerCase());

  let updated;
  if (idx !== -1) {
    // Preserve id + example; refresh everything else + timestamp
    updated = {
      ...history[idx],
      type:      entry.type,
      ipa:       entry.ipa,
      meaning:   entry.meaning,
      sourceUrl: entry.sourceUrl,
      timestamp: entry.timestamp
    };
    history.splice(idx, 1);
  } else {
    updated = entry;
  }

  history.unshift(updated);
  await chrome.storage.local.set({ history });
  return updated;
}

// ─── Message router ───────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.action === 'lookup') {
    (async () => {
      const result = await lookupWord(msg.word);
      if (!result.error) {
        const now = Date.now();
        const entry = {
          id:        String(now),
          word:      result.word,
          type:      result.type,
          ipa:       result.ipa,
          meaning:   result.meaning,
          example:   '',
          sourceUrl: result.sourceUrl,
          timestamp: now
        };
        const saved = await saveToHistory(entry);
        sendResponse({ ...result, example: saved.example });
      } else {
        sendResponse(result);
      }
    })();
    return true;
  }

  if (msg.action === 'getHistory') {
    chrome.storage.local.get('history', ({ history = [] }) => sendResponse(history));
    return true;
  }

  if (msg.action === 'deleteEntry') {
    (async () => {
      const { history = [] } = await chrome.storage.local.get('history');
      await chrome.storage.local.set({ history: history.filter(e => e.id !== msg.id) });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg.action === 'updateExample') {
    (async () => {
      const { history = [] } = await chrome.storage.local.get('history');
      const entry = history.find(e => e.id === msg.id);
      if (entry) entry.example = msg.example;
      await chrome.storage.local.set({ history });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg.action === 'clearHistory') {
    chrome.storage.local.set({ history: [] }, () => sendResponse({ ok: true }));
    return true;
  }
});

// ─── Context menu ─────────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id:       'oxford-lookup',
    title:    'Look up "%s" in Oxford',
    contexts: ['selection']
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'oxford-lookup') return;
  const word = info.selectionText?.trim();
  if (!word) return;

  chrome.tabs.sendMessage(tab.id, { action: 'showLoading', word });

  const result = await lookupWord(word);
  if (result.error) {
    chrome.tabs.sendMessage(tab.id, { action: 'showError', error: result.error });
    return;
  }

  const now = Date.now();
  const entry = {
    id:        String(now),
    word:      result.word,
    type:      result.type,
    ipa:       result.ipa,
    meaning:   result.meaning,
    example:   '',
    sourceUrl: result.sourceUrl,
    timestamp: now
  };
  const saved = await saveToHistory(entry);

  chrome.tabs.sendMessage(tab.id, {
    action: 'showOverlay',
    data:   { ...result, example: saved.example }
  });
});
