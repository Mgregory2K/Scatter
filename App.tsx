import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { openUrl } from "@tauri-apps/plugin-opener";
import "./App.css";

// ────────────────────────────────────────────────────────────────────────────

type ArtifactInfo = {
  id: string;
  fileName: string;
  storedPath: string;
  extension: string;
  sizeBytes: number;
};

type BoardObject = {
  id: string;
  type: "note" | "file" | "image" | "link";
  x: number;
  y: number;
  z: number;
  w?: number;
  h?: number;
  title: string;
  body?: string;
  color?: string;
  path?: string;
  image?: string;
  url?: string;
  artifact?: ArtifactInfo;
  deletedAt?: number;
};

// ────────────────────────────────────────────────────────────────────────────

const BOARD_KEY = "scatter-board-v13";
const TRASH_KEY = "scatter-trash-v13";
const JUNK_KEY = "scatter-junk-v13";
const SETTINGS_KEY = "scatter-settings-v01";
const appWindow = getCurrentWindow();

// Semantic colors: user picks or randomizes
const NOTE_COLORS = [
  { name: "Yellow", hex: "#fff3a3", label: "Yellow" },
  { name: "Pink", hex: "#ffb3d9", label: "Pink" },
  { name: "Green", hex: "#c7e9c0", label: "Green" },
  { name: "Blue", hex: "#b3d9ff", label: "Blue" },
  { name: "Orange", hex: "#ffe0b3", label: "Orange" },
  { name: "Purple", hex: "#e6d9f5", label: "Purple" },
];

let colorCursor = 0;
const nextColor = () => NOTE_COLORS[colorCursor++ % NOTE_COLORS.length].hex;
const randomColor = () => NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)].hex;

const starterObjects: BoardObject[] = [
  {
    id: "scatter-welcome",
    type: "note",
    x: 80,
    y: 80,
    z: 1,
    title: "Welcome to Scatter",
    body:
      "Drag files, images, or links onto the board.\n" +
      "Paste screenshots with Ctrl+V.\n" +
      "Double-click any card to open or edit.\n" +
      "Drag cards onto trash or junk drawer.\n" +
      "Drag files back out to your desktop.",
    color: "#fff3a3",
    w: 340,
    h: 220,
  },
  {
    id: "scatter-junk-tip",
    type: "note",
    x: 480,
    y: 90,
    z: 2,
    title: "Junk Drawer",
    body:
      "Drag cards or drop files onto the cabinet\n" +
      "to stash them without losing them.\n" +
      "Click the cabinet to open and manage.",
    color: "#ffe0b3",
    w: 280,
    h: 160,
  },
];

