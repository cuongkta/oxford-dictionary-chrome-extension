# PRD: Oxford Dictionary Chrome Extension

## 1. Executive Summary

The Oxford Dictionary Chrome Extension is a lightweight browser tool that lets users instantly look up English words via Oxford Learner's Dictionaries without leaving their current page. Users can search from the extension popup or right-click any selected text to trigger an in-page floating overlay — both workflows return the word type, IPA pronunciation, primary definition, and a direct link to the full Oxford entry.

All lookups are automatically saved to a persistent history log. The history tab provides a full searchable table where users can add personal example sentences inline — turning the extension into both a quick reference tool and a personal vocabulary builder.

**MVP Goal:** Deliver a fully functional, zero-dependency Chrome extension (MV3) covering both lookup triggers, persistent history with inline editing, and graceful error handling — packaged and ready for Chrome Web Store submission.

---

## 2. Mission

**Mission Statement:** Make vocabulary lookup frictionless for learners and professionals who read in English, by surfacing authoritative Oxford definitions in context — without tab-switching or copy-pasting.

**Core Principles:**

1. **Zero friction** — A lookup should never require more than one click or keypress from the moment of intent.
2. **Context-preserving** — Results appear inline (overlay) or in a popup; the user's reading flow is never broken by a new tab.
3. **Authoritative source** — All definitions come directly from Oxford Learner's Dictionaries; no third-party APIs or scrapers.
4. **Personal vocabulary ownership** — History is stored locally and privately; users enrich it with their own examples.
5. **No bloat** — Vanilla JS/HTML/CSS only; no frameworks, no build pipeline, no external dependencies.

---

## 3. Target Users

### Primary Persona: The English Learner
- Non-native English speaker at intermediate–advanced level
- Reads articles, papers, or books in Chrome regularly
- Wants quick pronunciation (IPA) and definitions without dictionary app switching
- Builds personal vocabulary lists by hand today (Anki, notebooks, spreadsheets)

### Secondary Persona: The Professional Reader
- Native or fluent English speaker who encounters unfamiliar domain-specific terms
- Reads technical papers, legal documents, or literary texts
- Needs rapid lookup without cognitive context-switching

### Technical Comfort
- Non-technical end users — installs extensions from Web Store, no CLI or config needed
- Comfortable with browser extensions as a category

### Key Pain Points
- Copy → open new tab → search → read → close tab breaks reading flow
- Existing dictionary extensions are bloated, require accounts, or show ads
- Personal vocabulary notes live separately from the lookup tool

---

## 4. MVP Scope

### Core Functionality
- ✅ Popup search: type a word, press Enter or click button, see result
- ✅ Right-click context menu: "Look up in Oxford" on any selected text
- ✅ Result display: word, type, IPA, primary definition, Oxford link
- ✅ Multi-definition notice with link to full entry when more than one def exists
- ✅ Floating overlay on right-click (non-disruptive, dismissible)
- ✅ Persistent history via `chrome.storage.local` (newest first)
- ✅ Mini history preview in popup (last 5 entries)
- ✅ Full history tab (`history.html`) with inline-editable example field
- ✅ Delete individual history entries
- ✅ Clear all history (with confirmation)
- ✅ Error messages for all failure scenarios
- ✅ Duplicate word prevention: if word already exists in history, update timestamp and move to top instead of creating a new entry

### Technical
- ✅ Manifest V3 service worker architecture
- ✅ Offscreen document for DOMParser (MV3 requirement)
- ✅ Spoofed User-Agent header on fetch to bypass Oxford bot-blocking
- ✅ All assets bundled locally — no CDN, no npm

### Out of Scope (Future)
- ❌ Audio pronunciation playback
- ❌ Flashcard / spaced repetition mode
- ❌ Word export (CSV, Anki deck)
- ❌ Sync across devices (chrome.storage.sync)
- ❌ Search suggestions / autocomplete

- ❌ Multiple dictionary sources
- ❌ Dark mode / theme customization
- ❌ Firefox / Edge port
- ❌ Cloud account or user login

---

## 5. User Stories

**US-1: Quick popup lookup**
> As an English learner, I want to type a word in the extension popup and instantly see its definition, IPA, and word type, so that I can understand unfamiliar words without leaving my current tab.
- *Example:* User reads "ephemeral" in an article, clicks the extension icon, types "ephemeral", presses Enter — sees `adjective | /ɪˈfem.ər.əl/ | lasting for only a short time`.

