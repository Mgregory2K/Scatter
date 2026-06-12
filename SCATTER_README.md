# Scatter — Digital Corkboard for ADHD Brains

A lightweight, friction-free desktop app for organizing ideas the way your brain actually works: scattered, visual, chaotic.

![Scatter](./docs/scatter-screenshot.png)

---

## Why Scatter Exists

Notion. OneNote. Obsidian. They're all built on the assumption that information is **linear and hierarchical**.

But ADHD brains don't work that way.

**"It's under the one thing."**

You remember information spatially. That yellow sticky under the network diagram. The thing half-hidden behind the red one. The list I threw on the left side yesterday.

Scatter mimics your physical corkboard. Everything is visible. Nothing is buried. **It's drop-first, organize-never.**

---

## Features

✅ **Drag anything in**
- Files from desktop/folders
- Screenshots from clipboard (Ctrl+V)
- Links from browser
- Text notes

✅ **Drag anything out**
- Grab files and pull them back to your desktop/folders
- No "export" steps. Just drag.

✅ **Pin it to your monitor**
- Fullscreen + always-on-top
- Works great across multiple monitors
- Keyboard shortcut: Ctrl+Alt+S

✅ **Lock it**
- Prevents accidental moves/edits when pinned
- Keyboard shortcut: Ctrl+Alt+B

✅ **Color your notes**
- Yellow, Pink, Green, Blue, Orange, Purple
- Pick a color, or toggle randomize for chaos
- Color = meaning (to you)

✅ **Junk Drawer**
- Drag cards or files onto the cabinet
- Stash things without deleting them
- Click the cabinet to restore or delete

✅ **Trash**
- Drag to delete
- Recover from trash if you change your mind

✅ **Local only**
- No cloud. No tracking. No "Sync everywhere."
- Everything lives in `AppData/Scatter/` on your machine
- Back it up yourself if you want

---

## Install & Run

### Requirements
- Windows, macOS, or Linux
- Node.js 18+
- Rust (for building Tauri)

### Quick Start

```bash
git clone https://github.com/Mgregory2K/scatter.git
cd scatter
npm install
npm run tauri dev
```

That's it. App opens. Start dragging.

---

## How to Use

### The Basics

1. **Drop files onto the board** — they're imported into Scatter's storage
2. **Double-click a card** — open it with your OS default app
3. **Drag a card** — move it around
4. **Resize cards** — grab the corner handle
5. **Drag to trash** — delete (recoverable)
6. **Drag to junk drawer** — stash without deleting

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl+Alt+S | Toggle pin fullscreen |
| Ctrl+Alt+B | Toggle lock mode |
| Esc | Unpin (if pinned) |
| Ctrl+V | Paste from clipboard |

### Note Colors

- **Yellow**: Default / General
- **Pink**: Important / Action needed
- **Green**: Reference / Read-only
- **Blue**: Task / To-do
- **Orange**: Food / Shopping list
- **Purple**: Idea / Brainstorm

Pick a color when editing a note, or toggle "Random" in the toolbar to randomize new notes.

---

## Workflow Examples

### Example 1: Recipe Collection

1. Drag screenshot of a recipe from browser → lands on board as image
2. Paste the link to the recipe → green link card
3. Drag food list to orange notes
4. Pin the board fullscreen on a secondary monitor while cooking
5. Done.

### Example 2: Project Scatter

1. Drop design mockups, code snippets, reference images all over the board
2. Junk drawer = ideas I'm not using yet
3. Trash = dead ideas
4. Pin on monitor 3 while coding on monitors 1 & 2
5. Everything's visible. Nothing's forgotten.

### Example 3: ADHD Brain Dump

1. Paste random thoughts as they come (Ctrl+V)
2. Random colors help you see them as separate things
3. Rearrange by dragging
4. Pin it. Leave it open.
5. When you need something, you **see** it instead of searching.

---

## Data & Backup

### Where Your Files Live

```
Windows:
  C:\Users\[YOU]\AppData\Local\com.micha.scatter\artifacts\

macOS:
  ~/Library/Application Support/com.micha.scatter/artifacts/

Linux:
  ~/.local/share/com.micha.scatter/artifacts/
```

### Board State

Your board layout is saved to browser localStorage. If you clear your browser cache, you lose it.

**Backup plan:** Google Drive backup/restore coming in v0.14. For now:
- Keep the physical files in `artifacts/` — they're the source of truth
- Export your board state via browser dev tools if needed

---

## Limitations & Known Issues

- **Single-machine only** — no sync across devices (intentional)
- **No cloud** — backup is your responsibility
- **No search** — it's visual, spatial search
- **No tags** — color is your tag system

## Coming Soon

- **v0.14**: Google Drive backup/restore (one-click)
- **v0.15**: PDF thumbnails, richer link previews

---

## Contributing & Feedback

Found a bug? Want a feature?

1. **GitHub Issues** — bug reports, feature requests
2. **Discussions** — general chat, workflows, ideas
3. **Pull Requests** — patches welcome

This is a side project, not a startup. Feedback shapes the direction, but features are driven by **what makes it more frictionless, not fancier**.

---

## Architecture

- **Frontend**: React + TypeScript
- **Desktop**: Tauri (Rust backend, web frontend)
- **Storage**: Local filesystem (`artifacts/`) + browser localStorage (board state)
- **No**: databases, servers, auth, sync

---

## License

MIT

---

## Connect

- **GitHub**: https://github.com/Mgregory2K/scatter
- **Twitter/X**: [@Mgregory2K](https://twitter.com/Mgregory2K)
- **LinkedIn**: [Michael Gregory](https://linkedin.com/in/michael-gregory)

---

## Why I Built This

I have ADHD. I have a physical corkboard above my desk. Sticky notes everywhere. It's my favorite organizational tool because it **doesn't add friction**. I just put things on it. I see them. I move them. I take them down.

Everything else I've tried (Notion, OneNote, Obsidian, Arc Browser) adds a **friction tax**: folders, nesting, hierarchies, search.

Scatter removes that tax. It's local. It's instant. It's visual.

**If you try it and it saves you time, let me know.** If it doesn't, that's okay too — it's probably just my weird ADHD brain and how it works.

Enjoy.

— Michael