const imageExtensions = /\.(png|jpg|jpeg|gif|webp|bmp|svg|jfif|avif|heic|heif)(\?.*)?$/i;
const isImagePath = (v: string) => imageExtensions.test(v);
const isImageFile = (f: File) => f.type.startsWith("image/") || isImagePath(f.name || "");
const looksLikeUrl = (v: string) => v.startsWith("http://") || v.startsWith("https://");
const safeFileName = (name: string) => name.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").slice(0, 180);
const fileExtension = (name: string) => {
  const idx = name.lastIndexOf(".");
  return (idx < 0 || idx === name.length - 1) ? "" : name.slice(idx + 1).toLowerCase();
};
const formatBytes = (bytes?: number) => {
  if (!bytes || bytes < 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let v = bytes, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
};

const fileKindLabel = (item: BoardObject) => {
  const ext = item.artifact?.extension || fileExtension(item.title);
  if (ext === "pdf") return "PDF";
  if (["xlsx", "xls", "csv"].includes(ext)) return "Spreadsheet";
  if (["docx", "doc"].includes(ext)) return "Document";
  if (["pptx", "ppt"].includes(ext)) return "Presentation";
  if (["txt", "md"].includes(ext)) return "Text";
  if (["json", "xml", "yaml", "yml"].includes(ext)) return "Data";
  if (["zip", "7z", "rar"].includes(ext)) return "Archive";
  return ext ? `${ext.toUpperCase()}` : "File";
};

const MIME_TO_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

// ────────────────────────────────────────────────────────────────────────────

function App() {
  const [objects, setObjects] = useState<BoardObject[]>([]);
  const [trash, setTrash] = useState<BoardObject[]>([]);
  const [junk, setJunk] = useState<BoardObject[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [resizeId, setResizeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [activeNote, setActiveNote] = useState<BoardObject | null>(null);
  const [activeImage, setActiveImage] = useState<BoardObject | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const [junkOpen, setJunkOpen] = useState(false);
  const [trashHot, setTrashHot] = useState(false);
  const [junkHot, setJunkHot] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isAlwaysOnTop, setIsAlwaysOnTop] = useState(false);
  const [randomizeColors, setRandomizeColors] = useState(false);
  const [droppingFromCard, setDroppingFromCard] = useState<string | null>(null);

  const trashRef = useRef<HTMLDivElement | null>(null);
  const junkRef = useRef<HTMLDivElement | null>(null);

  // ── Load & persist ────────────────────────────────────────────────────────

  useEffect(() => {
    const saved = localStorage.getItem(BOARD_KEY);
    const savedTrash = localStorage.getItem(TRASH_KEY);
    const savedJunk = localStorage.getItem(JUNK_KEY);
    const savedSettings = localStorage.getItem(SETTINGS_KEY);

    setObjects(saved ? JSON.parse(saved) : starterObjects);
    setTrash(savedTrash ? JSON.parse(savedTrash) : []);
    setJunk(savedJunk ? JSON.parse(savedJunk) : []);

    if (savedSettings) {
      const s = JSON.parse(savedSettings);
      setIsLocked(Boolean(s.isLocked));
      setIsAlwaysOnTop(Boolean(s.isAlwaysOnTop));
      setRandomizeColors(Boolean(s.randomizeColors));
    }
  }, []);

  useEffect(() => { localStorage.setItem(BOARD_KEY, JSON.stringify(objects)); }, [objects]);
  useEffect(() => { localStorage.setItem(TRASH_KEY, JSON.stringify(trash)); }, [trash]);
  useEffect(() => { localStorage.setItem(JUNK_KEY, JSON.stringify(junk)); }, [junk]);
  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ isLocked, isAlwaysOnTop, randomizeColors }));
  }, [isLocked, isAlwaysOnTop, randomizeColors]);

  // ── Utilities ─────────────────────────────────────────────────────────────

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(""), 3500);
  };

  const addObject = (obj: Omit<BoardObject, "id" | "z">) => {
    setObjects(prev => [
      ...prev,
      { ...obj, id: crypto.randomUUID(), z: Math.max(...prev.map(n => n.z), 0) + 1 },
    ]);
  };

  const bringToFront = (id: string) => {
    setObjects(prev => {
      const nz = Math.max(...prev.map(n => n.z), 0) + 1;
      return prev.map(n => n.id === id ? { ...n, z: nz } : n);
    });
  };

  // ── File import ───────────────────────────────────────────────────────────

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result as string);
      r.onerror = () => rej(r.error);
      r.readAsDataURL(file);
    });

  const importFile = async (file: File): Promise<ArtifactInfo> => {
    let name = safeFileName(file.name || "scatter-file");
    if (!fileExtension(name) && file.type) {
      const ext = MIME_TO_EXT[file.type.toLowerCase()];
      if (ext) name += ext;
    }
    const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
    return invoke<ArtifactInfo>("import_artifact", { fileName: name, bytes });
  };

  // ── Card creators ─────────────────────────────────────────────────────────

  const addImageUrl = (url: string, x: number, y: number, title = "Web image") => {
    addObject({ type: "image", x, y, w: 340, title, image: url, url });
  };

  const addDomFile = async (file: File, x: number, y: number, index = 0, forceJunk = false) => {
    const point = forceJunk
      ? { x: Math.max(80, window.innerWidth - 480) + (index % 2 === 0 ? 0 : 22), y: 130 + index * 30 }
      : { x: x + index * 24, y: y + index * 24 };

    try {
      const imageLike = isImageFile(file);
      const preview = imageLike ? await readFileAsDataUrl(file) : undefined;
      const artifact = await importFile(file);

      const newItem: Omit<BoardObject, "id" | "z"> = imageLike
        ? {
            type: "image",
            x: point.x,
            y: point.y,
            w: 340,
            h: 300,
            title: artifact.fileName || file.name || "Image",
            path: artifact.storedPath,
            image: preview,
            artifact,
          }
        : {
            type: "file",
            x: point.x,
            y: point.y,
            w: 360,
            h: 170,
            title: artifact.fileName || file.name || "File",
            path: artifact.storedPath,
            artifact,
            body: "Stored. Double-click to open.",
          };

      if (forceJunk) {
        setJunk(prev => [{ ...newItem, id: crypto.randomUUID(), z: 1, deletedAt: Date.now() }, ...prev]);
        showStatus(`Junk: ${artifact.fileName}`);
      } else {
        addObject(newItem);
        showStatus(`Added: ${artifact.fileName}`);
      }
    } catch (err) {
      console.error(err);
      showStatus("Import failed.");
    }
  };

  const createTextOrLink = (text: string, x: number, y: number, forceJunk = false) => {
    const clean = text.trim();
    if (!clean) return;

    const point = forceJunk
      ? { x: Math.max(80, window.innerWidth - 480), y: 130 }
      : { x, y };

    if (looksLikeUrl(clean)) {
      if (isImagePath(clean)) {
        addImageUrl(clean, point.x, point.y, "Web image");
        return;
      }
      let host = "Link";
      try { host = new URL(clean).hostname; } catch { }
      const item: Omit<BoardObject, "id" | "z"> = {
        type: "link",
        x: point.x,
        y: point.y,
        w: 320,
        h: 140,
        title: host,
        url: clean,
        body: clean,
      };
      if (forceJunk) {
        setJunk(p => [{ ...item, id: crypto.randomUUID(), z: 1, deletedAt: Date.now() }, ...p]);
      } else {
        addObject(item);
      }
      return;
    }

    const color = randomizeColors ? randomColor() : nextColor();
    addObject({
      type: "note",
      x: point.x,
      y: point.y,
      w: 280,
      h: 180,
      title: clean.length > 50 ? `${clean.slice(0, 50)}…` : clean,
      body: clean,
      color,
    });
  };

  // ── Trash & Junk ──────────────────────────────────────────────────────────

  const moveToTrash = (id: string) => {
    const item = objects.find(n => n.id === id);
    if (!item) return;
    setObjects(p => p.filter(n => n.id !== id));
    setTrash(p => [{ ...item, deletedAt: Date.now() }, ...p]);
    setActiveNote(null);
  };

  const moveToJunk = (id: string) => {
    const item = objects.find(n => n.id === id);
    if (!item) return;
    setObjects(p => p.filter(n => n.id !== id));
    setJunk(p => [{ ...item, deletedAt: Date.now() }, ...p]);
    setActiveNote(null);
  };

  const restoreFromTrash = (id: string) => {
    const item = trash.find(n => n.id === id);
    if (!item) return;
    const restored = { ...item };
    delete restored.deletedAt;
    setTrash(p => p.filter(n => n.id !== id));
    setObjects(p => [
      { ...restored, x: Math.min(restored.x, window.innerWidth - 380), y: Math.min(restored.y, window.innerHeight - 280), z: Math.max(...p.map(n => n.z), 0) + 1 },
      ...p,
    ]);
  };

  const restoreFromJunk = (id: string) => {
    const item = junk.find(n => n.id === id);
    if (!item) return;
    const restored = { ...item };
    delete restored.deletedAt;
    setJunk(p => p.filter(n => n.id !== id));
    setObjects(p => [
      { ...restored, x: Math.min(restored.x, window.innerWidth - 380), y: Math.min(restored.y, window.innerHeight - 280), z: Math.max(...p.map(n => n.z), 0) + 1 },
      ...p,
    ]);
  };

  const emptyTrash = () => {
    setTrash([]);
    setTrashOpen(false);
  };

  const emptyJunk = () => {
    setJunk([]);
    setJunkOpen(false);
  };

  const isOverTrash = (x: number, y: number) => {
    const el = trashRef.current;
    if (!el) return false;
    const b = el.getBoundingClientRect();
    return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
  };

  const isOverJunk = (x: number, y: number) => {
    const el = junkRef.current;
    if (!el) return false;
    const b = el.getBoundingClientRect();
    return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
  };

  // ── Open artifacts ────────────────────────────────────────────────────────

  const openArtifact = async (item: BoardObject) => {
    bringToFront(item.id);

    if (item.type === "note") {
      setActiveNote(item);
      return;
    }

    if (isLocked) return;

    try {
      if (item.type === "link" && item.url) {
        await openUrl(item.url);
        return;
      }
      if (item.type === "image" && item.image) {
        setActiveImage(item);
        return;
      }
      if ((item.type === "file" || item.type === "image") && item.path) {
        await invoke("open_artifact_path", { path: item.path });
        return;
      }
      showStatus("Can't open this.");
    } catch (err) {
      console.error(err);
      showStatus("Open failed.");
    }
  };

  // ── Badge & styling ───────────────────────────────────────────────────────

  const artifactBadge = (item: BoardObject) => {
    if (item.type === "note") return "NOTE";
    if (item.type === "link") return "URL";
    if (item.type === "image") return "IMG";
    const ext = item.artifact?.extension || fileExtension(item.title);
    if (ext === "pdf") return "PDF";
    if (["xlsx", "xls", "csv"].includes(ext)) return "XLS";
    if (["docx", "doc"].includes(ext)) return "DOC";
    if (["pptx", "ppt"].includes(ext)) return "PPT";
    return "FILE";
  };

  // ── Paste ─────────────────────────────────────────────────────────────────

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (isLocked) return;
      const x = 180 + Math.random() * 240;
      const y = 120 + Math.random() * 180;
      const items = e.clipboardData?.items;

      if (items) {
        for (const item of items) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) { void addDomFile(file, x, y); return; }
          }
        }
      }

      const html = e.clipboardData?.getData("text/html");
      if (html) {
        const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (m?.[1]) { addImageUrl(m[1], x, y, "Pasted image"); return; }
      }

      const text = e.clipboardData?.getData("text");
      if (text) createTextOrLink(text, x, y);
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [isLocked, randomizeColors]);

  // ── Drag & drop ───────────────────────────────────────────────────────────

  useEffect(() => {
    const handleDrop = async (e: DragEvent) => {
      e.preventDefault();
      setJunkHot(false);
      if (isLocked) return;

      const x = e.clientX, y = e.clientY;
      const onJunk = isOverJunk(x, y);
      const dt = e.dataTransfer;
      if (!dt) return;

      const files = dt.files;
      if (files?.length > 0) {
        for (const [i, f] of Array.from(files).entries()) {
          await addDomFile(f, x, y, i, onJunk);
        }
        return;
      }

      const html = dt.getData("text/html");
      if (html) {
        const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (m?.[1]) { addImageUrl(m[1], x, y, "Dragged image"); return; }
      }

      const uri = dt.getData("text/uri-list");
      if (uri) {
        if (isImagePath(uri)) { addImageUrl(uri, x, y, "Web image"); return; }
        createTextOrLink(uri, x, y, onJunk);
        return;
      }

      const text = dt.getData("text/plain");
      if (text) {
        if (isImagePath(text)) { addImageUrl(text, x, y, "Image"); return; }
        createTextOrLink(text, x, y, onJunk);
      }
    };

    window.addEventListener("drop", handleDrop);
    window.addEventListener("dragover", (e) => {
      e.preventDefault();
      setJunkHot(isOverJunk(e.clientX, e.clientY));
    });
    window.addEventListener("dragleave", () => setJunkHot(false));

    return () => {
      window.removeEventListener("drop", handleDrop);
    };
  }, [isLocked, randomizeColors]);

  // ── Keyboard ──────────────────────────────────────────────────────────────

  useEffect(() => {
    const handler = async (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "s") await togglePin();
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "b") setIsLocked(p => !p);
      if (e.key === "Escape" && isPinned) await unpinBoard();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isPinned]);

  // ── Mouse drag/resize ─────────────────────────────────────────────────────

  const startDrag = (e: React.MouseEvent<HTMLDivElement>, item: BoardObject) => {
    if (isLocked) return;
    e.preventDefault();
    bringToFront(item.id);
    setDragId(item.id);
    setDragOffset({ x: e.clientX - item.x, y: e.clientY - item.y });
  };

  const startResize = (e: React.MouseEvent<HTMLDivElement>, item: BoardObject) => {
    if (isLocked) return;
    e.preventDefault();
    e.stopPropagation();
    bringToFront(item.id);
    setResizeId(item.id);
    setResizeStart({ x: e.clientX, y: e.clientY, w: item.w || 240, h: item.h || 140 });
  };

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragId) {
      setTrashHot(isOverTrash(e.clientX, e.clientY));
      setJunkHot(isOverJunk(e.clientX, e.clientY));
    }

    if (resizeId && !isLocked) {
      const dx = e.clientX - resizeStart.x, dy = e.clientY - resizeStart.y;
      setObjects(p => p.map(n =>
        n.id === resizeId ? { ...n, w: Math.max(160, resizeStart.w + dx), h: Math.max(100, resizeStart.h + dy) } : n
      ));
      return;
    }

    if (!dragId || isLocked) return;
    setObjects(p => p.map(n =>
      n.id === dragId ? { ...n, x: e.clientX - dragOffset.x, y: e.clientY - dragOffset.y } : n
    ));
  };

  const stopMouse = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragId) {
      if (isOverTrash(e.clientX, e.clientY)) moveToTrash(dragId);
      else if (isOverJunk(e.clientX, e.clientY)) moveToJunk(dragId);
    }
    setDragId(null);
    setResizeId(null);
    setTrashHot(false);
    setJunkHot(false);
  };

  // ── Board actions ─────────────────────────────────────────────────────────

  const addNote = () => {
    if (isLocked) return;
    const color = randomizeColors ? randomColor() : nextColor();
    addObject({
      type: "note",
      x: 120 + objects.length * 26,
      y: 120 + objects.length * 26,
      w: 280,
      h: 180,
      title: "New",
      body: "",
      color,
    });
  };

  const updateNote = (updated: BoardObject) => {
    setActiveNote(updated);
    setObjects(p => p.map(n => n.id === updated.id ? updated : n));
  };

  const resetBoard = () => {
    localStorage.removeItem(BOARD_KEY);
    setObjects(starterObjects);
    showStatus("Reset.");
  };

  // ── Window control ────────────────────────────────────────────────────────

  const pinBoard = async () => {
    await appWindow.setFullscreen(true);
    setIsPinned(true);
  };

  const unpinBoard = async () => {
    await appWindow.setFullscreen(false);
    await appWindow.setAlwaysOnTop(false);
    setIsPinned(false);
    setIsAlwaysOnTop(false);
  };

  const togglePin = async () => {
    if (isPinned) await unpinBoard();
    else await pinBoard();
  };

  const toggleAlwaysOnTop = async () => {
    const next = !isAlwaysOnTop;
    await appWindow.setAlwaysOnTop(next);
    setIsAlwaysOnTop(next);
  };

  // ── Color picker ──────────────────────────────────────────────────────────

  const pickColor = (color: string) => {
    if (!activeNote) return;
    updateNote({ ...activeNote, color });
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div
      className={`board ${isLocked ? "locked" : ""}`}
      onMouseMove={onMouseMove}
      onMouseUp={stopMouse}
      onMouseLeave={() => {
        setDragId(null);
        setResizeId(null);
        setTrashHot(false);
        setJunkHot(false);
      }}
      tabIndex={0}
    >
      <div className="toolbar">
        <button onClick={addNote} disabled={isLocked}>+ Note</button>
        <button onClick={() => setIsLocked(p => !p)}>{isLocked ? "🔒 Locked" : "🔓 Unlock"}</button>
        <button onClick={togglePin}>{isPinned ? "📌 Pin" : "📍 Unpin"}</button>
        <button onClick={toggleAlwaysOnTop}>{isAlwaysOnTop ? "⬆ Top" : "⬇ Float"}</button>
        <button onClick={() => setRandomizeColors(p => !p)} title="Randomize new note colors">
          {randomizeColors ? "🎨 Random On" : "🎨 Random Off"}
        </button>
        <button onClick={resetBoard} disabled={isLocked}>↻ Reset</button>
      </div>

      {statusMsg && <div className="statusToast">{statusMsg}</div>}

      {objects.map(item => (
        <div
          key={item.id}
          className={`note liveArtifact artifact-${item.type}`}
          style={{
            left: item.x,
            top: item.y,
            zIndex: item.z,
            width: Math.max(item.type === "file" ? 280 : 180, item.w || 240),
            height: Math.max(item.type === "file" ? 150 : 130, item.h || 160),
            background:
              item.type === "note" ? item.color :
              item.type === "link" ? "#d8ffd8" :
              item.type === "image" ? "#ffffff" : "#d6ecff",
          }}
          onMouseDown={e => startDrag(e, item)}
          onDoubleClick={() => openArtifact(item)}
          draggable={!isLocked && item.type === "file"}
          onDragStart={(e) => {
            if (!item.artifact?.id) return;
            setDroppingFromCard(item.id);
            e.dataTransfer.effectAllowed = "copy";
          }}
        >
          <div className="pin" />
          <div className={`typeBadge type-${artifactBadge(item).toLowerCase()}`}>
            {artifactBadge(item)}
          </div>
          <strong>{item.title}</strong>

          {item.type === "image" && item.image ? (
            <img src={item.image} className="boardImage" alt={item.title} />
          ) : item.type === "file" ? (
            <div className="fileBody">
              <div className="fileIcon">{artifactBadge(item)}</div>
              <div className="fileMeta">
                <div>{fileKindLabel(item)}</div>
                <div>{formatBytes(item.artifact?.sizeBytes)}</div>
                <div>Drag out or double-click</div>
              </div>
            </div>
          ) : item.type === "link" ? (
            <div className="linkBody">
              <div className="linkUrl">{item.url}</div>
              <div className="linkHint">Double-click to open</div>
            </div>
          ) : (
            <p>{item.body}</p>
          )}

          {!isLocked && <div className="resizeHandle" onMouseDown={e => startResize(e, item)} />}
        </div>
      ))}

      {/* Junk Drawer Cabinet */}
      <div
        ref={junkRef}
        className={`junkCabinet ${junkHot ? "junkCabinetHot" : ""}`}
        onClick={() => setJunkOpen(true)}
        title="Click to open junk drawer. Drag cards here."
      >
        <div className="cabinetLabel">🗄️</div>
        <div className="cabinetBox">
          <div className="drawer" />
          <div className="drawer" />
          <div className="drawer" />
        </div>
        <div className="cabinetCount">{junk.length > 0 ? `${junk.length}` : "·"}</div>
      </div>

      {/* Trash */}
      <div
        ref={trashRef}
        className={`globalTrash ${trashHot ? "trashHot" : ""}`}
        onClick={() => setTrashOpen(true)}
        title="Drag cards here to delete"
      >
        <div className="trashLid" />
        <div className="trashCan">
          <div className="trashLine" /><div className="trashLine" /><div className="trashLine" />
        </div>
        <div className="trashLabel">{trash.length}</div>
      </div>

      {/* Modals */}
      {trashOpen && (
        <div className="modalOverlay" onMouseDown={() => setTrashOpen(false)}>
          <div className="modal" onMouseDown={e => e.stopPropagation()}>
            <h2>Trash</h2>
            <div className="list">
              {trash.length === 0 ? (
                <div className="empty">Empty.</div>
              ) : trash.map(item => (
                <div key={item.id} className="item">
                  <div><strong>{item.title}</strong> <span>{item.type}</span></div>
                  <button onClick={() => { restoreFromTrash(item.id); setTrashOpen(false); }}>Restore</button>
                </div>
              ))}
            </div>
            <div className="modalActions">
              <button onClick={emptyTrash} disabled={trash.length === 0}>Empty</button>
              <button onClick={() => setTrashOpen(false)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {junkOpen && (
        <div className="modalOverlay" onMouseDown={() => setJunkOpen(false)}>
          <div className="modal" onMouseDown={e => e.stopPropagation()}>
            <h2>Junk Drawer</h2>
            <div className="list">
              {junk.length === 0 ? (
                <div className="empty">Empty.</div>
              ) : junk.map(item => (
                <div key={item.id} className="item">
                  <div><strong>{item.title}</strong> <span>{item.type}</span></div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => { restoreFromJunk(item.id); setJunkOpen(false); }}>Restore</button>
                    <button onClick={() => setJunk(p => p.filter(n => n.id !== item.id))}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="modalActions">
              <button onClick={emptyJunk} disabled={junk.length === 0}>Empty</button>
              <button onClick={() => setJunkOpen(false)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {activeNote && activeNote.type === "note" && (
        <div className="modalOverlay" onMouseDown={() => setActiveNote(null)}>
          <div className="modal" onMouseDown={e => e.stopPropagation()}>
            <input
              value={activeNote.title}
              readOnly={isLocked}
              onChange={e => !isLocked && updateNote({ ...activeNote, title: e.target.value })}
              style={isLocked ? { opacity: 0.6 } : undefined}
            />
            <textarea
              value={activeNote.body ?? ""}
              readOnly={isLocked}
              onChange={e => !isLocked && updateNote({ ...activeNote, body: e.target.value })}
              style={isLocked ? { opacity: 0.6 } : undefined}
              placeholder="..."
            />
            {!isLocked && (
              <div className="colorPicker">
                {NOTE_COLORS.map(c => (
                  <button
                    key={c.hex}
                    className={`colorBtn ${activeNote.color === c.hex ? "active" : ""}`}
                    style={{ backgroundColor: c.hex }}
                    onClick={() => pickColor(c.hex)}
                    title={c.label}
                  />
                ))}
              </div>
            )}
            <div className="modalActions">
              {!isLocked && (
                <>
                  <button onClick={() => moveToTrash(activeNote.id)}>Trash</button>
                  <button onClick={() => moveToJunk(activeNote.id)}>Junk</button>
                </>
              )}
              <button onClick={() => setActiveNote(null)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {activeImage?.image && (
        <div className="modalOverlay" onMouseDown={() => setActiveImage(null)}>
          <div className="imageModal" onMouseDown={e => e.stopPropagation()}>
            <div className="imageHeader">
              <strong>{activeImage.title}</strong>
              <button onClick={() => setActiveImage(null)}>✕</button>
            </div>
            <img src={activeImage.image} alt={activeImage.title} />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
