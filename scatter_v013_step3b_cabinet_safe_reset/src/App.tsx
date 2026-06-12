import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { openUrl } from "@tauri-apps/plugin-opener";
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

const BOARD_KEY = "scatter-board-v13-artifact-import";
const TRASH_KEY = "scatter-trash-v13-artifact-import";
const SETTINGS_KEY = "scatter-settings-v01";

const appWindow = getCurrentWindow();

const starterObjects: BoardObject[] = [
  {
    id: "note-1",
    type: "note",
    x: 80,
    y: 80,
    z: 1,
    title: "Scatter v0.13 Step 3B - Cabinet Fix",
    body:
      "Files are imported into Scatter-owned storage. Step 3B keeps the board stable, adds true width/height resizing, makes Reset safe, and turns Junk Drawer into an on-board file cabinet drop target.",
    color: "#fff3a3",
    w: 370,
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

function App() {
  const [objects, setObjects] = useState<BoardObject[]>([]);
  const [trash, setTrash] = useState<BoardObject[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [resizeId, setResizeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [activeNote, setActiveNote] = useState<BoardObject | null>(null);
  const [activeImage, setActiveImage] = useState<BoardObject | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const [trashHot, setTrashHot] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isAlwaysOnTop, setIsAlwaysOnTop] = useState(false);
  const [junkHot, setJunkHot] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetPhrase, setResetPhrase] = useState("");

  const trashRef = useRef<HTMLDivElement | null>(null);
  const junkRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const savedBoard = localStorage.getItem(BOARD_KEY);
    const savedTrash = localStorage.getItem(TRASH_KEY);
    const savedSettings = localStorage.getItem(SETTINGS_KEY);

    setObjects(savedBoard ? JSON.parse(savedBoard) : starterObjects);
    setTrash(savedTrash ? JSON.parse(savedTrash) : []);

    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      setIsLocked(Boolean(settings.isLocked));
      setIsAlwaysOnTop(Boolean(settings.isAlwaysOnTop));
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(BOARD_KEY, JSON.stringify(objects));
  }, [objects]);

  useEffect(() => {
    localStorage.setItem(TRASH_KEY, JSON.stringify(trash));
  }, [trash]);

  useEffect(() => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ isLocked, isAlwaysOnTop })
    );
  }, [isLocked, isAlwaysOnTop]);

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
    const point = boardDropPoint(x, y, index, forceJunk);

    try {
      const imageLike = isImageFile(file);
      const preview = imageLike ? await readFileAsDataUrl(file) : undefined;
      const artifact = await importFileToScatterStorage(file);

      if (imageLike) {
        addObject({
          type: "image",
          x: point.x,
          y: point.y,
          w: 340,
          h: 300,
          title: artifact.fileName || file.name || "Image",
          path: artifact.storedPath,
          image: preview,
          artifact,
        });

        showStatus(`Imported image into Scatter storage: ${artifact.fileName}`);
        return;
      }

      addObject({
        type: "file",
        x: point.x,
        y: point.y,
        w: 360,
        h: 170,
        title: artifact.fileName || file.name || "File",
        path: artifact.storedPath,
        artifact,
        body: "Stored in Scatter. Double-click to open.",
      });

      showStatus(`Imported file into Scatter storage: ${artifact.fileName}`);
    } catch (error) {
      console.error(error);
      showStatus("Could not import dropped file into Scatter storage.");
    }
  };

  const createTextOrLink = (text: string, x: number, y: number, forceJunk = false) => {
    const clean = text.trim();
    if (!clean) return;

    const point = boardDropPoint(x, y, 0, forceJunk);

    if (looksLikeUrl(clean)) {
      if (isImagePath(clean)) {
        addImageUrl(clean, point.x, point.y, "Web image");
        return;
      }

      let title = clean;

      try {
        title = new URL(clean).hostname;
      } catch {
        title = "Link";
      }

      addObject({
        type: "link",
        x: point.x,
        y: point.y,
        w: 300,
        h: 160,
        title,
        url: clean,
        body: clean,
      });

      showStatus("Captured link into Scatter.");
      return;
    }

    addObject({
      type: "note",
      x: point.x,
      y: point.y,
      w: 260,
      h: 170,
      title: clean.length > 40 ? `${clean.slice(0, 40)}...` : clean,
      body: clean,
      color: "#fff3a3",
    });

    showStatus("Captured note into Scatter.");
  };

  const bringToFront = (id: string) => {
    setObjects((prev) => {
      const nextZ = Math.max(...prev.map((n) => n.z), 0) + 1;
      return prev.map((n) => (n.id === id ? { ...n, z: nextZ } : n));
    });
  };

  const moveToTrash = (id: string) => {
    const item = objects.find((n) => n.id === id);
    if (!item) return;

    setObjects((prev) => prev.filter((n) => n.id !== id));
    setTrash((prev) => [{ ...item, deletedAt: Date.now() }, ...prev]);
    setActiveNote(null);
    setActiveImage(null);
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

    setTrashOpen(false);
  };

  const emptyTrash = () => {
    setTrash([]);
    setTrashOpen(false);
  };

  const isOverTrash = (x: number, y: number) => {
    const bin = trashRef.current;
    if (!bin) return false;

    const box = bin.getBoundingClientRect();

    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  };

  const openArtifact = async (item: BoardObject) => {
    if (isLocked) return;

    bringToFront(item.id);

    try {
      if (item.type === "note") {
        setActiveNote(item);
        return;
      }

      if (item.type === "link" && item.url) {
        await openUrl(item.url);
        return;
      }

      if ((item.type === "file" || item.type === "image") && item.path) {
        await invoke("open_artifact_path", { path: item.path });
        return;
      }

      if (item.type === "image" && item.image) {
        setActiveImage(item);
        return;
      }

      showStatus("No openable source found.");
    } catch (error) {
      console.error(error);
      showStatus("Could not open artifact. Source may be missing or inaccessible.");
    }
  };

  const artifactBadge = (item: BoardObject) => {
    if (item.type === "note") return "NOTE";
    if (item.type === "link") return "URL";
    if (item.type === "image") return "IMG";

    const extension = item.artifact?.extension || fileExtension(item.title);

    if (extension === "pdf") return "PDF";
    if (["xlsx", "xls", "csv"].includes(extension)) return "XLS";
    if (["docx", "doc"].includes(extension)) return "DOC";
    if (["pptx", "ppt"].includes(extension)) return "PPT";
    if (extension === "txt") return "TXT";
    if (extension === "json") return "JSON";

    return "FILE";
  };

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

            if (file) {
              void addDomFile(file, x, y);
              return;
            }
          }
        }
      }

      const html = e.clipboardData?.getData("text/html");

      if (html) {
        const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);

        if (imgMatch?.[1]) {
          addImageUrl(imgMatch[1], x, y, "Clipboard image");
          return;
        }
      }

      const text = e.clipboardData?.getData("text");

      if (text) {
        createTextOrLink(text, x, y);
      }
    };

    window.addEventListener("paste", handlePaste);

    return () => {
      window.removeEventListener("paste", handlePaste);
    };
  }, [isLocked]);

  useEffect(() => {
    const handleDomDrop = async (e: DragEvent) => {
      e.preventDefault();
      setJunkHot(false);

      if (isLocked) return;

      const x = e.clientX;
      const y = e.clientY;
      const droppedOnJunk = isOverJunkDrawer(x, y);
      const dt = e.dataTransfer;

      if (!dt) return;

      const files = dt.files;

      if (files && files.length > 0) {
        for (const [index, file] of Array.from(files).entries()) {
          await addDomFile(file, x, y, index, droppedOnJunk);
        }

        return;
      }

      const html = dt.getData("text/html");

      if (html) {
        const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);

        if (imgMatch?.[1]) {
          const point = boardDropPoint(x, y, 0, droppedOnJunk);
          addImageUrl(imgMatch[1], point.x, point.y, "Dragged image");
          return;
        }
      }

      const uri = dt.getData("text/uri-list");

      if (uri) {
        if (isImagePath(uri)) {
          const point = boardDropPoint(x, y, 0, droppedOnJunk);
          addImageUrl(uri, point.x, point.y, "Dragged image");
          return;
        }

        createTextOrLink(uri, x, y, droppedOnJunk);
        return;
      }

      const text = dt.getData("text/plain");

      if (text) {
        if (isImagePath(text)) {
          const point = boardDropPoint(x, y, 0, droppedOnJunk);
          addImageUrl(text, point.x, point.y, "Dragged image");
          return;
        }

        createTextOrLink(text, x, y, droppedOnJunk);
      }
    };

    const preventDefault = (e: DragEvent) => {
      e.preventDefault();
      setJunkHot(isOverJunkDrawer(e.clientX, e.clientY));
    };

    const clearDrag = () => setJunkHot(false);

    window.addEventListener("drop", handleDomDrop);
    window.addEventListener("dragover", preventDefault);
    window.addEventListener("dragleave", clearDrag);

    return () => {
      window.removeEventListener("drop", handleDomDrop);
      window.removeEventListener("dragover", preventDefault);
      window.removeEventListener("dragleave", clearDrag);
    };
  }, [isLocked]);

  const isOverJunkDrawer = (x: number, y: number) => {
    const cabinet = junkRef.current;
    if (!cabinet) return false;

    const box = cabinet.getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  };

  const focusJunkDrawer = () => {
    showStatus("Junk Drawer: drop files here to park them on the board. It no longer changes pin/fullscreen state.");
  };

  useEffect(() => {
    const handler = async (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "s") {
        await togglePinned();
      }

      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "b") {
        setIsLocked((prev) => !prev);
      }

      if (e.key === "Escape" && isPinned) {
        await unpinBoard();
      }
    };

    window.addEventListener("keydown", handler);

    return () => {
      window.removeEventListener("keydown", handler);
    };
  }, [isPinned]);

  const startDrag = (
    e: React.MouseEvent<HTMLDivElement>,
    item: BoardObject
  ) => {
    if (isLocked) return;

    e.preventDefault();
    bringToFront(item.id);

    setDragId(item.id);
    setDragOffset({ x: e.clientX - item.x, y: e.clientY - item.y });
  };

  const startResize = (
    e: React.MouseEvent<HTMLDivElement>,
    item: BoardObject
  ) => {
    if (isLocked) return;

    e.preventDefault();
    e.stopPropagation();
    bringToFront(item.id);

    setResizeId(item.id);
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      w: item.w || 240,
      h: item.h || 140,
    });
  };

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragId) {
      setTrashHot(isOverTrash(e.clientX, e.clientY));
    }

    if (resizeId && !isLocked) {
      const dx = e.clientX - resizeStart.x;
      const dy = e.clientY - resizeStart.y;

      setObjects((prev) =>
        prev.map((n) =>
          n.id === resizeId
            ? {
                ...n,
                w: Math.max(n.type === "file" ? 260 : 180, resizeStart.w + dx),
                h: Math.max(n.type === "file" ? 135 : 120, resizeStart.h + dy),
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
          ? { ...n, x: e.clientX - dragOffset.x, y: e.clientY - dragOffset.y }
          : n
      )
    );
  };

  const stopMouseActions = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragId && isOverTrash(e.clientX, e.clientY)) {
      moveToTrash(dragId);
    }

    setDragId(null);
    setResizeId(null);
    setTrashHot(false);
  };

  const addNote = () => {
    if (isLocked) return;

    addObject({
      type: "note",
      x: 120 + objects.length * 24,
      y: 120 + objects.length * 24,
      w: 260,
      h: 170,
      title: "New note",
      body: "",
      color: "#fff3a3",
    });
  };

  const updateActiveNote = (updated: BoardObject) => {
    setActiveNote(updated);
    setObjects((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
  };

  const resetBoard = () => {
    if (resetPhrase !== "RESET SCATTER") {
      showStatus('Reset blocked. Type RESET SCATTER exactly.');
      return;
    }

    localStorage.removeItem(BOARD_KEY);
    setObjects(starterObjects);
    setResetPhrase("");
    setResetOpen(false);
    showStatus("Board reset complete. Trash was not emptied.");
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

  const togglePinned = async () => {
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

  return (
    <div
      className={`board ${isLocked ? "locked" : ""}`}
      onMouseMove={onMouseMove}
      onMouseUp={stopMouseActions}
      onMouseLeave={() => {
        setDragId(null);
        setResizeId(null);
        setTrashHot(false);
      }}
      tabIndex={0}
    >
      <div className="toolbar">
        <button onClick={addNote} disabled={isLocked}>
          + Note
        </button>

        <button onClick={() => setIsLocked((prev) => !prev)}>
          {isLocked ? "Unlock" : "Lock"}
        </button>

        <button onClick={togglePinned}>
          {isPinned ? "Unpin" : "Pin Fullscreen"}
        </button>

        <button onClick={toggleAlwaysOnTop}>
          {isAlwaysOnTop ? "Top: On" : "Top: Off"}
        </button>

        <button onClick={() => setResetOpen(true)} disabled={isLocked}>
          Reset...
        </button>

        <span>Scatter v0.13 Step 3B - cabinet + safe reset</span>
      </div>

      {statusMessage && <div className="statusToast">{statusMessage}</div>}

      {objects.map((item) => (
        <div
          key={item.id}
          className={`note liveArtifact artifact-${item.type}`}
          title="Double-click to open"
          style={{
            left: item.x,
            top: item.y,
            zIndex: item.z,
            width: Math.max(item.type === "file" ? 280 : 180, item.w || 240),
            height: Math.max(item.type === "file" ? 150 : 130, item.h || 160),
            background:
              item.type === "note"
                ? item.color
                : item.type === "link"
                ? "#d8ffd8"
                : item.type === "image"
                ? "#ffffff"
                : "#d6ecff",
          }}
          onMouseDown={(e) => startDrag(e, item)}
          onDoubleClick={() => openArtifact(item)}
        >
          <div className="pin" />

          <div className={`typeBadge type-${artifactBadge(item).toLowerCase()}`}>
            {artifactBadge(item)}
          </div>

          <strong>{item.title}</strong>

          {item.type === "image" && item.image ? (
            <>
              <img src={item.image} className="boardImage" alt={item.title} />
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
                <div className="fileOpenHint">Double-click to open native app</div>
              </div>
            </div>
          ) : (
            <p>{item.body || item.path || "Double-click to open."}</p>
          )}

          {!isLocked && (
            <div
              className="resizeHandle"
              onMouseDown={(e) => startResize(e, item)}
            />
          )}
        </div>
      ))}

      <div
        ref={junkRef}
        className={`junkCabinet ${junkHot ? "junkCabinetHot" : ""}`}
        onClick={focusJunkDrawer}
        title="Drop files here to park them in Scatter"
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
        <div className="cabinetHint">Drop here</div>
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

            <div className="modalActions">
              <button onClick={() => moveToTrash(activeNote.id)}>
                Move to Trash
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
