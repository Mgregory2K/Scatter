# Scatter — Complete Manual

**Version:** 0.13 (package/config still tagged `0.1.0`)
**Platform:** Windows / macOS / Linux desktop (Tauri 2 + React 19)
**Repo:** https://github.com/Mgregory2K/Scatter
**Status:** Working prototype / daily-driver candidate. Not yet built into distributable binaries.
**Audience:** end users, and developers maintaining or extending the app.

---

## Part 1 — What Scatter Is

Scatter is a **digital corkboard**. It is a single full-window surface where you drop
files, images, links, and quick notes as free-floating cards. You move them around by
hand. Nothing nests, nothing is filed, nothing is hidden in a folder tree. You find things
the way you find things on a real corkboard: *"it's the yellow one near the top-left, under
the screenshot."*

It is deliberately **not** Notion / OneNote / Obsidian / Miro. There is no hierarchy, no
database, no sync, no account, no AI assistant. The design rule for every feature is:

1. Does this **reduce friction**?
2. Does this **preserve effortless chaos**?

If either answer is "no", the feature does not ship.

The product identity the project is aiming at: **"externalized spatial working memory —
your brain's messy side table."**

---

## Part 2 — User Manual

### 2.1 Getting a card onto the board

| You do this | Scatter does this |
|---|---|
| Drag a file from Explorer/Finder onto the window | Copies the file into Scatter's own storage, drops a **file card** where you released it |
| Drag an image file | Same, but shows a **thumbnail card** with a preview |
| Drag a link / selected text from a browser | Drops a **link card** (URL) or a **note card** (plain text) |
| Drag an `<img>` off a web page | Drops an **image card** referencing that image URL |
| Press **Ctrl+V** with an image on the clipboard (e.g. a screenshot) | Imports the image and drops it on the board |
| Press **Ctrl+V** with text/URL on the clipboard | Drops a note card or link card |
| Click **+ Note** in the toolbar | Drops a blank note card near the top-left |

Multiple files dropped at once are fanned out diagonally so they don't stack exactly.

### 2.2 Working with cards

- **Move** — click and drag anywhere on the card body.
- **Resize** — drag the small handle in the bottom-right corner. Minimum sizes are enforced
  per type so cards never collapse to nothing.
- **Raise to front** — clicking or dragging a card automatically brings it above the others.
- **Open (double-click):**
  - Note → opens the note editor (big title + body + color picker).
  - Link → opens the URL in your default browser.
  - Image → opens a large in-app preview overlay.
  - File → opens the file with your operating system's default app.
- **Delete** — drag the card onto the **trash can** (bottom-right). Recoverable.
- **Stash** — drag the card onto the **Junk Drawer** cabinet (upper-right). Not deleted,
  just out of sight.

### 2.3 The note editor

Double-click a note to open it. You get:

- A **title** field (first line, big).
- A **body** text area (free text, newlines preserved).
- A **color palette** — six swatches. Click one to recolor the note.
- **Move to Trash** / **Move to Junk** / **Done** buttons.

Notes are saved continuously as you type — there is no "save" button.

### 2.4 Colors

Six note colors, each with a *suggested* meaning (the meaning is entirely yours to decide):

| Color | Hex | Suggested use |
|---|---|---|
| Yellow | `#fff3a3` | Default / general |
| Pink | `#ffb3d9` | Important / action needed |
| Green | `#c7e9c0` | Reference / read-only |
| Blue | `#b3d9ff` | Task / to-do |
| Orange | `#ffe0b3` | Food / shopping / lists |
| Purple | `#e6d9f5` | Idea / brainstorm |

The toolbar has a **🎨 Sequential / 🎨 Random** toggle:

- **Sequential** — new notes cycle through the palette in order.
- **Random** — new notes get a random color, so no two neighbors look alike (easier visual
  scanning).

Non-note cards are tinted automatically by type (links greenish, images white, files
blue-grey) and carry a small **type badge** (`NOTE`, `LINK`, `IMG`, `PDF`, `DOC`, `XLS`,
`PPT`, `TXT`, `DATA`, `FILE`). File cards also show a document icon, the file kind, a
"Stored in Scatter" confirmation, and the file size.

