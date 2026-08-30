import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import { startDrag } from "@crabnebula/tauri-plugin-drag";
import "./App.css";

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

const BOARD_KEY    = "scatter-board-v13-artifact-import";
const TRASH_KEY    = "scatter-trash-v13-artifact-import";
const JUNK_KEY     = "scatter-junk-v13";
const SETTINGS_KEY = "scatter-settings-v01";

const appWindow = getCurrentWindow();

// Color system (NEW)
const NOTE_COLORS = [
  { hex: "#fff3a3", label: "Yellow" },
  { hex: "#ffb3d9", label: "Pink" },
  { hex: "#c7e9c0", label: "Green" },
  { hex: "#b3d9ff", label: "Blue" },
  { hex: "#ffe0b3", label: "Orange" },
  { hex: "#e6d9f5", label: "Purple" },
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
      "Paste screenshots or text with Ctrl+V.\n" +
      "Double-click any card to open it.\n" +
      "Drag a card onto the trash to remove it.",
    color: "#fff3a3",
    w: 320,
    h: 200,
  },
  {
    id: "scatter-junk-tip",
    type: "note",
    x: 440,
    y: 110,
    z: 2,
    title: "Junk Drawer",
    body:
      "Drag cards or drop files onto the cabinet (top-right)\n" +
      "to stash them without deleting.\n" +
      "Click the cabinet to open and restore items.",
    color: "#ffd6a3",
    w: 260,
    h: 165,
  },
];

const imageExtensions =
  /\.(png|jpg|jpeg|gif|webp|bmp|svg|jfif|avif|heic|heif)(\?.*)?$/i;

const isImagePath = (value: string) => imageExtensions.test(value);

const isImageFile = (file: File) =>
  file.type.startsWith("image/") || isImagePath(file.name || "");

const safeFileName = (name: string) =>
  name.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").slice(0, 180);

const looksLikeUrl = (value: string) =>
  value.startsWith("http://") || value.startsWith("https://");

const formatBytes = (bytes?: number) => {
  if (!bytes || bytes < 0) return "";

  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value = value / 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
};

const fileExtension = (name: string) => {
  const index = name.lastIndexOf(".");
  if (index < 0 || index === name.length - 1) return "";
  return name.slice(index + 1).toLowerCase();
};

const fileKindLabel = (item: BoardObject) => {
  const extension = item.artifact?.extension || fileExtension(item.title);

  if (extension === "pdf") return "PDF document";
  if (["xlsx", "xls", "csv"].includes(extension)) return "Spreadsheet";
  if (["docx", "doc"].includes(extension)) return "Word document";
  if (["pptx", "ppt"].includes(extension)) return "Presentation";
  if (["txt", "md"].includes(extension)) return "Text note/file";
  if (["json", "xml", "yaml", "yml"].includes(extension)) return "Data/config file";
  if (["zip", "7z", "rar"].includes(extension)) return "Archive";

  return extension ? `${extension.toUpperCase()} file` : "Stored file";
};

const storedStatus = (item: BoardObject) =>
  item.artifact?.storedPath || item.path ? "Stored in Scatter" : "External source";

// Native drag-out: hand the real file to Windows (Desktop / Explorer / mail / upload
// fields) via tauri-plugin-drag, not a path string. Requires a real image path for the
// drag cursor preview; drag_preview_icon writes a tiny bundled PNG to app data once.
let cachedDragIcon = "";

const canDragOut = (item: BoardObject) =>
  Boolean((item.type === "file" || item.type === "image") && (item.artifact?.storedPath || item.path));