**US-2: Right-click lookup while reading**
> As a reader, I want to select any word on a webpage, right-click, and choose "Look up in Oxford", so that I get an instant definition overlay without navigating away.
- *Example:* User highlights "vicarious" in a news article, right-clicks → "Look up in Oxford" → overlay appears bottom-right with definition.

**US-3: Dismiss overlay without disruption**
> As a reader, I want to close the definition overlay by clicking anywhere outside it or pressing Escape, so that I can return to reading immediately.

**US-4: Review my vocabulary history**
> As a learner, I want to view all words I've looked up in a full history table, so that I can review and reinforce my vocabulary over time.
- *Example:* User opens "View all history →", sees a paginated table with 47 past lookups sorted newest first.

**US-5: Add personal example sentences**
> As a learner, I want to click an example cell in my history and type my own sentence, so that I can anchor each word to a personally meaningful context.
- *Example:* User clicks empty example cell next to "ephemeral", types "The ephemeral beauty of cherry blossoms.", presses Enter — saved instantly.

**US-6: Delete unwanted history entries**
> As a user, I want to delete individual words from my history, so that I can keep my vocabulary list clean and relevant.

**US-9: No duplicate history entries**
> As a learner, I want looking up the same word twice to update its position to the top of history rather than create a duplicate entry, so that my vocabulary list stays clean and each word appears only once.
- *Example:* User looked up "ephemeral" last week. They look it up again today — the existing entry moves to the top with a refreshed timestamp; the previous example sentence is preserved.

**US-7: Access full Oxford entry**
> As a user, I want a direct link to the full Oxford page for any result, so that I can read all definitions, examples, and collocations when needed.

**US-8 (Technical): Graceful error feedback**
> As a user, I want clear error messages when a lookup fails (word not found, no connection, Oxford blocked), so that I understand what went wrong and what to do next.

---

## 6. Core Architecture & Patterns

### Architecture Overview

The extension uses a **hub-and-spoke** message-passing model with `background.js` as the hub. All network I/O, storage, and context menu logic lives in the service worker. UI components (popup, content script, history page) are pure presentation layers that communicate only via `chrome.runtime` messaging.

### Directory Structure

```
oxford-dictionary-chrome-extension/
├── manifest.json
├── background.js          # Service worker hub
├── offscreen.html         # Required shell for DOMParser
├── offscreen.js           # HTML parsing — isolated here only
├── popup.html
├── popup.js
├── popup.css
├── content.js             # Floating overlay injection
├── content.css
├── history.html
├── history.js
├── history.css
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

### Key Design Patterns

- **Single source of truth for storage:** Only `background.js` reads/writes `chrome.storage.local`. No component accesses storage directly.
- **Offscreen isolation:** `DOMParser` is instantiated only in `offscreen.js`. Background receives raw HTML string, sends it to offscreen, receives structured JSON back.
- **Transient vs. persistent data:** `hasMultiple` flag is UI-only and never written to storage.
- **Prepend pattern:** New history entries are unshifted to the array front — no sort step needed on read.

### Message API (internal)

| Action | Sender | Receiver | Payload |
|---|---|---|---|
| `lookup` | popup.js | background.js | `{ word }` |
| `parseHtml` | background.js | offscreen.js | `{ html, word }` |
| `parseResult` | offscreen.js | background.js | `{ word, type, ipa, meaning, hasMultiple, sourceUrl }` |
| `showOverlay` | background.js | content.js | `{ word, type, ipa, meaning, example, sourceUrl, hasMultiple }` |
| `getHistory` | popup.js / history.js | background.js | — |
| `deleteEntry` | history.js | background.js | `{ id }` |
| `updateExample` | history.js | background.js | `{ id, example }` |
| `clearHistory` | history.js | background.js | — |

---

## 7. Features

### Feature 1: Word Lookup Engine
- Fetches `https://www.oxfordlearnersdictionaries.com/definition/english/{word}` via service worker
- Spoofs `User-Agent` header to avoid bot-blocking
- Handles HTTP 404 (word not found), network errors, and parsing failures distinctly
- Passes raw HTML to offscreen doc; receives structured `{ word, type, ipa, meaning, hasMultiple, sourceUrl }`
- **Duplicate check before saving:** before writing to history, search existing entries for a case-insensitive match on `word`
  - If match found: remove old entry, prepend updated entry (preserving `id`, `example`; refreshing `timestamp`)
  - If no match: prepend new entry as normal

### Feature 2: Popup UI
- Search field + submit button; Enter key triggers lookup
- Loading state during fetch
- Result card: word (bold), type (muted), IPA, meaning, Oxford link, multi-def notice if applicable
- Mini history table (last 5): word | type | meaning | example
- "View all history →" opens `history.html` in a new tab