### 2.5 The Junk Drawer

A filing-cabinet graphic pinned near the top-right.

- Drag a card onto it, or drop a file directly onto it, to **stash** the item.
- Click the cabinet to open the **Junk Drawer window**, which lists everything stashed.
- From that list: **Put on Board** (restore), **Delete** (permanent), or **Empty Junk
  Drawer**.
- The cabinet shows a live count ("3 stashed" / "Drop here").

Trash vs Junk is a deliberate psychological split:
**Trash = "I deleted this, I might undo it." Junk = "I'm keeping this, just not looking at it."**

### 2.6 The Trash

A 1990s-style trash can pinned bottom-right.

- Drag a card onto it to delete.
- Click it to open the **Trash** list: **Restore** any single item, or **Empty Trash**.
- Restored items are nudged back inside the visible area if they were near an edge.

### 2.7 Window modes

| Button | Shortcut | Effect |
|---|---|---|
| 📍 / 📌 Pin | **Ctrl+Alt+S** | Toggle borderless **fullscreen** ("pinned to this monitor") |
| 🔓 / 🔒 Lock | **Ctrl+Alt+B** | **Lock mode** — disables moving, resizing, editing, dropping, opening files. The board becomes a read-only wall. A faint "LOCKED" watermark appears bottom-right. |
| ⬇️ / ⬆️ Always-on-top | *(button only)* | Keep the window above all other windows |
| **Esc** | — | Unpin (exit fullscreen) if pinned |

Lock and Always-on-top persist between sessions. Pin state does **not** persist.

### 2.8 Reset

The **Reset** button clears the current board layout only. You must type
`RESET SCATTER` to confirm. Reset does **not** empty Trash or the Junk Drawer, and does
**not** delete any imported files from disk.

### 2.9 Where your data lives

**Imported files** (the source of truth) are copied into your OS app-data directory:

```
Windows:  C:\Users\<you>\AppData\Roaming\com.micha.scatter\artifacts\<id>\<filename>
macOS:    ~/Library/Application Support/com.micha.scatter/artifacts/<id>/<filename>
Linux:    ~/.local/share/com.micha.scatter/artifacts/<id>/<filename>
```

**Board layout, trash, junk, and settings** are stored in the webview's `localStorage`
under these keys:

| Key | Contents |
|---|---|
| `scatter-board-v13-artifact-import` | all cards on the board |
| `scatter-trash-v13-artifact-import` | trashed cards |
| `scatter-junk-v13` | stashed cards |
| `scatter-settings-v01` | `{ isLocked, isAlwaysOnTop, randomizeColors }` |

This `localStorage` is kept in the app's own data folder and survives restarts and app
updates. It is **not** synced anywhere and there is currently **no built-in export/backup**.
If you want a backup today, copy the `artifacts/` folder — the files are the important part.

### 2.10 Known limitations (as of v0.13)

- **Dragging a card *out* of Scatter to the desktop / Gmail / Teams does not actually
  produce a file.** Only file cards are draggable, and the drag currently carries the file
  *path as text*, not the file itself. This is the single biggest gap versus the plan (see
  Part 5).
- No sync, no multi-device, by design.
- No search — navigation is purely visual.
- No tags — color is the only classification.
- No multi-monitor placement memory, no multiple boards.
- Remote/web images are stored as a URL only, not downloaded — they break if the source
  goes away or you're offline.
- Deleting cards never reclaims disk space in `artifacts/`.
- No distributable installer yet — must be run from source.

---

## Part 3 — Technical Manual

### 3.1 Stack

| Layer | Choice |
|---|---|
| Desktop shell | **Tauri 2** (Rust core, system webview — WebView2 on Windows) |
| Frontend | **React 19** + **TypeScript ~5.8** |
| Bundler / dev server | **Vite 7** on fixed port **1420** |
| Rust plugins | `tauri-plugin-opener`, `tauri-plugin-fs` |
| JS packages | `@tauri-apps/api`, `@tauri-apps/plugin-opener`, `@tauri-apps/plugin-fs` |
| Persistence | OS filesystem (imported files) + webview `localStorage` (board state) |
| Database | none |
| Network | none |

