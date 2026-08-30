# Scatter — Complete Manual

**Version:** 0.13 (package/config still tagged `0.1.0`)
**Platform:** Windows / macOS / Linux desktop (Tauri 2 + React 19)
**Repo:** https://github.com/Mgregory2K/Scatter
**Status:** Working prototype used as a spatial reference board. Compiles (frontend + Rust); no installer produced yet.
**Audience:** end users, and developers maintaining or extending the app.

> **New to this project? Read [`WHERE WE ARE TODAY — 2026-08-30`](#where-we-are-today--2026-08-30) first.**
> It is the authoritative, evidence-tagged snapshot of what Scatter actually does right now.
> Where Parts 1–7 below, or the README files, disagree with it, that section wins.

---

# WHERE WE ARE TODAY — 2026-08-30

> **This section is the authoritative snapshot of what Scatter is on 2026-08-30.** Where it
> conflicts with Parts 1–7 of this manual, or with `README.md` / `SCATTER_README.md` /
> `ChatGPT_snapshot_20260508_1509.md`, **this section wins.**
>
> **Evidence tags used below:**
> - **`VERIFIED CURRENT`** — confirmed this session by running tooling or inspecting the live machine (git, npm/tsc/cargo output, on-disk data).
> - **`SOURCE-CONFIRMED`** — unambiguously determined by reading the code at commit `7de18af`.
> - **`USER-VERIFIED`** — asserted by the project owner from hands-on use of the running app (2026-08-30).
> - **`NOT TESTED`** — not provable either way without the interactive GUI test matrix; code may imply a behavior but it is unconfirmed.
> - **`FUTURE / ROADMAP`** — appears in planning docs or the original vision; not built.

---

### 2026-08-30 (later) — drag-out + taskbar + corkboard implementation pass

A one-pass implementation followed the baseline. **New commit(s) on `main` after
`75edf08`.** Summary (details fold into the numbered sections below):

| Change | State | Evidence |
|---|---|---|
| **Real drag-OUT of files** via `tauri-plugin-drag` 2.1.1 — a "⇱ drag out" grip appears on file/image cards (on hover); dragging it starts a native OS file drag (`mode: copy`) carrying the real `artifacts\` file. | Implemented, compiles, wired (the `drag_preview_icon` IPC round-trips and writes `drag-preview.png` to app data). **The actual mouse-drag deposit into Explorer/Desktop was not verified by the audit** (no GUI automation available) — needs a hands-on check. | `VERIFIED CURRENT` (build/boot/IPC) · `NOT TESTED` (drop deposit) |
| Old fake drag-out (`setData("text/plain", path)`) removed. | Done | `SOURCE-CONFIRMED` |
| `reveal_artifact_path` Rust command (reveal a file in Explorer, selected). | Added, compiles; not yet surfaced in the UI. | `SOURCE-CONFIRMED` |
| **Windows system tray** icon + right-click menu: "Show Scatter", live "On the Board" list (≤10 current cards), "Quit Scatter". Left-click surfaces the window. Clicking a board item surfaces Scatter and opens that item with normal board logic. Frontend pushes the item list via `update_tray` whenever the card set changes. | Implemented; compiles; app boots with the tray setup running (no panic). **Tray visuals / clicks not GUI-verified.** This is the sanctioned fallback for the "taskbar right-click board contents" goal — a true Windows **Jump List** was **not** attempted (COM `ICustomDestinationList` rabbit hole, explicitly out of scope per the mission). | `VERIFIED CURRENT` (build/boot) · `NOT TESTED` (interaction) |
| **Taskbar hover-to-surface**: relies on native Windows behavior (Scatter has normal taskbar presence, no `skipTaskbar`); added a `dragenter → setFocus()` nudge so a drop after taskbar-hover lands cleanly. | Implemented. Native behavior not GUI-verified. | `SOURCE-CONFIRMED` · `NOT TESTED` |
| **Corkboard visual pass** (CSS only): procedural layered-gradient cork texture + soft vignette that `cover`s any window size/aspect (no fixed image — the referenced image file was not present on disk), inset wooden frame, deeper card shadows, 3-colour pushpins, hover-reveal drag grip. | Implemented; builds. Appearance not screenshot-verified. | `VERIFIED CURRENT` (build) · `NOT TESTED` (look) |
| **Always-on-top now re-applied on launch** (was P2-c). | Fixed. | `SOURCE-CONFIRMED` |
| **`.type-link` CSS class added** so link badges are coloured (was a P3 nit). | Fixed. | `SOURCE-CONFIRMED` |

New deps: `tauri-plugin-drag` 2.1.1 (Rust), `@crabnebula/tauri-plugin-drag` 2.1.0 (JS),
`tauri` `tray-icon` feature. Builds verified: `npm run build` ✅, `cargo build` ✅,
`npm run tauri dev` boots to a stable "Scatter" window with no errors/panics.
`npm run tauri build` (installer) still not run.

Sections 7, 10, 13 below are updated for this pass; sections 1–6, 8, 9, 11 are unchanged
from the baseline audit. (The next addendum updates §7, §8 and §9 further.)

---

### 2026-08-30 (later still) — UX fix pass: natural drag-out + pointer-driven trash

Follows the two verified human test findings ("drag-out only works from the grip";
"large cards can't be trashed — they hit the board edge before the cursor reaches the
can"). **New commit on `main` after the implementation pass.**

| Change | State | Evidence |
|---|---|---|
| **Trash / Junk are now pointer-only with a forgiving invisible zone.** `isOverTrash` / `isOverJunk` test the cursor against the visible target's rect inflated by **85 px** (trash) / **55 px** (junk), which also reaches past the screen corner. Card bounds, drag origin, and card size are never consulted. The visible can/cabinet are unchanged. | Implemented, builds. | `SOURCE-CONFIRMED` · `NOT TESTED` (mouse) |
| **`onMouseLeave`-cancels-the-drag removed.** That handler used to null the drag the instant the pointer grazed the window edge, stranding the card. Board drag now uses **pointer events**; leaving the window is handled deliberately (below). | Implemented. | `SOURCE-CONFIRMED` |
| **Anti-strand clamp.** Any drag that ends without hitting Trash/Junk is clamped so ≥60 px of the card stays on screen. A card can no longer be lost off-board. | Implemented. | `SOURCE-CONFIRMED` |
| **Natural drag-out.** Grab a **file / imported-image** card normally and drag it; if the pointer **leaves the Scatter window** (and it moved >20 px, and it's not over the Trash/Junk zone) the gesture hands off to the native OS file drag (`startFileDragOut`, `mode: copy`). Inside the window = rearrange; past the window edge = take the file with you. | Implemented, builds, boots clean. **The native drop deposit into Explorer/Desktop is still not GUI-verified here.** | `VERIFIED CURRENT` (build/boot) · `NOT TESTED` (deposit) |
| **Grip kept as fallback, de-emphasised.** The card-corner grip still works (relabelled "⇱ off the board", smaller, quieter — 55% hover opacity). It remains the known-good path until natural drag-out is confirmed by hand. | Implemented. | `SOURCE-CONFIRMED` |
| Board card drag converted `onMouseDown/Move/Up/Leave` → `onPointerDown/Move/Up/Cancel/Leave`. No pointer capture (so dblclick-to-open is unaffected). `<img>` in image cards set `draggable={false}` so it can't start a native image drag instead of a reposition. Trash highlight is brighter (scale 1.28 + red glow). | Implemented, builds. | `SOURCE-CONFIRMED` |

No new dependencies. `npm run build` ✅, `cargo build` ✅ (no Rust change), `npm run tauri dev`
boots to a stable "Scatter" window, no errors. Interactive mouse behaviour (trash, natural
drag-out, deposit) needs Michael's 4-test check — see end of this section.

---

## 1. Canonical commit & repo state — `VERIFIED CURRENT`

- Authoritative working copy: `C:\Projects\Scatter\current\`
- GitHub: `Mgregory2K/Scatter`, branch `main`
- Commit at audit start: `7de18af` — "Clean repo to canonical state (2026-08-30)"; tag `v0.13`
- `git status` clean; local `HEAD` == `origin/main`; ahead/behind `0/0`
- This audit adds exactly one commit — `Establish verified Scatter baseline (2026-08-30)` —
  containing the one-line frontend build fix plus this manual's corrections. No other code change.
- `C:\Projects\Scatter\Archive\` holds prior scratch, duplicates, and the pre-git copy. **Not authoritative for anything.**

## 2. Build & run result — `VERIFIED CURRENT`

Environment: Windows 11, Node 24.13.0, npm 11.6.2, Rust 1.95.0, WebView2 runtime 151.

| Step | Result |
|---|---|
| `npm install` | ✅ 74 packages, exit 0. `npm audit`: 5 vulnerabilities (2 low, 3 high) in the dev-toolchain dependency tree — not yet reviewed. |
| `npm run build` (`tsc && vite build`) **at `7de18af`** | ❌ **FAILS** — `src/App.tsx(1078,21): error TS2353` — a `title:` property inside a `style={{}}` object literal (`tsc` is strict). |
| Same, **after removing that one dead line** | ✅ `tsc` clean, `vite build` clean, `dist/` produced (index 0.49 kB, css 10.24 kB, js 225 kB). This is the fix in this commit. |
| `cargo build` (`src-tauri`) | ✅ clean, exit 0, 4m46s. Tauri 2.11.1, `tauri-plugin-opener` 2.5.4, `tauri-plugin-fs` 2.5.1. |
| `npm run tauri dev` | Not launched by the audit. `USER-VERIFIED` the app runs and "basically works as a spatial reference board". Dev mode runs Vite only (no `tsc`), so the TS error never blocked `dev`. |
| `npm run tauri build` (full installer bundle) | `NOT TESTED` — both halves compile; MSI/NSIS packaging is unverified. No binary exists yet. |

**Bottom line:** both halves compile. The production frontend build was broken at `7de18af` by one dead
line; this commit fixes it. No installer/binary has been produced.

## 3. Verified current functionality

| Area | Behavior | Evidence |
|---|---|---|
| Overall | Runs as a **spatial reference board**: drop things, see them, move them, open them in place, send them to Junk/Trash, remove them. | `USER-VERIFIED` |
| Board render | Corkboard surface; top-left toolbar (`+ Note`, lock, pin, always-on-top, colour-mode, Reset); Junk cabinet upper-right; trash can bottom-right; 2 starter notes on first run. | `SOURCE-CONFIRMED` |
| Notes | `+ Note` and pasting text create note cards; double-click opens a title/body/6-colour editor; edits write through immediately (no save button). | `SOURCE-CONFIRMED` |
| Move / stack | Cards drag to reposition; clicking or dragging raises z-order. | `SOURCE-CONFIRMED`; `USER-VERIFIED` (a primary interaction) |
| Resize | Bottom-right handle; per-type minimum sizes. | `SOURCE-CONFIRMED` |
| Colours | 6 note colours; toolbar toggles sequential vs random for new notes; persisted. | `SOURCE-CONFIRMED` |
| Type identity | Non-note cards tinted by type + text badge (`NOTE/LINK/IMG/PDF/DOC/XLS/PPT/TXT/DATA/FILE`); file cards show an icon, "file kind", "✓ Stored in Scatter", size, and a "Drag out or double-click to open" hint. | `SOURCE-CONFIRMED` |
| Preview | Image cards render an `<img>` (stored image = embedded data URL; web image = remote URL). Non-image files show an icon only — no PDF/office preview. Overall "little to no meaningful in-board preview experience". | `SOURCE-CONFIRMED` (img element) + `USER-VERIFIED` (preview is thin) |
| Open in place | Note → editor. Link → default browser. Stored image → in-app preview overlay. File → `open_artifact_path` shells `explorer.exe <path>` (Win). | `SOURCE-CONFIRMED` mechanism; per-type result for pdf/docx/xlsx `NOT TESTED`; `USER-VERIFIED` "open/use the referenced item where supported" |
| Toasts | Transient status messages, auto-clear ~3.2 s. | `SOURCE-CONFIRMED` |

## 4. Persistence behavior

- Board objects, Trash list, Junk list, and settings are each mirrored to `localStorage` on
  every change and reloaded on startup. `SOURCE-CONFIRMED`
- All four keys are present on disk **right now**, across multiple compacted leveldb files
  (i.e. written over many sessions): `scatter-board-v13-artifact-import`,
  `scatter-trash-v13-artifact-import`, `scatter-junk-v13`, `scatter-settings-v01`. `VERIFIED CURRENT`
- `scatter-settings-v01` on disk = `{"isLocked":false,"isAlwaysOnTop":…,"randomizeColors":…}` —
  matches source. `isPinned` is **not** stored. `VERIFIED CURRENT` / `SOURCE-CONFIRMED`
- Persists across restart: board cards (position / size / colour / body), Trash, Junk,
  `isLocked`, the `isAlwaysOnTop` flag, `randomizeColors`. `SOURCE-CONFIRMED` + on-disk evidence
- Does **not** persist / re-apply:
  - Pinned/fullscreen state — never saved.
  - **`isAlwaysOnTop` is restored into React state but never re-applied to the OS window on
    launch** (the mount effect calls `setIsAlwaysOnTop(...)` but not `appWindow.setAlwaysOnTop(...)`).
    After a restart the toolbar shows "on" while the window is not actually on top until toggled. `SOURCE-CONFIRMED`
- End-to-end cross-restart fidelity of every field: `NOT TESTED` (not walked through
  interactively) — but the storage mechanism and the on-disk data are confirmed.
- **No export, no backup, no snapshot, no recovery.** Board state lives only in the WebView2
  profile (see §5). `SOURCE-CONFIRMED`

## 5. Filesystem / artifact behavior — `VERIFIED CURRENT`

Two separate on-disk locations (this matters for any backup):

| What | Where (Windows) | Confirmed on this machine |
|---|---|---|
| Imported files | `%APPDATA%\com.micha.scatter\artifacts\<nanosecond-id>\<original-filename>` | **36 folders, 3.9 MB** (e.g. `Michael Gregory Resume.docx`, `Articles of Organization.pdf`, `Organize-Downloads.ps1`) |
| Board / trash / junk / settings | `%LOCALAPPDATA%\com.micha.scatter\EBWebView\Default\Local Storage\leveldb\` | leveldb (~2.5 MB) containing all four `scatter-*` keys |

- Every dropped or pasted **file / screenshot** is byte-copied into its own `artifacts\<id>\`
  folder by the `import_artifact` Rust command; the original filename is kept (sanitised, ≤180 chars).
  `SOURCE-CONFIRMED` + `VERIFIED CURRENT`
- **Nothing ever deletes from `artifacts\`.** There is no `delete_artifact` command. Move-to-Trash,
  Move-to-Junk, "Empty Trash", "Empty Junk Drawer", "Delete", and "Reset" all operate purely on
  the in-memory / localStorage card lists. Files accumulate permanently — the 36 folders on disk
  are direct evidence. `SOURCE-CONFIRMED` + `VERIFIED CURRENT`
- Practical consequence, per the owner: a dropped file or web resource behaves as a
  **reference / pointer** you can reposition and open — **not** something you rename, re-file,
  extract, or manage. **Scatter is not a file manager.** `USER-VERIFIED`

## 6. Drag-IN behavior

| Input | Result | Evidence |
|---|---|---|
| File(s) from Explorer onto the board | Copied into `artifacts\`; file card (or image card w/ thumbnail for images). Multiple files fan out diagonally. | `SOURCE-CONFIRMED` + `VERIFIED CURRENT` |
| File dropped onto the Junk cabinet | Imported straight into Junk, not the board. | `SOURCE-CONFIRMED` |
| Screenshot / image via Ctrl+V | Copied into `artifacts\`; image card with embedded preview. | `SOURCE-CONFIRMED` |
| Plain text via Ctrl+V or drop | Note card (title = first 50 chars). | `SOURCE-CONFIRMED` |
| URL via Ctrl+V or drop | Link card (hostname title) — or image card if the URL ends in an image extension. | `SOURCE-CONFIRMED` |
| `<img>` dragged from a web page / "copy image" | Image card referencing the **remote URL** (not downloaded). | `SOURCE-CONFIRMED` |
| Overall character | Works, but "does NOT function as a rich file-management workflow"; treat every result as a reference to the underlying source. | `USER-VERIFIED` |

## 7. Drag-OUT behavior — natural gesture (2026-08-30 UX pass); deposit not yet GUI-verified

- **Baseline (`75edf08`):** did not work — only a `text/plain` path string. `USER-VERIFIED`
- **First pass:** worked only via a dedicated card-corner grip. `USER-VERIFIED`
- **Now (natural gesture):** grab a **file** or **imported-image** card anywhere and drag it.
  While the pointer is **inside** the Scatter window it just repositions the card. If the
  pointer **leaves the window** — and the drag moved >20 px and the exit point is not over the
  Trash/Junk zone — the gesture hands off to `startFileDragOut(item)` →
  `tauri-plugin-drag`'s `startDrag({ item:[<real artifacts\ path>], icon, mode:"copy" })`,
  a **native OS drag** carrying the actual file. The card stays on the board (copy semantics).
  Note/link cards never do this. `SOURCE-CONFIRMED`
- The **grip** ("⇱ off the board", bottom-left, quiet) is **kept as a fallback** and still
  works via HTML5 `dragstart`. `SOURCE-CONFIRMED`
- **Verified:** frontend + Rust compile; app boots clean; `drag_preview_icon` IPC round-trips
  (writes `drag-preview.png`). `VERIFIED CURRENT`
- **Not verified:** that Explorer / Desktop / mail / upload fields actually receive the file
  on drop, and that the edge-handoff fires reliably in practice. Needs a hands-on mouse test
  (no GUI automation here). `tauri-plugin-drag` is the standard mechanism, used per its docs.
  `NOT TESTED`

## 8. Trash behavior — `SOURCE-CONFIRMED`

- **Hit-testing is pure cursor-vs-zone (2026-08-30 UX pass).** While dragging, the decision is
  `pointer ∈ (trash-can rect inflated by 85 px, which also reaches the screen corner)`. Card
  size, which corner you grabbed, and whether the card overlaps the can are **irrelevant** — a
  huge file card grabbed by its top-left trashes exactly as easily as a tiny note. The visible
  can is unchanged; the can + `.trashHot` highlight brighten (scale + red glow) when the
  cursor is in the zone.
- Release with the cursor in the zone → card → Trash list (prepended, `deletedAt` stamp).
  Move the cursor out before releasing → cancel (card clamped back on-board, never stranded).
- Click the can → modal: **Restore** per item, **Empty Trash**, **Done**.
- "Empty Trash" clears the list. **The underlying file in `artifacts\` is not touched** — orphaned permanently (§5).
- No "permanently delete this one item", no confirmation on Empty Trash.
- Same enlarged-zone logic now applies to the **Junk cabinet** (55 px inflate).
- Not GUI-verified this session, but the logic is now cursor-only. `NOT TESTED` (mouse)

## 9. Junk Drawer behavior — `SOURCE-CONFIRMED`

- Drag a board card onto the cabinet, **or** drop a file directly onto it → item goes to the Junk list (not the board).
- Click the cabinet → modal: per item **Put on Board** and **Delete**; plus **Empty Junk Drawer** and **Done**. The note editor also has a **Move to Junk** button.
- Cabinet shows a live count ("N stashed" / "Drop here").
- "Delete" / "Empty Junk Drawer" remove only the card record — **the file stays in `artifacts\`** (§5).
- Junk vs Trash is intentional: Trash = "might undo"; Junk = "keep, out of sight".

## 10. Pin / Lock / keyboard behavior

| Feature | Behavior | Evidence |
|---|---|---|
| Pin (📍 toolbar, or Ctrl+Alt+S) | Toggles **borderless fullscreen** via `appWindow.setFullscreen()`. | `SOURCE-CONFIRMED` |
| Esc while pinned | Exits fullscreen **and** force-clears always-on-top. | `SOURCE-CONFIRMED` |
| Pin persistence | None — not saved, never restored on launch. | `SOURCE-CONFIRMED` |
| "Can't accidentally minimize / lose it" | **Not implemented.** No `skipTaskbar`, no minimize suppression, no monitor targeting. Win+D / taskbar behaviour `NOT TESTED`, but nothing in code prevents it. | `SOURCE-CONFIRMED` (absence) |
| Multi-monitor | No monitor selection or placement memory. | `SOURCE-CONFIRMED` |
| Always-on-top (⬇️/⬆️ toggle) | `appWindow.setAlwaysOnTop()`. Flag persists **and is now re-applied to the window on launch** (fixed 2026-08-30). | `SOURCE-CONFIRMED` |
| System tray (added 2026-08-30) | Tray icon: left-click surfaces the window; right-click menu = "Show Scatter" / live "On the Board" list (≤10 cards) / "Quit Scatter". Board-item click surfaces Scatter + opens the item. Closing the window still exits the app (tray is an extra surface, not a hide target). | `SOURCE-CONFIRMED` build/boot; interaction `NOT TESTED` |
| Taskbar hover-to-surface | Native Windows behaviour (normal taskbar presence, no `skipTaskbar`); a `dragenter → setFocus()` nudge was added so a post-hover drop lands cleanly. | `SOURCE-CONFIRMED`; native behaviour `NOT TESTED` |
| Lock (🔓/🔒, Ctrl+Alt+B) | Gates card drag, resize, note-editor open, opening files/links/images, paste-import, drop-import; disables every toolbar button except the lock toggle; shows a "LOCKED" watermark. Persists and is honoured on reload. | `SOURCE-CONFIRMED` |
| Keyboard shortcuts | `Ctrl+Alt+S` (pin), `Ctrl+Alt+B` (lock), `Esc` (unpin). Registered as DOM `keydown` listeners on `window`. | `SOURCE-CONFIRMED` |
| Global shortcuts | **None.** No `tauri-plugin-global-shortcut` (absent from `Cargo.toml`). Shortcuts fire only when the Scatter window has focus. **Do not call them "global".** | `SOURCE-CONFIRMED` |

## 11. Current architecture summary

- **Shell:** Tauri 2.11.1 (Rust core + Windows WebView2), `tray-icon` feature. Single window,
  1200×800, `dragDropEnabled: false` (deliberate — lets the HTML layer handle drops),
  `csp: null`, identifier `com.micha.scatter`, `version 0.1.0`. A system tray icon is
  registered at startup.
- **Frontend:** React 19 + TypeScript 5.8, built by Vite 7. **All application logic is in
  `src/App.tsx` (~1,230 lines); all styling in `src/App.css` (~800 lines).**
- **Rust backend:** `src-tauri/src/lib.rs` — commands: `import_artifact`, `open_artifact_path`,
  `reveal_artifact_path` (Explorer "/select"), `drag_preview_icon` (writes/returns a small
  PNG for the drag cursor), `update_tray` (rebuild the tray "On the Board" menu). Plugins
  initialised: `opener`, `fs` (unused from JS), **`drag`** (`tauri-plugin-drag` — native
  drag-out). Tray menu events + left-click handled in the `setup` closure; board-item clicks
  emit `tray-open-item` to the frontend.
- **State / persistence:** three React arrays (`objects`, `trash`, `junk`) + a settings object,
  mirrored to WebView2 `localStorage`. Files on disk under Roaming `%APPDATA%`; board state under
  `%LOCALAPPDATA%\…\EBWebView`. No database. No network calls originate from Scatter itself
  (remote image/link cards are fetched by the webview from their URLs).
- **No** tests, CI, linter, or formatter config. **No** produced binary.

## 12. Documentation-vs-reality matrix

Reviewed: `README.md`, `SCATTER_README.md`, this manual's Parts 2–7, `ChatGPT_snapshot_20260508_1509.md`.

| Source | Claim | Reality | Verdict |
|---|---|---|---|
| `README.md` (root) | "Tauri + React + Typescript … This template should help get you started" | Untouched Vite/Tauri template readme, not a Scatter doc. | **STALE / NOT A PROJECT DOC** |
| `SCATTER_README.md` | "Drag anything in — files, screenshots, links, text" | Works, as references; not file-management. | **PARTIALLY TRUE** (`USER-VERIFIED`) |
| `SCATTER_README.md` | "Drag anything out — grab files and pull them back … No export steps. Just drag." | Non-functional. | **FALSE** (`USER-VERIFIED`) |
| `SCATTER_README.md` | "Pin it — Fullscreen + always-on-top … Ctrl+Alt+S" | Fullscreen: yes. Always-on-top: separate manual toggle, not part of pin, not re-applied after restart. Shortcut: window-focus only. | **PARTIALLY TRUE** |
| `SCATTER_README.md` | "Lock it — prevents accidental moves/edits — Ctrl+Alt+B" | Accurate. | **TRUE** (`SOURCE-CONFIRMED`) |
| `SCATTER_README.md` | "Color your notes — 6 colors + randomize" | Accurate. | **TRUE** |
| `SCATTER_README.md` | "Junk Drawer — stash without deleting; restore/delete" | Accurate. | **TRUE** |
| `SCATTER_README.md` | "Trash — drag to delete; recover from trash" | Accurate for the card; the underlying file is never deleted. | **TRUE (with caveat)** |
| `SCATTER_README.md` | "Double-click a card — open it with your OS default app" | Notes/links/images handled in-app or via browser; files via `explorer.exe <path>`. Per-type default-app result unconfirmed. | **PARTIALLY TRUE / NOT TESTED** |
| `SCATTER_README.md` | "Local only … Everything lives in `AppData/Scatter/`" | Local: yes. Paths are `com.micha.scatter/artifacts/` (Roaming) **and** `…/EBWebView` (Local) — not `AppData/Scatter/`. | **PARTIALLY TRUE (path wrong)** |
| `SCATTER_README.md` | "Board layout saved to browser localStorage. Clear your browser cache and you lose it." | It's the WebView2 profile, not a browser; no "browser cache" to clear, but clearing the app's web data / `EBWebView` folder destroys the board. No export exists. | **PARTIALLY TRUE / MISLEADING** |
| `SCATTER_README.md` | "No search / No tags / Single-machine / No cloud" | Accurate. | **TRUE** |
| `SCATTER_README.md` | "Coming Soon — v0.14 Google Drive backup; v0.15 PDF thumbnails, richer link previews" | Not started. | **ASPIRATIONAL / ROADMAP** |
| `SCATTER_README.md` | Install: `npm install && npm run tauri dev` | Works. (Production `npm run tauri build` needs the one-line fix in this commit.) | **TRUE** (`VERIFIED CURRENT`) |
| this manual, Part 2.1 | "Drag a file … copies the file into Scatter's own storage" | Correct — verified on disk (36 files). | **TRUE** (`VERIFIED CURRENT`) |
| this manual, Part 2.2 | "File → opens with your OS default app" | Mechanism is `explorer.exe <path>`; per-type result `NOT TESTED`. | **PARTIALLY TRUE / NOT TESTED** |
| this manual, Part 2.7 | "Lock and Always-on-top persist between sessions" | Both persist as flags; **always-on-top is not re-applied to the window on launch**. Lock is honoured. | **PARTIALLY TRUE** — corrected in this revision |
| this manual, Part 2.9 | localStorage "kept in the app's own data folder" | More precisely: the WebView2 profile under `%LOCALAPPDATA%`, separate from `artifacts\` under Roaming `%APPDATA%`. | corrected in this revision |
| this manual, Part 3.2 | repo layout (pre-cleanup) | Listed removed scratch files. | **STALE** — rewritten in this revision |
| this manual, Part 3.8 | "no node_modules/dist/target … app has not been compiled" | `npm install` + both compiles now done; `artifacts\` shows real prior use. | **STALE** — corrected in this revision |
| this manual, Part 5 B1 | `title:` in `style` object bug | Real; **fixed in this commit.** | resolved |
| `ChatGPT_snapshot_…md` | "Next Phase" 9-item backlog; "killer feature" outbound drag; SQLite; multi-board; multi-monitor; ambient intelligence; temporal decay | Concept / roadmap material. Junk Drawer (#7) and visual identity (#3) done; double-click (#1) partial; the rest not built. | **ROADMAP / HISTORICAL** |

## 13. Genuine defect / gap list

Categories: **P0** core loop broken · **P1** data / artifact-loss risk · **P2** major friction ·
**P3** polish / hygiene · **FUTURE IDEA** (capability, not a defect).

**P0 — core loop broken:** *none.* The board's real loop — drop → see → move → open-in-place →
Junk/Trash → remove — functions (`USER-VERIFIED` "basically works").

**P1 — data / artifact-loss risk**
- **P1-a — Board state has one fragile home and no backup.** Everything except the raw files
  lives only in the WebView2 leveldb (`%LOCALAPPDATA%\…\EBWebView`). Clearing the app's web
  data, a profile corruption, or a change to the app identifier destroys every card, position,
  note body, link, and the Trash/Junk lists — no export, no recovery. `SOURCE-CONFIRMED`
- **P1-b — "Delete" never deletes the file; orphans accumulate silently.** Trash/Junk/Empty/Reset
  only drop card records. `artifacts\` already holds 36 files / 3.9 MB with no UI to see or
  reclaim them, and once the card record is gone the file is unreferenced forever.
  `SOURCE-CONFIRMED` + `VERIFIED CURRENT`

**P2 — major friction**
- **P2-a — Production build was broken by one dead line** (`title:` in a `style` object,
  `src/App.tsx:1078`); `npm run tauri build` could not succeed at `7de18af`. **FIXED** in `75edf08`. `VERIFIED CURRENT`
- **P2-b — Nothing comes back out.** ~~No outbound drag, no "reveal in folder", no export.~~
  **Addressed 2026-08-30:** native drag-out via a "⇱ drag out" grip on file/image cards
  (`tauri-plugin-drag`), plus a `reveal_artifact_path` command. Drag-out is implemented and
  compiles but the **drop deposit into Explorer/Desktop is not yet GUI-verified** — see §7.
- **P2-c — ~~Always-on-top lies after a restart.~~** **FIXED 2026-08-30** — re-applied on launch. `SOURCE-CONFIRMED`
- **P2-d — "Pinned" is just fullscreen.** Does not prevent minimize / taskbar / monitor loss, which was a core promise of the concept. `SOURCE-CONFIRMED` (absence); taskbar interaction `NOT TESTED`
- **P2-e — Shortcuts require window focus.** Not global; you must click Scatter first. `SOURCE-CONFIRMED`
- **P2-f — Thin preview.** Non-image artifacts are an icon only; no PDF / office / first-page preview. `USER-VERIFIED` + `SOURCE-CONFIRMED`
- **P2-g — Web images / links are bare references.** Not cached; blank or dead offline or when the source moves. `SOURCE-CONFIRMED`

**P3 — polish / hygiene**
- `index.html` `<title>` = "Tauri + React + Typescript"; favicon = `vite.svg`.
- Version drift: `0.1.0` in `package.json` / `Cargo.toml` / `tauri.conf.json` vs. "v0.13" everywhere else.
- Package/crate name `scatter-react`.
- Root `README.md` is the Tauri template, not a Scatter readme; no `LICENSE` file despite "MIT".
- ~~`.type-link` vs `.type-url` CSS class mismatch~~ — **FIXED 2026-08-30** (`.type-link` added).
- Dead CSS: `.junkDrawerWindow` / `.junkDropMessage` / `.junkStatus` (separate-window Junk UI, unused). Unused `src/styles.css` and `src/assets/*.svg`.
- `dragleave` on `window` + `onMouseLeave` on `.board` can flicker the cabinet highlight and can drop a card "mid-air" if the cursor leaves the window during a fast drag. `SOURCE-CONFIRMED`; user impact `NOT TESTED`
- `npm audit`: 2 low / 3 high (dev-dependency chain).
- No CI, tests, lint, or formatting config.
- `colorCursor` is a module global; sequential colour order resets on reload.

**FUTURE IDEA — capabilities, explicitly NOT defects and NOT scheduled here**
- ~~Real outbound drag for files and images~~ — **done 2026-08-30** (verify the drop deposit).
- Wire `reveal_artifact_path` into the UI (context menu / file-card action).
- Local board **export / import** (`board.json` + a copy of `artifacts\`) — the no-cloud answer to backup.
- Rolling autosave snapshots of board state.
- `delete_artifact` command wired to Empty Trash / Junk delete, plus a storage-usage view.
- "Really pinned" mode: `skipTaskbar`, suppress minimize, target/remember a monitor; optional true global shortcut.
- PDF first-page thumbnails; rich link previews (title / favicon / OG image).
- Multiple boards / "cognitive-state modes".
- Fuller right-click context menu on cards (Copy path / Duplicate / Move to Junk / Delete) — tray "On the Board" list covers part of this now.
- Ambient decay (stale notes fade); board-as-wallpaper / click-through layer.
- True Windows **Jump List** (vs. the current tray menu) — only if it stops being a COM rabbit hole.

## 14. Recommended next release — **v0.13.1, "verified baseline hardening"**

**Not v0.14.** In the roadmap v0.14 means Google Drive backup, which is premature and
off-philosophy right now. The smallest release that materially moves Scatter forward is a
**hardening-only** point release — *no new capability*:

1. **The one-line build fix** (this commit) — `npm run tauri build` can succeed.
2. **Version alignment** → `0.13.1` in `package.json`, `Cargo.toml`, `tauri.conf.json`.
3. **Fix "always-on-top lies after restart"** (P2-c) — call `appWindow.setAlwaysOnTop(saved)` in the startup effect (~2 lines).
4. **`index.html` `<title>` → "Scatter"** + a real favicon (P3) — cosmetic, trivial.
5. **`.type-link` → `.type-url`** (or add the class) so link badges are coloured (P3) — one line.
6. **Produce the first real `npm run tauri build` artifact** and confirm the installer runs.

That is the whole release: removes the build blocker, stops one lie, ships the first
distributable binary — without touching architecture or adding features.

**Then (separate — the real v0.14 candidate; the roadmap headline should change):**
- **Board export / import** (addresses P1-a) and **`delete_artifact` + Empty-Trash/Junk wiring**
  (addresses P1-b). These are the only P1 risks and both are on-philosophy (protect the chaos,
  don't complicate it). Recommend this **replaces "Google Drive backup" as the v0.14 goal.**

## 15. Future ideas vs. current defects — the boundary

Everything in **§13 P0–P3** is something wrong with what Scatter claims or tries to do **today**.
Everything in **§13 FUTURE IDEA** and **§14's "Then"** is **new capability** — worth doing, but
not a bug and not required for the current reference-board product to be honest and stable.

- Do **not** log roadmap ambition (outbound drag, SQLite, multi-board, AI / ambient features) as defects.
- Do **not** schedule any of it into the v0.13.1 hardening release.
- Philosophy gate for anything above: *does it reduce friction in drop → see → move → open →
  stash, or merely add capability?* Export/import and `delete_artifact` pass (they protect the
  core loop). Drive sync, multi-board, previews, and ambient intelligence are capability — real, but later.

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
- **Take a file off the board** — grab a file or imported-image card and drag it **off the
  Scatter window** onto your Desktop or into a folder. Inside Scatter you just move the card;
  the moment the pointer leaves the window it becomes a real OS file drag. Windows receives
  the actual file (a copy — Scatter keeps its own). A small **"⇱ off the board"** grip
  (bottom-left, on hover) does the same thing and is the fallback if the edge gesture misses.
  *(2026-08-30 — see WHERE WE ARE TODAY §7 for verification status.)*
- **Delete** — drag the card so the **pointer** enters the trash can's zone (bottom-right —
  it highlights) and release. Card size / where you grabbed it don't matter. Recoverable.
- **Stash** — same gesture onto the **Junk Drawer** cabinet (upper-right). Not deleted,
  just out of sight.
- **System tray** — right-click Scatter's tray icon for "Show Scatter", a short list of
  what's currently **On the Board** (click an item to jump to it), and "Quit Scatter".
  Left-click the tray icon to surface the window.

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

Lock persists between sessions and is re-applied on launch. The Always-on-top **flag**
persists too, but is **not re-applied to the window on launch** (known bug, see
[WHERE WE ARE TODAY §4](#4-persistence-behavior) / §13 P2-c) — after a restart the toolbar
shows it "on" while the window is not actually on top until you toggle it. Pin state does
**not** persist at all.

### 2.8 Reset

The **Reset** button clears the current board layout only. You must type
`RESET SCATTER` to confirm. Reset does **not** empty Trash or the Junk Drawer, and does
**not** delete any imported files from disk.

### 2.9 Where your data lives

Scatter keeps data in **two separate places** (confirmed on-disk, 2026-08-30):

**1. Imported files** — every dropped/pasted file is byte-copied here, original name kept:

```
Windows:  %APPDATA%\com.micha.scatter\artifacts\<nanosecond-id>\<filename>
          (= C:\Users\<you>\AppData\Roaming\com.micha.scatter\artifacts\...)
macOS:    ~/Library/Application Support/com.micha.scatter/artifacts/<id>/<filename>
Linux:    ~/.local/share/com.micha.scatter/artifacts/<id>/<filename>
```

**2. Board layout, trash, junk, and settings** — in the WebView2 profile's `localStorage`
(a leveldb), **not** the same folder as the files:

```
Windows:  %LOCALAPPDATA%\com.micha.scatter\EBWebView\Default\Local Storage\leveldb\
```

| Key | Contents |
|---|---|
| `scatter-board-v13-artifact-import` | all cards on the board |
| `scatter-trash-v13-artifact-import` | trashed cards |
| `scatter-junk-v13` | stashed cards |
| `scatter-settings-v01` | `{ isLocked, isAlwaysOnTop, randomizeColors }` |

This survives restarts and app updates. It is **not** synced and there is currently **no
built-in export/backup** (see WHERE WE ARE TODAY §13 P1-a). To back up today you must copy
**both** locations — the `artifacts\` folder *and* the `EBWebView` folder. Copying only
`artifacts\` preserves the files but loses every card position, note body, link, and the
Trash/Junk lists.

### 2.10 Known limitations (as of v0.13)

- **Drag-OUT** is implemented (2026-08-30, via the "⇱ drag out" grip) but the drop into
  Explorer/Desktop has not been GUI-verified yet — see WHERE WE ARE TODAY §7.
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
| Rust plugins | `tauri-plugin-opener`, `tauri-plugin-fs`, `tauri-plugin-drag` (+ `tauri` `tray-icon` feature) |
| JS packages | `@tauri-apps/api`, `@tauri-apps/plugin-opener`, `@tauri-apps/plugin-fs`, `@crabnebula/tauri-plugin-drag` |
| Persistence | OS filesystem (imported files) + webview `localStorage` (board state) |
| Database | none |
| Network | none |

### 3.2 Repository layout — accurate as of the 2026-08-30 baseline + implementation-pass commits

Every tracked file in `C:\Projects\Scatter\current\` (the only authoritative working copy):

```
current/
├── src/
│   ├── App.tsx              ← ENTIRE frontend: state, logic, UI (~1,230 lines)
│   ├── App.css              ← ENTIRE stylesheet (~800 lines)
│   ├── main.tsx             ← React root (StrictMode → <App/>)
│   ├── styles.css           ← leftover Vite-template CSS, not imported anywhere (dead)
│   ├── vite-env.d.ts        ← Vite type reference
│   └── assets/              ← react.svg, tauri.svg, typescript.svg, vite.svg — leftover, unused
├── src-tauri/
│   ├── src/lib.rs           ← Rust: import/open/reveal artifact, drag_preview_icon, update_tray, tray setup
│   ├── src/main.rs          ← entry point → scatter_react_lib::run()
│   ├── Cargo.toml           ← package "scatter-react" 0.1.0; lib name scatter_react_lib
│   ├── Cargo.lock
│   ├── build.rs             ← tauri_build::build()
│   ├── tauri.conf.json      ← window + bundle config (productName "Scatter", id com.micha.scatter)
│   ├── capabilities/default.json  ← permission allowlist
│   ├── icons/              ← app icons (png/ico/icns + Windows Store logos)
│   └── .gitignore          ← ignores /target, /gen/schemas
├── public/                 ← tauri.svg, vite.svg (served static)
├── index.html              ← ⚠ still titled "Tauri + React + Typescript", favicon vite.svg
├── package.json            ← name "scatter-react", version 0.1.0
├── package-lock.json
├── tsconfig.json           ← strict; noUnusedLocals / noUnusedParameters
├── tsconfig.node.json
├── vite.config.ts          ← React plugin; dev server fixed to port 1420
├── .gitignore              ← node_modules, dist, target all ignored
├── .vscode/extensions.json ← recommends tauri + rust-analyzer
├── README.md               ← ⚠ still the stock Tauri template readme (not a Scatter doc)
├── SCATTER_README.md       ← the real user-facing README (some claims stale — see §12)
├── SCATTER_MANUAL.md       ← this file
└── ChatGPT_snapshot_20260508_1509.md  ← original concept brief + "Next Phase" backlog (roadmap/historical)
```

Build outputs (`node_modules/`, `dist/`, `src-tauri/target/`) are git-ignored and exist
locally after `npm install` + a build; they are not tracked.

**Removed from the repo on 2026-08-30** (commit `7de18af`; physical copies kept in
`C:\Projects\Scatter\Archive\`): stale loose `App.tsx` / `App.css` / `lib.rs`; the four
`scatter_v013_step*/` incremental snapshots; `Scatter_source_snapshot_*.txt`; `scatter_app.txt`;
`files (10).zip`. Also archived (were never in the repo): `previous/`, `local-docs/`, and the
June-2026 `SCATTER_BUILD_COMPLETE.md` / `SCATTER_COLOR_GUIDE.md` / `SCATTER_SHIPPING_CHECKLIST.md` /
`GITHUB_SHIPPING_GUIDE.md`. **Nothing in `Archive\` is authoritative.**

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
file writes go through `import_artifact`. An earlier build-notes doc (now in `Archive/`)
mentions a third command `validate_artifact_exists()`; it was never implemented.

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

Requirements: Node 18+ (verified with Node 24), Rust toolchain (verified 1.95), and the
platform's Tauri prerequisites (WebView2 on Windows — preinstalled on Win11; `webkit2gtk` on Linux).

**Build status, verified 2026-08-30** (see WHERE WE ARE TODAY §2 for detail):

- `npm install` ✅ · `cargo build` ✅ · `npm run build` ✅ *only after* the one-line fix in
  the baseline commit (`7de18af` failed with `TS2353` at `src/App.tsx:1078`).
- `npm run tauri dev` — `USER-VERIFIED` runs.
- `npm run tauri build` (full installer) — not yet run; **no distributable binary exists**.
- No CI, no test suite, no linter/formatter config.

---

## Part 4 — Where the Plan Lives, and Current Status

### 4.1 The plan documents

> Parts 4–7 predate the 2026-08-30 audit. They are kept for the roadmap reasoning, but
> **WHERE WE ARE TODAY (top of this file) is authoritative** wherever they disagree —
> especially on backlog item #1 (double-click) and #2 (outbound drag).

| Document | Location | What's in it |
|---|---|---|
| `ChatGPT_snapshot_20260508_1509.md` | **in repo** | **The primary plan.** (a) original concept brief + competitive analysis, (b) "Scatter — Next Phase" with a 9-item prioritized backlog. |
| `SCATTER_BUILD_COMPLETE.md` | `Archive/` | v0.13 completion notes + version roadmap (v0.14 Drive backup, v0.15 PDF thumbnails / link previews, v1.0 multi-monitor). |
| `SCATTER_SHIPPING_CHECKLIST.md` / `GITHUB_SHIPPING_GUIDE.md` | `Archive/` | Step-by-step release process (GitHub repo, build, tag, release, announce). |
| `SCATTER_COLOR_GUIDE.md` | `Archive/` | The color-system rationale + examples. |
| `SCATTER_README.md` | **in repo** | User-facing README (roadmap: v0.14 Drive backup, v0.15 PDF thumbnails) — several feature claims are stale; see WHERE WE ARE TODAY §12. |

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
| B1 | ~~In the note-editor color picker, the swatch `<button>` has `title: c.label` **inside the `style` object** (`src/App.tsx:1078`).~~ **FIXED in the 2026-08-30 baseline commit** — the line was removed (a real `title={c.label}` prop already existed). It was also a hard `tsc` error (`TS2353`) that broke `npm run build`. |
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
| C8 | **No distributable build has been produced.** Frontend + Rust both compile (verified 2026-08-30); `npm run tauri build` (installer bundling) has not been run, so end-to-end release readiness is still unverified. |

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

*Parts 1–7 first drafted 2026-08-30 from the `current/` working tree.*
*`WHERE WE ARE TODAY — 2026-08-30` and the Part 2.7 / 2.9 / 3.2 / 3.4 / 3.8 / 5-B1 / 5-C8 / 4.1
corrections added in commit `Establish verified Scatter baseline (2026-08-30)`, based on:
git state, `npm install` + `tsc`/`vite`/`cargo` build output, on-disk inspection of
`%APPDATA%\com.micha.scatter\artifacts\` and the WebView2 leveldb, full read of
`src/App.tsx` + `src/App.css` + `src-tauri/**` at commit `7de18af`, and the project owner's
verified statement of current runtime behavior. The interactive A–N GUI test matrix was
deliberately not required; items that need it are tagged `NOT TESTED`.*