### Feature 3: Context Menu + Floating Overlay
- Context menu item registered on install: "Look up '[selection]' in Oxford"
- Overlay injected into active tab DOM after successful lookup
- Overlay shows: word, type, IPA, meaning, example (if set), Oxford link, multi-def notice
- Dismissal: click outside overlay, `Escape` key, or `visibilitychange` event
- Only one overlay active at a time; previous removed before new injection

### Feature 4: History Management
- Auto-save every successful lookup with duplicate prevention (case-insensitive match on `word`)
- Full history table columns: word | type | IPA | meaning | example | source | delete
- Inline example editing: click cell → `<textarea>` appears → blur or Enter saves
- Row deletion: single row removed from storage array by `id`
- "Clear all history": `window.confirm()` gate before wiping storage

### Feature 5: Error Handling
- All error states surfaced in the result area (popup) or overlay
- No silent failures; every catch block produces a user-readable message

---

## 8. Technology Stack

| Layer | Technology |
|---|---|
| Extension platform | Chrome (Manifest V3) |
| Languages | HTML5, CSS3, Vanilla JavaScript (ES2020+) |
| Storage | `chrome.storage.local` |
| Networking | `fetch` API in service worker |
| HTML parsing | `DOMParser` in offscreen document |
| Build tooling | None — load unpacked or zip for Web Store |
| Package manager | None |
| External APIs | Oxford Learner's Dictionaries (scraping via host permission) |
| Icons | PNG (16×16, 48×48, 128×128) |

**No runtime dependencies. No dev dependencies. No lock files.**

---

## 9. Security & Configuration

### Permissions Rationale
- `storage` — history persistence
- `contextMenus` — right-click trigger
- `offscreen` — DOMParser isolation
- `scripting` — inject content script for overlay
- `activeTab` — target tab for overlay injection
- `host_permissions: oxfordlearnersdictionaries.com/*` — bypass CORS for fetch

### Security Considerations
- **No user credentials stored** — extension is anonymous, local-only
- **No inline scripts** — MV3 CSP prohibits them; all JS in separate files
- **No `eval()`** — prohibited by MV3 and not needed
- **Scraped HTML is parsed in sandboxed offscreen doc** — never injected as raw HTML into any page
- **Overlay injection** is a single `div` with scoped CSS; no `innerHTML` from Oxford content

### Out of Scope
- No authentication system
- No remote configuration
- No telemetry or analytics
- No user accounts

---

## 10. Internal Message API

See Section 6 (Message API table). No external REST API. The only outbound HTTP call is the Oxford page fetch in `background.js`.

Oxford URL pattern:
```
GET https://www.oxfordlearnersdictionaries.com/definition/english/{word}
Headers: { "User-Agent": "Mozilla/5.0 ..." }
```

Response: raw HTML string → passed to offscreen.js for parsing.

---

## 11. Success Criteria

### MVP is successful when:

- ✅ Popup search returns correct word data for common English words
- ✅ Right-click lookup works on any standard webpage
- ✅ Overlay appears within 2 seconds on a normal connection
- ✅ Overlay dismisses cleanly via click-outside, Escape, and navigation
- ✅ Every lookup is saved to history automatically
- ✅ Mini history in popup shows last 5 entries accurately
- ✅ Full history tab renders all stored entries correctly
- ✅ Inline example editing saves and persists across browser restarts
- ✅ Individual and bulk history deletion work correctly
- ✅ Looking up a word already in history moves it to the top and preserves its example; no duplicate row created
- ✅ All 5 error scenarios show the correct user-facing message
- ✅ Extension loads without console errors in Chrome with no flags
- ✅ Passes Chrome Web Store policy requirements (MV3, no remote code)

### Quality Indicators
- Zero use of `localStorage`, `eval()`, or inline scripts
- All `chrome.*` API calls handle promise rejections
- Overlay leaves no DOM artifacts after dismissal
- History array never corrupted by concurrent reads/writes

---

## 12. Implementation Phases

### Phase 1: Core Lookup Engine (Foundation)
**Goal:** End-to-end word lookup working in background — no UI yet.

- ✅ `manifest.json` with all permissions
- ✅ `background.js`: fetch Oxford page with spoofed User-Agent
- ✅ `offscreen.html` + `offscreen.js`: DOMParser extracts word data
- ✅ Message routing: background ↔ offscreen
- ✅ `chrome.storage.local` read/write helpers in background
- ✅ Error handling for 404, network failure, parse failure