### 3.2 Repository layout (`current/` is the real project)

```
current/
├── src/
│   ├── App.tsx           ← ENTIRE frontend: state, logic, UI (~1,120 lines)
│   ├── App.css           ← ENTIRE stylesheet (~750 lines)
│   ├── main.tsx          ← React root
│   ├── styles.css        ← leftover Vite template CSS (unused)
│   └── assets/           ← leftover Vite template SVGs (unused)
├── src-tauri/
│   ├── src/lib.rs        ← Rust commands: import_artifact, open_artifact_path
│   ├── src/main.rs       ← entry point → scatter_react_lib::run()
│   ├── Cargo.toml        ← crate name: scatter_react_lib
│   ├── tauri.conf.json   ← window config, bundle config
│   └── capabilities/default.json ← permission allowlist
├── index.html            ← still titled "Tauri + React + Typescript"
├── package.json          ← name "scatter-react", version 0.1.0
├── vite.config.ts
│
├── App.tsx, App.css, lib.rs          ← STALE loose copies of an earlier v0.13 draft (857/664/149 lines)
├── scatter_v013_step1_replacement_files/   ┐
├── scatter_v013_step2_file_card_visual_trust/ │ historical incremental-build snapshots,
├── scatter_v013_step3_junk_drawer_capture/    │ each a near-duplicate of the whole source
├── scatter_v013_step3b_cabinet_safe_reset/  ┘
├── ChatGPT_snapshot_20260508_1509.md     ← the PLAN (see Part 4)
├── Scatter_source_snapshot_*.txt         ← full source dump, text
├── scatter_app.txt                       ← binary `tree` output (not useful)
├── files (10).zip                        ← packaged deliverable archive
├── SCATTER_README.md                     ← the real README
└── README.md                             ← still the Tauri template README
```

There is also a sibling `C:\Projects\Scatter\previous\` directory — an older,
pre-git working copy. Not part of the repo.

### 3.3 Data model

```ts
type ArtifactInfo = {
  id: string;          // nanosecond timestamp, also the storage sub-folder name
  fileName: string;    // sanitized, max 180 chars
  storedPath: string;  // absolute path inside artifacts/
  extension: string;   // lowercase, no dot
  sizeBytes: number;
};

type BoardObject = {
  id: string;                                   // crypto.randomUUID()
  type: "note" | "file" | "image" | "link";
  x: number; y: number; z: number;              // position + stacking
  w?: number; h?: number;                       // size
  title: string;
  body?: string;                                // note text, or link URL echo
  color?: string;                               // notes only
  path?: string;                                // stored file path
  image?: string;                               // data URL (local) or remote URL
  url?: string;                                 // link / image source
  artifact?: ArtifactInfo;
  deletedAt?: number;                           // set when moved to trash/junk
};
```

The board is three arrays in React state — `objects`, `trash`, `junk` — each mirrored to
`localStorage` by a `useEffect`.

### 3.4 Rust backend (`src-tauri/src/lib.rs`)

Two `#[tauri::command]` functions, registered in `run()`:

| Command | Signature | Behavior |
|---|---|---|
| `import_artifact` | `(app, fileName: String, bytes: Vec<u8>) -> Result<StoredArtifact, String>` | Rejects empty files. Sanitizes the name. Creates `artifacts/<nanos-id>/`, writes the bytes, returns metadata. |
| `open_artifact_path` | `(path: String) -> Result<(), String>` | Verifies the path exists, then shells out: `explorer.exe` (Windows) / `open` (macOS) / `xdg-open` (Linux). |

Helpers: `safe_file_name`, `artifact_id` (nanosecond timestamp), `extension_for`,
`artifact_root` (→ `app_data_dir()/artifacts`).

Note: `tauri-plugin-fs` is initialized but the frontend never calls it directly — all
file writes go through `import_artifact`. The `SCATTER_BUILD_COMPLETE.md` doc mentions a
third command `validate_artifact_exists()`; it was never implemented.

