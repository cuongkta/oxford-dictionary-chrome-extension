# Oxford Dictionary Chrome Extension

## Project Overview

Chrome extension (Manifest V3) that looks up words on Oxford Learner's Dictionaries. Two triggers: popup search and right-click on selected text. Results show word type, IPA, primary definition, and Oxford link. History persists all lookups with a user-editable example field.

## Tech Stack

- **Vanilla HTML/CSS/JS only** — no frameworks, no build step, no npm
- **Manifest V3** — service worker, offscreen document, host permissions
- **No external CDN dependencies** — all assets bundled locally

## File Structure

```
├── manifest.json
├── background.js      # Service worker: fetch + message routing + context menu + storage
├── offscreen.html     # Hidden doc required for DOMParser in MV3
├── offscreen.js       # ONLY place DOMParser runs — parses Oxford HTML
├── popup.html/js/css  # Search input, current result, mini history (last 5)
├── content.js/css     # Floating overlay injected on right-click lookup
├── history.html/js/css # Full history table with inline-editable example
└── icons/             # icon16.png, icon48.png, icon128.png
```

## Data Flow

```
popup.js → sendMessage({ action:"lookup", word })
  → background.js: fetch Oxford (spoofed User-Agent, bypasses CORS)
    → offscreen.js: DOMParser → { word, type, ipa, meaning, hasMultiple, sourceUrl }
    → background.js: save to chrome.storage.local, return result to popup.js

Right-click → background.js: same fetch/parse flow
  → chrome.tabs.sendMessage({ action:"showOverlay", data })
    → content.js: inject floating overlay (dismiss: click outside / Escape / navigate)
```

## Storage Schema

Key: `"history"` in `chrome.storage.local`. Entries prepended (newest first).

```json
{
  "id": "1711234567890",
  "word": "ephemeral",
  "type": "adjective",
  "ipa": "/ɪˈfem.ər.əl/",
  "meaning": "lasting for only a short time",
  "example": "",
  "sourceUrl": "https://www.oxfordlearnersdictionaries.com/definition/english/ephemeral",
  "timestamp": 1711234567890
}
```

- `example` is empty by default; user fills inline in history tab
- `hasMultiple` is transient — used for UI only, never stored
- **Duplicate prevention (upsert):** before saving, check existing entries for a case-insensitive match on `word`
  - Match found: remove old entry, prepend updated entry — preserve `id` and `example`, refresh `timestamp`
  - No match: prepend new entry as normal

## Oxford HTML Selectors

Target: `https://www.oxfordlearnersdictionaries.com/definition/english/{word}`

```javascript
doc.querySelector('.pos')?.textContent.trim()   // word type
doc.querySelector('.phon')?.textContent.trim()  // IPA
doc.querySelector('.def')?.textContent.trim()   // first definition only
```

Multi-definition: if `querySelectorAll('.def').length > 1`, set `hasMultiple: true` and show notice with `sourceUrl` link.

> Selectors may change — verify against live site if parsing breaks.

## Permissions

```json
"permissions": ["storage", "contextMenus", "offscreen", "scripting", "activeTab"],
"host_permissions": ["https://www.oxfordlearnersdictionaries.com/*"]
```

## Key Constraints

- **DOMParser only in offscreen.js** — service workers have no DOM access
- **All storage via `chrome.storage.local`** — never `localStorage`
- **No `eval()`, no inline scripts** — MV3 CSP requirement
- **Only first definition saved** — use `.querySelector('.def')`, not `querySelectorAll`

## Error Messages

| Scenario | Message |
|---|---|
| Word not found (404) | "Word not found. Check spelling and try again." |
| Oxford blocks fetch | "Could not reach Oxford. Please try again." |
| Selector returns null | Show "—" (em dash) |
| Network offline | "No internet connection." |
| Empty search input | Prevent submit, show "Please enter a word." |

## UI Behavior

**Popup:** search input (Enter or button), result area, mini history table (last 5), "View all history →" opens `history.html` in new tab.

**Overlay (content.js):** word/type/IPA/meaning/example (read-only)/Oxford link; dismissed by click outside, Escape, or navigation.

**History tab:** full table (word | type | IPA | meaning | example | source | delete); example cell is inline-editable (saves on blur or Enter); "Clear all history" requires confirmation.