**Validation:** Load unpacked; use `chrome.runtime.sendMessage` from DevTools console to trigger a lookup and verify structured result is returned and stored.

---

### Phase 2: Popup UI
**Goal:** Functional popup with search and mini history.

- ✅ `popup.html` layout: search bar, result card, mini history table
- ✅ `popup.css`: clean, readable styling
- ✅ `popup.js`: send lookup message, render result, render last 5 history entries
- ✅ Loading state, error state rendering
- ✅ "View all history →" opens `history.html` in new tab
- ✅ Enter key submits search

**Validation:** Search 5 words via popup; verify result card and mini history populate correctly.

---

### Phase 3: Context Menu + Overlay
**Goal:** Right-click workflow fully functional.

- ✅ Context menu registration in `background.js` (`onInstalled`)
- ✅ `content.js`: overlay injection, positioning, styling
- ✅ `content.css`: scoped overlay styles
- ✅ Overlay dismissal: click-outside, Escape, visibilitychange
- ✅ Single-overlay enforcement (remove previous before injecting new)
- ✅ Overlay renders all result fields including example if set

**Validation:** Select text on 3 different sites; verify overlay appears, shows correct data, and dismisses cleanly.

---

### Phase 4: History Tab + Polish
**Goal:** Full history management and production-ready UX.

- ✅ `history.html` + `history.js` + `history.css`
- ✅ Full table render from `chrome.storage.local`
- ✅ Inline example editing (click → textarea → blur/Enter saves)
- ✅ Delete single row
- ✅ "Clear all history" with `confirm()` gate
- ✅ Source column: clickable Oxford link
- ✅ Icons (16, 48, 128px)
- ✅ Final cross-browser QA in Chrome stable
- ✅ Zip for Chrome Web Store submission

**Validation:** Add 10+ entries, edit examples, delete rows, clear all — verify storage state matches UI at each step.

---

## 13. Future Considerations

- **Audio pronunciation:** Play IPA audio clip from Oxford's audio URLs
- **Export vocabulary:** Download history as CSV or Anki-compatible `.apkg`
- **Sync across devices:** Migrate to `chrome.storage.sync` (100KB quota consideration)
- ~~**Duplicate detection**~~ — moved to MVP scope
- **Search/filter history:** Filter history table by word, type, or date range
- **Dark mode:** Respect `prefers-color-scheme` in popup and overlay
- **Firefox port:** WebExtensions API is largely compatible; minor manifest changes needed
- **Spaced repetition:** Built-in flashcard mode using stored words + examples
- **Multiple definitions:** Show all senses in a scrollable card, not just the first

---

## 14. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Oxford changes CSS class names (`.pos`, `.phon`, `.def`) | Medium | High — all parsing breaks silently | Add a "selectors last verified" date to CLAUDE.md; test on live site before each release; add fallback to `"—"` with a console warning |
| Oxford blocks the service worker fetch (rate limit, bot detection) | Medium | High — lookups fail for all users | Spoof realistic User-Agent; add retry with backoff; show "Could not reach Oxford" error with manual link |
| MV3 service worker terminates mid-fetch (idle timeout) | Low | Medium — lookup silently dropped | Ensure fetch + storage write completes within one event handler; no async state held across events |
| `chrome.storage.local` 10MB quota exceeded by large history | Low | Low — new writes fail | Show warning at 80% capacity; document manual clear; future: add per-entry size cap |
| Chrome Web Store review rejection | Low | Medium — delays launch | Ensure no remote code execution, no unnecessary permissions, privacy policy ready |

---

## 15. Appendix

### Related Documents
- `CLAUDE.md` — Architecture constraints, selectors reference, component responsibilities
- Chrome Extension MV3 docs: https://developer.chrome.com/docs/extensions/develop
- Oxford Learner's Dictionaries: https://www.oxfordlearnersdictionaries.com

### Repository Structure
```
oxford-dictionary-chrome-extension/
├── CLAUDE.md       # Architecture + constraints reference
├── PRD.md          # This document
├── manifest.json
├── background.js
├── offscreen.html / offscreen.js
├── popup.html / popup.js / popup.css
├── content.js / content.css
├── history.html / history.js / history.css
└── icons/
```

### Key Constraints Summary
- Manifest V3 only — no persistent background pages
- Vanilla JS/HTML/CSS — no frameworks, no build step
- DOMParser in offscreen.js only
- All storage via `chrome.storage.local`
- No inline scripts, no `eval()`