### 3.5 Permissions (`capabilities/default.json`)

```
core:default
core:window:allow-set-fullscreen
core:window:allow-set-always-on-top
core:window:allow-set-decorations
core:window:allow-set-resizable
opener:default / opener:allow-open-path / opener:allow-open-url
fs:default
fs:allow-appdata-read-recursive / fs:allow-appdata-write-recursive
fs:scope-appdata-recursive
```

### 3.6 Window configuration (`tauri.conf.json`)

- 1200×800 initial, titled "Scatter".
- **`dragDropEnabled: false`** — this is intentional and required: it hands drag-and-drop
  to the HTML layer so the webview's `drop` events fire with real `File` objects. With
  Tauri's native drag-drop on, the browser events are suppressed.
- `security.csp: null` — no Content-Security-Policy (acceptable for a fully local app,
  but see Part 5).
- `identifier: com.micha.scatter`, `productName: Scatter`, `version: 0.1.0`.

### 3.7 Frontend event wiring (all in `App.tsx`)

- `window` `paste` listener → screenshot / text / URL import.
- `window` `drop` + `dragover` + `dragleave` listeners → file / image / link import, with
  Junk-Drawer hit-testing on the drop point.
- `window` `keydown` listener → Ctrl+Alt+S / Ctrl+Alt+B / Esc.
- Board-level React mouse handlers (`onMouseMove` / `onMouseUp` / `onMouseLeave`) drive
  dragging and resizing; trash/junk hover state is recomputed from `getBoundingClientRect`
  on every move while a drag is active.

### 3.8 Build & run

```bash
cd current
npm install
npm run tauri dev      # dev: Vite on :1420 + Tauri window, hot reload
npm run tauri build    # release: tsc → vite build → native bundle in src-tauri/target/release/
```

Requirements: Node 18+, Rust toolchain, and the platform's Tauri prerequisites
(WebView2 on Windows — preinstalled on Win11; `webkit2gtk` on Linux).

There is currently **no `node_modules/`, no `dist/`, and no `target/` build** in the tree —
the app has not been compiled into a binary yet. There is no CI, no test suite, no linter
config.

---

## Part 4 — Where the Plan Lives, and Current Status

### 4.1 The plan documents

| Document | What's in it |
|---|---|
| `current/ChatGPT_snapshot_20260508_1509.md` | **The primary plan.** Contains (a) the original concept brief + competitive analysis, and (b) a section titled **"Scatter — Next Phase (The 'Daily Driver' Phase)"** with a 9-item prioritized backlog. |
| `SCATTER_BUILD_COMPLETE.md` | v0.13 completion notes + a version roadmap (v0.14 Google Drive backup, v0.15 PDF thumbnails / link previews, v1.0 multi-monitor). |
| `SCATTER_SHIPPING_CHECKLIST.md` / `GITHUB_SHIPPING_GUIDE.md` | Step-by-step release process (GitHub repo, build, tag, release, announce). |
| `SCATTER_COLOR_GUIDE.md` | The color system rationale + examples. |
| `SCATTER_README.md` | User-facing README (roadmap: v0.14 Drive backup, v0.15 PDF thumbnails). |

### 4.2 Status of the "Next Phase" backlog

| # | Plan item | Priority (plan) | Status | Notes |
|---|---|---|---|---|
| 1 | Double-click opens everything | CRITICAL | **Mostly done** | Notes→editor, links→browser, images→preview, files→OS default via `explorer/open/xdg-open`. Per-type routing (Word/Excel/PDF) relies on the OS default handler, which is acceptable. |
| 2 | Outbound drag (Scatter → desktop / Gmail / etc.) | VERY HIGH | **Broken / stub** | Only file cards are `draggable`; `onDragStart` sets `text/plain` = the path string. No real file payload, no `DownloadURL`, images/notes/links not draggable at all. Needs `tauri-plugin-drag` or equivalent. |
| 3 | Visual artifact identity | HIGH | **Done** | Type badges, per-type tint, document icon with extension colors, "Stored in Scatter" pill. |
| 4 | Hover + interactivity cues | HIGH | **Partial** | Shadow-lift on hover + "Drag out or double-click to open" hint on files. Missing: per-type cursor, glyphs, tooltips. |
| 5 | Filename management | MEDIUM | **Partial** | 2-line clamp + ellipsis on titles. Missing: hover tooltip with full name, expand-on-demand. |
| 6 | Board persistence hardening (→ SQLite) | MEDIUM | **Not started** | Still `localStorage`. No export, no recovery, no migration. |
| 7 | Junk Drawer | MEDIUM | **Done** | Cabinet, drag-in, drop-file-in, modal, restore / delete / empty, live count. |
| 8 | Multi-board states | LATER | **Not started** | — |
| 9 | Multi-monitor awareness | LATER | **Not started** | No monitor targeting or placement memory. |

