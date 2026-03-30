document.addEventListener('DOMContentLoaded', () => {
  const tbody   = document.getElementById('history-body');
  const clearBtn = document.getElementById('clear-all');

  // ── HTML escaping ──────────────────────────────────────────────────────────

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ── Load + render ──────────────────────────────────────────────────────────

  function load() {
    chrome.runtime.sendMessage({ action: 'getHistory' }, render);
  }

  function render(history) {
    tbody.innerHTML = '';

    if (!history || !history.length) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="7" class="empty-state">No history yet. Look up a word to get started.</td>';
      tbody.appendChild(tr);
      return;
    }

    history.forEach(e => {
      const tr = document.createElement('tr');
      tr.dataset.id = e.id;

      tr.innerHTML = `
        <td class="col-word">${escHtml(e.word)}</td>
        <td class="col-type">${escHtml(e.type)}</td>
        <td class="col-ipa" title="${escHtml(e.ipa)}">${escHtml(e.ipa)}</td>
        <td class="col-meaning">${escHtml(e.meaning)}</td>
        <td class="col-example example-cell" data-id="${escHtml(e.id)}" data-example="${escHtml(e.example || '')}">
          ${e.example
            ? escHtml(e.example)
            : '<span class="add-example">click to add…</span>'}
        </td>
        <td class="col-source">
          <a href="${escHtml(e.sourceUrl)}" target="_blank" rel="noopener">Oxford ↗</a>
        </td>
        <td class="col-actions">
          <button class="del-btn" data-id="${escHtml(e.id)}">Delete</button>
        </td>
      `;

      tbody.appendChild(tr);
    });

    attachListeners();
  }

  // ── Inline example editing ─────────────────────────────────────────────────

  function attachListeners() {
    // Example cell — click to edit
    tbody.querySelectorAll('.example-cell').forEach(cell => {
      cell.addEventListener('click', () => {
        if (cell.querySelector('textarea')) return; // already editing

        const current = cell.dataset.example || '';
        cell.innerHTML = '';

        const ta = document.createElement('textarea');
        ta.value = current;
        ta.rows = 2;
        cell.appendChild(ta);
        ta.focus();
        // Move cursor to end
        ta.selectionStart = ta.selectionEnd = ta.value.length;

        function save() {
          const val = ta.value.trim();
          cell.dataset.example = val;
          chrome.runtime.sendMessage({ action: 'updateExample', id: cell.dataset.id, example: val });
          cell.innerHTML = val
            ? escHtml(val)
            : '<span class="add-example">click to add…</span>';
        }

        ta.addEventListener('blur', save);
        ta.addEventListener('keydown', ev => {
          if (ev.key === 'Enter' && !ev.shiftKey) {
            ev.preventDefault();
            ta.blur(); // triggers save via blur
          }
          if (ev.key === 'Escape') {
            ta.removeEventListener('blur', save);
            cell.innerHTML = current
              ? escHtml(current)
              : '<span class="add-example">click to add…</span>';
          }
        });
      });
    });

    // Delete buttons
    tbody.querySelectorAll('.del-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: 'deleteEntry', id: btn.dataset.id }, load);
      });
    });
  }

  // ── Clear all ──────────────────────────────────────────────────────────────

  clearBtn.addEventListener('click', () => {
    if (window.confirm('Clear all history? This cannot be undone.')) {
      chrome.runtime.sendMessage({ action: 'clearHistory' }, load);
    }
  });

  // ── Init ───────────────────────────────────────────────────────────────────

  load();
});