async function startFileDragOut(item: BoardObject) {
  const path = item.artifact?.storedPath || item.path;
  if (!path) return;

  try {
    let icon = path;
    if (item.type !== "image") {
      if (!cachedDragIcon) cachedDragIcon = await invoke<string>("drag_preview_icon");
      icon = cachedDragIcon;
    }
    await startDrag({ item: [path], icon, mode: "copy" });
  } catch (err) {
    console.error("Scatter drag-out failed:", err);
  }
}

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
  const [statusMessage, setStatusMessage] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isAlwaysOnTop, setIsAlwaysOnTop] = useState(false);
  const [junkHot, setJunkHot] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetPhrase, setResetPhrase] = useState("");
  const [randomizeColors, setRandomizeColors] = useState(false); // NEW

  const trashRef = useRef<HTMLDivElement | null>(null);
  const junkRef = useRef<HTMLDivElement | null>(null);
  const objectsRef = useRef<BoardObject[]>([]);
  const openArtifactRef = useRef<(item: BoardObject) => void>(() => {});
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragEndedRef = useRef(false);

  useEffect(() => {
    objectsRef.current = objects;
  }, [objects]);

  useEffect(() => {
    const savedBoard = localStorage.getItem(BOARD_KEY);
    const savedTrash = localStorage.getItem(TRASH_KEY);
    const savedSettings = localStorage.getItem(SETTINGS_KEY);

    setObjects(savedBoard ? JSON.parse(savedBoard) : starterObjects);
    setTrash(savedTrash ? JSON.parse(savedTrash) : []);

    const savedJunk = localStorage.getItem(JUNK_KEY);
    setJunk(savedJunk ? JSON.parse(savedJunk) : []);

    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      setIsLocked(Boolean(settings.isLocked));
      setIsAlwaysOnTop(Boolean(settings.isAlwaysOnTop));
      setRandomizeColors(Boolean(settings.randomizeColors)); // NEW

      // Re-apply always-on-top to the actual window on launch (state alone didn't).
      if (settings.isAlwaysOnTop) {
        void appWindow.setAlwaysOnTop(true);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(BOARD_KEY, JSON.stringify(objects));
  }, [objects]);

  useEffect(() => {
    localStorage.setItem(TRASH_KEY, JSON.stringify(trash));
  }, [trash]);

  useEffect(() => {
    localStorage.setItem(JUNK_KEY, JSON.stringify(junk));
  }, [junk]);

  useEffect(() => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ isLocked, isAlwaysOnTop, randomizeColors }) // NEW
    );
  }, [isLocked, isAlwaysOnTop, randomizeColors]); // NEW

  // Keep the Windows tray menu ("On the Board" list) in sync with the board.
  // Signature = ids + titles only, so dragging a card around doesn't rebuild it.
  const traySignature = objects.map((n) => `${n.id}:${n.title}`).join("|");
  useEffect(() => {
    const items = objectsRef.current
      .slice(0, 10)
      .map((n) => ({ id: n.id, title: n.title || n.type }));
    void invoke("update_tray", { items }).catch(() => {});
  }, [traySignature]);

  // Tray "On the Board" item click -> open that artifact with normal board logic.
  useEffect(() => {
    const unlisten = listen<string>("tray-open-item", (event) => {
      const item = objectsRef.current.find((n) => n.id === event.payload);
      if (item) openArtifactRef.current(item);
    });

    // Warm the drag-out preview icon so the first drag has no lag.
    invoke<string>("drag_preview_icon")
      .then((p) => {
        cachedDragIcon = p;
      })
      .catch(() => {});

    return () => {
      void unlisten.then((off) => off());
    };
  }, []);

  const showStatus = (message: string) => {
    setStatusMessage(message);
    window.setTimeout(() => setStatusMessage(""), 3200);
  };

  const boardDropPoint = (x: number, y: number, index = 0, forceJunk = false) => {
    if (forceJunk) {
      return {
        x: Math.max(80, window.innerWidth - 460),
        y: 125 + index * 34,
      };
    }

    return { x: x + index * 24, y: y + index * 24 };
  };

  const addObject = (obj: Omit<BoardObject, "id" | "z">) => {
    setObjects((prev) => [
      ...prev,
      {
        ...obj,
        id: crypto.randomUUID(),
        z: Math.max(...prev.map((n) => n.z), 0) + 1,
      },
    ]);
  };

  const readFileAsDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);

      reader.readAsDataURL(file);
    });
  };

  const importFileToScatterStorage = async (file: File) => {
    const cleanName = safeFileName(file.name || "scatter-file");
    const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));

    return await invoke<ArtifactInfo>("import_artifact", {
      fileName: cleanName,
      bytes,
    });
  };

  const addImageUrl = (url: string, x: number, y: number, title = "Web image") => {
    addObject({
      type: "image",
      x,
      y,
      w: 340,
      title,
      image: url,
      url,
    });
  };

  const addDomFile = async (file: File, x: number, y: number, index = 0, forceJunk = false) => {
    const dropPoint = boardDropPoint(x, y, index, forceJunk);

    try {
      const isImg = isImageFile(file);
      const preview = isImg ? await readFileAsDataUrl(file) : undefined;
      const artifact = await importFileToScatterStorage(file);

      const newItem: Omit<BoardObject, "id" | "z"> = isImg
        ? {
            type: "image",
            x: dropPoint.x,
            y: dropPoint.y,
            w: 340,
            h: 240,
            title: artifact.fileName || file.name || "Image",
            path: artifact.storedPath,
            image: preview,
            artifact,
          }
        : {
            type: "file",
            x: dropPoint.x,
            y: dropPoint.y,
            w: 360,
            h: 140,
            title: artifact.fileName || file.name || "File",
            path: artifact.storedPath,
            artifact,
          };

      if (forceJunk) {
        setJunk((prev) => [
          { ...newItem, id: crypto.randomUUID(), z: 1, deletedAt: Date.now() },
          ...prev,
        ]);
        showStatus(`Junk: ${artifact.fileName}`);
      } else {
        addObject(newItem);
        showStatus(`Added: ${artifact.fileName}`);
      }
    } catch (error) {
      console.error(error);
      showStatus("Import failed.");
    }
  };

  const createTextOrLink = (text: string, x: number, y: number, forceJunk = false) => {
    const clean = text.trim();
    if (!clean) return;

    const dropPoint = boardDropPoint(x, y, 0, forceJunk);

    if (looksLikeUrl(clean)) {
      if (isImagePath(clean)) {
        addImageUrl(clean, dropPoint.x, dropPoint.y, "Web image");
        return;
      }

      let host = "Link";
      try {
        host = new URL(clean).hostname;
      } catch {}

      const linkItem: Omit<BoardObject, "id" | "z"> = {
        type: "link",
        x: dropPoint.x,
        y: dropPoint.y,
        w: 320,
        h: 140,
        title: host,
        url: clean,
        body: clean,
      };

      if (forceJunk) {
        setJunk((prev) => [
          { ...linkItem, id: crypto.randomUUID(), z: 1, deletedAt: Date.now() },
          ...prev,
        ]);
      } else {
        addObject(linkItem);
      }

      return;
    }

    // NEW: Use randomColor or nextColor based on toggle
    const color = randomizeColors ? randomColor() : nextColor();

    addObject({
      type: "note",
      x: dropPoint.x,
      y: dropPoint.y,
      w: 240,
      h: 160,
      title: clean.length > 50 ? `${clean.slice(0, 50)}…` : clean,
      body: clean,
      color, // NEW
    });
  };

  const bringToFront = (id: string) => {
    setObjects((prev) => {
      const newZ = Math.max(...prev.map((n) => n.z), 0) + 1;
      return prev.map((n) => (n.id === id ? { ...n, z: newZ } : n));
    });
  };

  const updateActiveNote = (updated: BoardObject) => {
    setActiveNote(updated);
    setObjects((prev) =>
      prev.map((n) => (n.id === updated.id ? updated : n))
    );
  };

  const moveToTrash = (id: string) => {
    const item = objects.find((n) => n.id === id);
    if (!item) return;

    setObjects((prev) => prev.filter((n) => n.id !== id));
    setTrash((prev) => [{ ...item, deletedAt: Date.now() }, ...prev]);
    setActiveNote(null);
  };

  const moveToJunk = (id: string) => {
    const item = objects.find((n) => n.id === id);
    if (!item) return;

    setObjects((prev) => prev.filter((n) => n.id !== id));
    setJunk((prev) => [{ ...item, deletedAt: Date.now() }, ...prev]);
    setActiveNote(null);
  };

  const restoreFromTrash = (id: string) => {
    const item = trash.find((n) => n.id === id);
    if (!item) return;

    const restored = { ...item };
    delete restored.deletedAt;

    setTrash((prev) => prev.filter((n) => n.id !== id));
    setObjects((prev) => [
      {
        ...restored,
        x: Math.min(restored.x, window.innerWidth - 380),
        y: Math.min(restored.y, window.innerHeight - 280),
        z: Math.max(...prev.map((n) => n.z), 0) + 1,
      },
      ...prev,
    ]);
  };

  const restoreFromJunk = (id: string) => {
    const item = junk.find((n) => n.id === id);
    if (!item) return;

    const restored = { ...item };
    delete restored.deletedAt;

    setJunk((prev) => prev.filter((n) => n.id !== id));
    setObjects((prev) => [
      {
        ...restored,
        x: Math.min(restored.x, window.innerWidth - 380),
        y: Math.min(restored.y, window.innerHeight - 280),
        z: Math.max(...prev.map((n) => n.z), 0) + 1,
      },
      ...prev,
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

  const openJunkDrawer = () => {
    setJunkOpen(true);
  };

  // Trash / Junk hit-testing is purely POINTER-driven and uses a forgiving invisible
  // zone that is larger than the visible target and reaches past the screen corner,
  // so overshooting the drag still lands. Card geometry / drag origin never matter.
  const overPaddedRect = (
    ref: React.RefObject<HTMLDivElement | null>,
    x: number,
    y: number,
    pad: number
  ) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return false;
    return (
      x >= r.left - pad &&
      x <= r.right + pad &&
      y >= r.top - pad &&
      y <= r.bottom + pad
    );
  };

  const isOverTrash = (x: number, y: number) => overPaddedRect(trashRef, x, y, 85);
  const isOverJunk = (x: number, y: number) => overPaddedRect(junkRef, x, y, 55);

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
    } catch (error) {
      console.error(error);
      showStatus("Open failed.");
    }
  };

  openArtifactRef.current = (item: BoardObject) => {
    void openArtifact(item);
  };

  const artifactBadge = (item: BoardObject) => {
    if (item.type === "note") return "NOTE";
    if (item.type === "link") return "LINK";
    if (item.type === "image") return "IMG";

    const ext = item.artifact?.extension || fileExtension(item.title);
    if (ext === "pdf") return "PDF";
    if (["xlsx", "xls", "csv"].includes(ext)) return "XLS";
    if (["docx", "doc"].includes(ext)) return "DOC";
    if (["pptx", "ppt"].includes(ext)) return "PPT";
    if (ext === "txt") return "TXT";
    if (["json", "xml", "yaml", "yml"].includes(ext)) return "DATA";

    return "FILE";
  };

  const resetBoard = () => {
    if (resetPhrase === "RESET SCATTER") {
      localStorage.removeItem(BOARD_KEY);
      setObjects(starterObjects);
      setResetPhrase("");
      setResetOpen(false);
      showStatus("Board reset. Trash and Junk Drawer were not cleared.");
    }
  };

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
    if (isPinned) {
      await unpinBoard();
    } else {
      await pinBoard();
    }
  };

  const toggleAlwaysOnTop = async () => {
    const next = !isAlwaysOnTop;
    await appWindow.setAlwaysOnTop(next);
    setIsAlwaysOnTop(next);
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (isLocked) return;

      const x = 180 + Math.random() * 300;
      const y = 120 + Math.random() * 200;
      const items = e.clipboardData?.items;

      if (items) {
        for (const item of items) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
              void addDomFile(file, x, y);
              return;
            }
          }
        }
      }

      const html = e.clipboardData?.getData("text/html");
      if (html) {
        const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (match?.[1]) {
          addImageUrl(match[1], x, y, "Pasted image");
          return;
        }
      }

      const text = e.clipboardData?.getData("text");
      if (text) {
        createTextOrLink(text, x, y);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [isLocked, randomizeColors]); // NEW: add randomizeColors

  useEffect(() => {
    const handleDrop = async (e: DragEvent) => {
      e.preventDefault();
      setJunkHot(false);

      if (isLocked) return;

      const x = e.clientX;
      const y = e.clientY;
      const onJunk = isOverJunk(x, y);
      const dt = e.dataTransfer;

      if (!dt) return;

      const files = dt.files;
      if (files && files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          await addDomFile(files[i], x, y, i, onJunk);
        }
        return;
      }

      const html = dt.getData("text/html");
      if (html) {
        const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (match?.[1]) {
          addImageUrl(match[1], x, y, "Dragged image");
          return;
        }
      }

      const uri = dt.getData("text/uri-list");
      if (uri) {
        if (isImagePath(uri)) {
          addImageUrl(uri, x, y, "Web image");
          return;
        }
        createTextOrLink(uri, x, y, onJunk);
        return;
      }

      const text = dt.getData("text/plain");
      if (text) {
        if (isImagePath(text)) {
          addImageUrl(text, x, y, "Image");
          return;
        }
        createTextOrLink(text, x, y, onJunk);
      }
    };

    // Taskbar-drop workflow: when a drag from Explorer enters the window (e.g. after
    // Windows raised us on taskbar hover), pull the window fully to the front so the
    // drop lands cleanly. Runs at most once per drag.
    let focusedForDrag = false;
    const handleDragEnter = () => {
      if (!focusedForDrag) {
        focusedForDrag = true;
        void appWindow.setFocus();
      }
    };
    const resetDragFocus = () => {
      focusedForDrag = false;
    };

    window.addEventListener("drop", handleDrop);
    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("drop", resetDragFocus);
    window.addEventListener("dragover", (e) => {
      e.preventDefault();
      setJunkHot(isOverJunk(e.clientX, e.clientY));
    });
    window.addEventListener("dragleave", () => setJunkHot(false));

    return () => {
      window.removeEventListener("drop", handleDrop);
      window.removeEventListener("dragenter", handleDragEnter);
      window.removeEventListener("drop", resetDragFocus);
    };
  }, [isLocked, randomizeColors]); // NEW: add randomizeColors

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey) {
        if (e.key.toLowerCase() === "s") {
          await togglePin();
        } else if (e.key.toLowerCase() === "b") {
          setIsLocked((p) => !p);
        }
      } else if (e.key === "Escape" && isPinned) {
        await unpinBoard();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPinned]);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>, item: BoardObject) => {
    if (isLocked) return;
    if (e.button !== 0) return; // left button only

    // No pointer capture and no preventDefault: `.board` fills the window so
    // pointermove/up bubble to it normally while the pointer is inside, and
    // dblclick-to-open keeps working. Leaving the window is handled by
    // onPointerLeave on the board (drag-out handoff / anti-strand).
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    dragEndedRef.current = false;
    bringToFront(item.id);
    setDragId(item.id);
    setDragOffset({
      x: e.clientX - item.x,
      y: e.clientY - item.y,
    });
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>, item: BoardObject) => {
    if (isLocked) return;
    if (e.button !== 0) return;

    e.stopPropagation();
    bringToFront(item.id);
    setResizeId(item.id);
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      w: item.w || 240,
      h: item.h || 160,
    });
  };

  // Keep a dragged card at least partly on screen so it can never be stranded.
  const clampOnBoard = (id: string) => {
    setObjects((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const w = n.w ?? 220;
        return {
          ...n,
          x: Math.min(Math.max(n.x, 60 - w), window.innerWidth - 60),
          y: Math.min(Math.max(n.y, 0), window.innerHeight - 44),
        };
      })
    );
  };

  // Pointer left the Scatter window mid-drag.
  //  - over the (padded) Trash / Junk zone  -> trash / stash it
  //  - real-file card, dragged away & off    -> hand off to a native OS file drag ("take it")
  //  - anything else                         -> end the drag, clamp the card back on-board
  const onBoardPointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (resizeId) {
      setResizeId(null);
    }
    if (!dragId || dragEndedRef.current) return;

    const draggedId = dragId;
    const lp = { x: e.clientX, y: e.clientY };
    const item = objectsRef.current.find((n) => n.id === draggedId);
    const movedEnough =
      Math.abs(lp.x - dragStartRef.current.x) +
        Math.abs(lp.y - dragStartRef.current.y) >
      20;

    dragEndedRef.current = true;
    setDragId(null);
    setTrashHot(false);
    setJunkHot(false);

    if (isOverTrash(lp.x, lp.y)) {
      moveToTrash(draggedId);
      return;
    }
    if (isOverJunk(lp.x, lp.y)) {
      moveToJunk(draggedId);
      return;
    }

    clampOnBoard(draggedId);
    if (item && canDragOut(item) && movedEnough) {
      void startFileDragOut(item);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragId) {
      setTrashHot(isOverTrash(e.clientX, e.clientY));
      setJunkHot(isOverJunk(e.clientX, e.clientY));
    }

    if (resizeId && !isLocked) {
      const dx = e.clientX - resizeStart.x;
      const dy = e.clientY - resizeStart.y;

      setObjects((prev) =>
        prev.map((n) =>
          n.id === resizeId
            ? {
                ...n,
                w: Math.max(
                  n.type === "file" ? 280 : 180,
                  resizeStart.w + dx
                ),
                h: Math.max(
                  n.type === "file" ? 130 : 120,
                  resizeStart.h + dy
                ),
              }
            : n
        )
      );

      return;
    }

    if (!dragId || isLocked) return;

    setObjects((prev) =>
      prev.map((n) =>
        n.id === dragId
          ? {
              ...n,
              x: e.clientX - dragOffset.x,
              y: e.clientY - dragOffset.y,
            }
          : n
      )
    );
  };

  const stopPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragId && !dragEndedRef.current) {
      if (isOverTrash(e.clientX, e.clientY)) {
        moveToTrash(dragId);
      } else if (isOverJunk(e.clientX, e.clientY)) {
        moveToJunk(dragId);
      } else {
        clampOnBoard(dragId);
      }
    }

    dragEndedRef.current = false;
    setDragId(null);
    setResizeId(null);
    setTrashHot(false);
    setJunkHot(false);
  };

  const addNote = () => {
    if (isLocked) return;
    
    // NEW: Use randomColor or nextColor based on toggle
    const color = randomizeColors ? randomColor() : nextColor();

    addObject({
      type: "note",
      x: 120 + objects.length * 26,
      y: 120 + objects.length * 26,
      w: 220,
      h: 160,
      title: "New note",
      body: "",
      color, // NEW
    });
  };

  return (
    <div
      className={`board ${isLocked ? "locked" : ""}`}
      onPointerMove={onPointerMove}
      onPointerUp={stopPointer}
      onPointerCancel={stopPointer}
      onPointerLeave={onBoardPointerLeave}
    >
      <div className="toolbar">
        <button onClick={addNote} disabled={isLocked}>
          + Note
        </button>

        <button onClick={() => setIsLocked((p) => !p)}>
          {isLocked ? "🔒" : "🔓"}
        </button>

        <button onClick={togglePin} disabled={isLocked}>
          {isPinned ? "📌" : "📍"}
        </button>

        <button onClick={toggleAlwaysOnTop} disabled={isLocked}>
          {isAlwaysOnTop ? "⬆️" : "⬇️"}
        </button>

        <button
          onClick={() => setRandomizeColors((p) => !p)}
          disabled={isLocked}
          title="Randomize colors for new notes"
        >
          {randomizeColors ? "🎨 Random" : "🎨 Sequential"}
        </button>

        <button onClick={() => setResetOpen(true)} disabled={isLocked}>
          Reset
        </button>
      </div>

      {statusMessage && (
        <div className="statusToast">{statusMessage}</div>
      )}

      {objects.map((item) => (
        <div
          key={item.id}
          className={`note liveArtifact artifact-${item.type}`}
          style={{
            left: item.x,
            top: item.y,
            zIndex: item.z,
            width: item.w || 220,
            height: item.h || 160,
            background:
              item.type === "note"
                ? item.color || "#fff3a3"
                : item.type === "link"
                ? "#f0f8f0"
                : item.type === "image"
                ? "white"
                : "#e8f4ff",
          }}
          onPointerDown={(e) => startDrag(e, item)}
          onDoubleClick={() => openArtifact(item)}
        >
          <div className="pin" />

          <div className={`typeBadge type-${artifactBadge(item).toLowerCase()}`}>
            {artifactBadge(item)}
          </div>

          <strong>{item.title}</strong>

          {item.type === "image" && item.image ? (
            <>
              <img
                src={item.image}
                className="boardImage"
                alt={item.title}
                draggable={false}
              />
              {item.artifact && (
                <div className="storedPill">Stored in Scatter</div>
              )}
            </>
          ) : item.type === "file" ? (
            <div className="fileCardBody">
              <div className={`fileDocumentIcon file-${artifactBadge(item).toLowerCase()}`}>
                <div className="fileDogEar" />
                <span>{artifactBadge(item)}</span>
              </div>

              <div className="fileTrustPanel">
                <div className="fileKind">{fileKindLabel(item)}</div>
                <div className="fileStoredLine">✓ {storedStatus(item)}</div>
                <div className="fileSizeLine">
                  {formatBytes(item.artifact?.sizeBytes) || "Size unknown"}
                </div>
                <div className="fileOpenHint">Drag out or double-click to open</div>
              </div>
            </div>
          ) : (
            <p>{item.body || item.path || "Double-click to open."}</p>
          )}

          {!isLocked && canDragOut(item) && (
            <div
              className="dragOutGrip"
              title="Or just drag this card off the Scatter window onto your Desktop / a folder"
              draggable
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onDragStart={(e) => {
                e.preventDefault();
                void startFileDragOut(item);
              }}
            >
              <span>⇱ off the board</span>
            </div>
          )}

          {!isLocked && (
            <div
              className="resizeHandle"
              onPointerDown={(e) => startResize(e, item)}
            />
          )}
        </div>
      ))}

      <div
        ref={junkRef}
        className={`junkCabinet ${junkHot ? "junkCabinetHot" : ""}`}
        onClick={openJunkDrawer}
        title="Click to open Junk Drawer. Drag cards here to stash them."
      >
        <div className="cabinetTopLabel">Junk Drawer</div>
        <div className="cabinetBox">
          <div className="cabinetDrawer">
            <span />
          </div>
          <div className="cabinetDrawer">
            <span />
          </div>
          <div className="cabinetDrawer">
            <span />
          </div>
        </div>
        <div className="cabinetHint">
          {junk.length > 0 ? `${junk.length} stashed` : "Drop here"}
        </div>
      </div>

      <div
        ref={trashRef}
        className={`globalTrash ${trashHot ? "trashHot" : ""}`}
        onClick={() => setTrashOpen(true)}
      >
        <div className="trashLid" />
        <div className="trashCan">
          <div className="trashLine" />
          <div className="trashLine" />
          <div className="trashLine" />
        </div>
        <div className="trashLabel">{trash.length} in Trash</div>
      </div>

      {trashOpen && (
        <div className="modalOverlay" onMouseDown={() => setTrashOpen(false)}>
          <div className="trashModal" onMouseDown={(e) => e.stopPropagation()}>
            <h2>Trash</h2>
            <p>Click Restore to immediately return one item to the board.</p>

            <div className="trashList">
              {trash.length === 0 ? (
                <div className="emptyTrashText">Trash is empty.</div>
              ) : (
                trash.map((item) => (
                  <div key={item.id} className="trashItem">
                    <div>
                      <strong>{item.title}</strong>
                      <span>
                        {item.type} - {" "}
                        {item.deletedAt
                          ? new Date(item.deletedAt).toLocaleString()
                          : ""}
                      </span>
                    </div>

                    <button onClick={() => restoreFromTrash(item.id)}>
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="modalActions">
              <button onClick={emptyTrash} disabled={trash.length === 0}>
                Empty Trash
              </button>

              <button onClick={() => setTrashOpen(false)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {junkOpen && (
        <div className="modalOverlay" onMouseDown={() => setJunkOpen(false)}>
          <div className="trashModal" onMouseDown={(e) => e.stopPropagation()}>
            <h2>🗄️ Junk Drawer</h2>
            <p>Things you stashed. Drag cards onto the cabinet, drop files onto it, or use Move to Junk from note editor.</p>

            <div className="trashList">
              {junk.length === 0 ? (
                <div className="emptyTrashText">Junk Drawer is empty.</div>
              ) : (
                junk.map((item) => (
                  <div key={item.id} className="trashItem">
                    <div>
                      <strong>{item.title}</strong>
                      <span>
                        {item.type}
                        {item.deletedAt
                          ? ` — stashed ${new Date(item.deletedAt).toLocaleString()}`
                          : ""}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button onClick={() => restoreFromJunk(item.id)}>
                        Put on Board
                      </button>
                      <button onClick={() => {
                        setJunk((prev) => prev.filter((n) => n.id !== item.id));
                      }}>
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="modalActions">
              <button onClick={emptyJunk} disabled={junk.length === 0}>
                Empty Junk Drawer
              </button>
              <button onClick={() => setJunkOpen(false)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {resetOpen && (
        <div className="modalOverlay" onMouseDown={() => setResetOpen(false)}>
          <div className="dangerModal" onMouseDown={(e) => e.stopPropagation()}>
            <h2>Reset Board?</h2>
            <p>Reset only clears the active board layout. It does not empty Trash, but this is still intentionally annoying.</p>
            <p className="dangerText">Type <strong>RESET SCATTER</strong> to confirm.</p>
            <input
              value={resetPhrase}
              onChange={(e) => setResetPhrase(e.target.value)}
              placeholder="RESET SCATTER"
            />
            <div className="modalActions">
              <button
                onClick={() => {
                  setResetPhrase("");
                  setResetOpen(false);
                }}
              >
                Cancel
              </button>
              <button
                className="dangerButton"
                onClick={resetBoard}
                disabled={resetPhrase !== "RESET SCATTER"}
              >
                Reset Board
              </button>
            </div>
          </div>
        </div>
      )}

      {activeNote && activeNote.type === "note" && !isLocked && (
        <div className="modalOverlay" onMouseDown={() => setActiveNote(null)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <input
              value={activeNote.title}
              onChange={(e) =>
                updateActiveNote({ ...activeNote, title: e.target.value })
              }
            />

            <textarea
              value={activeNote.body}
              onChange={(e) =>
                updateActiveNote({ ...activeNote, body: e.target.value })
              }
              placeholder="Dump the deeper note here..."
            />

            {/* NEW: Color picker */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {NOTE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 6,
                    background: c.hex,
                    border: activeNote.color === c.hex ? "3px solid #333" : "1px solid #ccc",
                    cursor: "pointer",
                  }}
                  onClick={() => updateActiveNote({ ...activeNote, color: c.hex })}
                  title={c.label}
                />
              ))}
            </div>

            <div className="modalActions">
              <button onClick={() => moveToTrash(activeNote.id)}>
                Move to Trash
              </button>
              <button onClick={() => moveToJunk(activeNote.id)}>
                Move to Junk
              </button>
              <button onClick={() => setActiveNote(null)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {activeImage && activeImage.image && (
        <div className="modalOverlay" onMouseDown={() => setActiveImage(null)}>
          <div
            className="imagePreviewModal"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="imagePreviewHeader">
              <strong>{activeImage.title}</strong>
              <button onClick={() => setActiveImage(null)}>Done</button>
            </div>

            <img
              src={activeImage.image}
              className="largePreviewImage"
              alt={activeImage.title}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