### 4.3 Status of the version roadmap

| Version | Scope | Status |
|---|---|---|
| v0.13 | Corkboard, import, colors, junk, trash, pin/lock | **Shipped to repo** (1 commit, June 2026). Not built into binaries, no GitHub Release. |
| v0.14 | One-click Google Drive backup / restore, board JSON export/import | **Not started** |
| v0.15 | PDF first-page thumbnails, rich link previews (title/favicon/OG image) | **Not started** |
| v1.0 | Multi-monitor layouts, custom shortcuts, export board as image | **Not started** |

### 4.4 Explicitly-not-building list (from the plan — still honored)

AI assistant, task management, reminders, notifications, kanban, cloud sync, mandatory
accounts, collaboration, tagging systems, OCR, dashboards, productivity metrics, focus
mode, gamification, workflows, "databases pretending to be boards."

---

## Part 5 — Code Audit

Reviewed: `current/src/App.tsx`, `current/src/App.css`, `current/src-tauri/**`,
config, git state. The app has **no known crash bugs**; the findings below are correctness
gaps, polish, and hygiene.

### 5.1 Functional gaps

| # | Severity | Finding |
|---|---|---|
| A1 | **High** | **Outbound file drag doesn't work.** `onDragStart` puts `item.artifact.storedPath` into `text/plain`. Dropping on Explorer/Gmail/Teams pastes a path string, not a file. The plan's "killer feature" (backlog #2) is effectively absent. `SCATTER_BUILD_COMPLETE.md` even contradicts itself — lists drag-out as both a shipped feature and a known limitation. |
| A2 | **High** | **Orphaned files accumulate forever.** Emptying Trash / deleting from Junk / Reset never removes anything under `artifacts/`. There is no `delete_artifact` Rust command. Long-term disk leak with no UI to clean it. |
| A3 | Medium | **`open_artifact_path` uses `explorer.exe <path>`.** For most files this opens the default app, but for folders/some types it opens a new Explorer window instead. `tauri-plugin-opener` (already a dependency) exposes `openPath`, which is the correct, cross-platform primitive. `Command::new("explorer.exe")` also has argument-injection sharp edges. |
| A4 | Medium | **Remote images are never downloaded.** `addImageUrl` stores only the URL. Contradicts the "everything is stored locally, offline-safe" promise; card breaks if the source dies. |
| A5 | Medium | **Global shortcuts only fire when the window is focused.** The concept doc calls for a *system-wide* instant pin/unpin hotkey. Needs `tauri-plugin-global-shortcut`. |
| A6 | Medium | **Pin state isn't persisted.** `scatter-settings-v01` saves `isLocked` and `isAlwaysOnTop` but not `isPinned`, and nothing restores fullscreen or monitor placement on launch. A "pinned board" doesn't stay pinned across restarts. |
| A7 | Low | **"Pinned" ≠ un-minimizable.** Fullscreen blocks dragging, but Win+D / Win+M / taskbar can still minimize it. The concept's "cannot accidentally minimize" isn't enforced (no `skipTaskbar`, no minimize handler, no desktop-widget layering). |
| A8 | Low | **Link type badge has no color.** `artifactBadge` returns `"LINK"` → class `type-link`, but the stylesheet defines `.type-url`, not `.type-link`. Link badges fall back to the default dark chip. |

### 5.2 Code quality / correctness nits

| # | Finding |
|---|---|
| B1 | In the note-editor color picker, the swatch `<button>` has `title: c.label` **inside the `style` object** (`src/App.tsx` ~line 1078). Not a valid CSS property — silently ignored. The real `title={c.label}` prop is also set, so it's harmless dead code. Remove it. |
| B2 | `colorCursor` is a module-level mutable counter. Sequential colors continue from wherever the last note left off and reset to Yellow on reload — mildly surprising, not wrong. |
| B3 | `App.css` still contains large blocks for a separate Junk-Drawer *window* (`.junkDrawerWindow`, `.junkDropMessage`, `.junkStatus`, …) that the current single-window implementation never renders. Dead CSS. |
| B4 | `src/styles.css` and `src/assets/*.svg` are untouched Vite-template leftovers. `src/main.tsx` imports React template boilerplate only — fine, but the assets are unused. |
| B5 | `dragleave` on `window` sets `junkHot=false` on every child-boundary crossing — causes minor flicker of the cabinet highlight during a drag across cards. Use a counter or check `relatedTarget`. |
| B6 | `onMouseLeave` on `.board` cancels any in-progress drag/resize. If the cursor briefly leaves the window during a fast drag, the card is dropped mid-air. Consider pointer capture (`setPointerCapture`) or listening on `document`. |
| B7 | No guard against dropping the same OS file twice — always creates a new `artifacts/<id>/` copy. Acceptable ("effortless chaos"), worth a note. |

### 5.3 Project hygiene

| # | Finding |
|---|---|
| C1 | **Version drift.** `package.json` = `0.1.0`, `Cargo.toml` = `0.1.0`, `tauri.conf.json` = `0.1.0`, but everything is called "v0.13". Pick one scheme. |
| C2 | **Identity drift.** Crate/npm name `scatter-react`; product `Scatter`; `index.html` title still `Tauri + React + Typescript`; favicon still `vite.svg`; root `README.md` is still the Tauri template (real one is `SCATTER_README.md`). |
| C3 | **Repo is cluttered with build scratch.** Four `scatter_v013_step*/` full-source duplicates, loose stale `App.tsx`/`App.css`/`lib.rs` at repo root, `Scatter_source_snapshot_*.txt`, `scatter_app.txt` (binary), `files (10).zip`, `ChatGPT_snapshot_*.md` — all committed. Move planning docs to `docs/`, delete the rest. |
| C4 | **No `LICENSE` file** though README says MIT. |
| C5 | **No screenshot** at `docs/scatter-screenshot.png` (referenced by `SCATTER_README.md`). |
| C6 | **No CI, no tests, no linting, no formatting config.** |
| C7 | **`csp: null`.** Even a local app benefits from a restrictive CSP (`default-src 'self'`, plus whatever remote image hosts you decide to allow) — cheap hardening. |
| C8 | **No build has ever been produced** — release readiness is unverified end to end (`npm run tauri build` has not been run in this tree). |

---

## Part 6 — Recommended Next Steps

### Step 0 — Prove it builds (½ day)
Run `npm install` && `npm run tauri build` on Windows. Fix whatever breaks. Produce one
`.msi`/`.exe`. Nothing below matters until this is known-good.

### Step 1 — Repo cleanup + identity (½ day)
- Delete the four `scatter_v013_step*/` folders, loose root `App.tsx/App.css/lib.rs`,
  `scatter_app.txt`, `files (10).zip`, source-snapshot `.txt`.
- Move `ChatGPT_snapshot_*.md`, `SCATTER_*.md` into `docs/`.
- Replace root `README.md` with `SCATTER_README.md`; add `LICENSE` (MIT).
- Fix `index.html` `<title>`, add a real favicon/icon.
- Align all version numbers to `0.13.0`.
- Add a real screenshot.

### Step 2 — Make outbound drag real (backlog #2, "killer feature") (1–2 days)
Add `tauri-plugin-drag` (or implement a native drag command). On `dragstart` of *any*
stored card (files **and** images), start an OS drag whose payload is the real file in
`artifacts/`. This is the highest-value item in the entire plan and it's currently missing.

### Step 3 — Storage hardening (backlog #6) (1–2 days)
- Add a `delete_artifact(id)` Rust command; call it from Empty Trash / Junk delete so disk
  space is reclaimed (finding A2).
- Add **Export board** (write `board.json` + copy `artifacts/` to a chosen folder) and
  **Import board**. This is 80% of the value of the v0.14 "Google Drive backup" item
  without any cloud integration — do this instead of Drive for now.
- Optionally migrate board state from `localStorage` to a `board.json` file on disk via the
  fs plugin, so it's inspectable and backup-able. SQLite is overkill at this scale.

### Step 4 — "Really pinned" window mode (findings A6, A7) (1 day)
- Persist `isPinned` + target monitor; restore on launch.
- In pinned mode: `skipTaskbar(true)`, swallow the minimize event, optionally move the
  window to a specific monitor via `tauri::Monitor` APIs.
- Add `tauri-plugin-global-shortcut` for a true system-wide pin/unpin hotkey (A5).

### Step 5 — Polish the card layer (backlog #4, #5) (1 day)
- `title={fullName}` on clamped file/note titles for a hover tooltip.
- Fix the `.type-link` / `.type-url` class mismatch (A8).
- Per-type cursor (`pointer` on openable cards).
- Remove dead CSS (B3) and the `title`-in-`style` bug (B1).

### Step 6 — Ship v0.13.1 (½ day)
Follow `GITHUB_SHIPPING_GUIDE.md`: tag, GitHub Release with the Windows binary, short
announce post. Get it in front of real users before building v0.15 features.

### Later / only if users ask
- PDF thumbnails + rich link previews (v0.15).
- Multi-board "cognitive-state modes" (backlog #8).
- Multi-monitor layouts (backlog #9 / v1.0).
- Passive intelligence (stale-note fade, cluster hints) — matches the "temporal decay"
  and "ambient intelligence" ideas in the concept doc; genuinely differentiating, but big.

---

## Part 7 — Suggestions (beyond the existing plan)

1. **Do "local backup" before "Google Drive backup."** A folder export/import (Step 3)
   removes the scariest limitation ("clear your cache and lose everything") with zero cloud
   complexity and zero violation of the local-first rule. Drive can come after.
2. **Autosave a rolling snapshot.** On every board change, also write a timestamped
   `board.<date>.json` (keep last ~10). Crash/corruption recovery for near-free.
3. **Right-click context menu on cards.** Open / Reveal in folder / Rename / Duplicate /
   Copy path / Move to Junk / Delete. Lower-friction than dragging to a corner and covers
   the "reveal in folder vs open file" ambiguity in A3.
4. **A "peek" hover on link cards** — show the URL's title/favicon after a short hover,
   fetched lazily. Cheap slice of the v0.15 "rich link preview" idea.
5. **Ambient decay as an opt-in toggle.** Notes not touched in N days lose a little
   saturation / gain a subtle "dusty" texture. Directly from the concept doc's "temporal
   decay" section; very on-brand, low friction, off by default.
6. **Board-as-wallpaper mode.** Instead of (or alongside) fullscreen, render the board
   behind desktop icons / as a semi-transparent always-on-bottom layer — the concept doc's
   "click-through transparency mode." Distinctive, and nobody does it well.
7. **Guardrail the philosophy in the repo.** Put the two-question test ("reduce friction?
   preserve chaos?") in `CONTRIBUTING.md` and a PR template so scope creep is visible.
8. **Add a tiny smoke test.** Even one Vitest that mounts `<App/>` and asserts the welcome
   notes render would catch import/build regressions in CI.
9. **Telemetry-free "it worked" signal.** A single optional line in the README: "email me
   if it helped." Keeps the no-tracking promise while still getting feedback.
10. **Consider renaming the crate** `scatter-react` → `scatter` for cleanliness before the
    first public release (changes the bundle identifier — do it now or never).

---

*Manual generated 2026-08-30 from the `current/` working tree (git HEAD `8d87d72`).*
