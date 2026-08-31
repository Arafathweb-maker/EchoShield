/**
 * EchoShield Persistent Forensic Artifact Storage
 * Uses IndexedDB for large file and image persistence across browser sessions.
 */

const DB_NAME = "EchoShield_Forensic_Vault";
const DB_VERSION = 1;
const STORE_NAME = "evidence_artifacts";

function openDB() {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      resolve(null);
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror = (event) => {
      console.warn("IndexedDB open error:", event.target?.error);
      resolve(null);
    };
  });
}

export function dataUrlToBlob(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string") return null;
  if (!dataUrl.startsWith("data:")) return null;
  try {
    const parts = dataUrl.split(",");
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
    const bstr = atob(parts[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  } catch (err) {
    console.warn("dataUrlToBlob conversion error:", err);
    return null;
  }
}

export function triggerBlobDownload(blob, fileName) {
  if (!blob) return false;
  try {
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.style.display = "none";
    a.href = objectUrl;
    a.download = fileName || "evidence_artifact";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try {
        document.body.removeChild(a);
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
    }, 1500);
    return true;
  } catch (err) {
    console.error("triggerBlobDownload error:", err);
    return false;
  }
}

export async function saveArtifactToIndexedDB(id, fileOrBlob, dataUrl = null) {
  if (!id) return false;
  try {
    const db = await openDB();
    if (!db) return false;

    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);

      const record = {
        id,
        dataUrl: dataUrl || null,
        blob: fileOrBlob || null,
        savedAt: Date.now(),
      };

      store.put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (err) {
    console.warn("IndexedDB save error:", err);
    return false;
  }
}

export async function getArtifactBlobFromIndexedDB(id) {
  if (!id) return null;
  try {
    const db = await openDB();
    if (!db) return null;

    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => {
        const result = request.result;
        if (!result) {
          resolve(null);
          return;
        }

        // 1. Direct Blob / File object stored in IndexedDB
        if (result.blob && typeof result.blob === "object") {
          if (result.blob instanceof Blob) {
            resolve(result.blob);
            return;
          }
          if (result.blob instanceof ArrayBuffer) {
            resolve(new Blob([result.blob]));
            return;
          }
          if (result.blob.size !== undefined) {
            try {
              resolve(new Blob([result.blob], { type: result.blob.type || "application/octet-stream" }));
              return;
            } catch {}
          }
        }

        // 2. Data URL or Blob URL stored in IndexedDB
        if (result.dataUrl && typeof result.dataUrl === "string") {
          if (result.dataUrl.startsWith("data:")) {
            const blob = dataUrlToBlob(result.dataUrl);
            if (blob) {
              resolve(blob);
              return;
            }
          }
          if (result.dataUrl.startsWith("blob:") || result.dataUrl.startsWith("http")) {
            fetch(result.dataUrl)
              .then((res) => (res.ok ? res.blob() : null))
              .then((b) => resolve(b))
              .catch(() => resolve(null));
            return;
          }
        }

        resolve(null);
      };

      request.onerror = () => resolve(null);
    });
  } catch (err) {
    console.warn("IndexedDB blob get error:", err);
    return null;
  }
}

export async function getArtifactFromIndexedDB(id) {
  if (!id) return null;
  try {
    const db = await openDB();
    if (!db) return null;

    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => {
        const result = request.result;
        if (!result) {
          resolve(null);
          return;
        }

        let url = result.dataUrl || "";
        if (!url && result.blob) {
          try {
            url = URL.createObjectURL(result.blob);
          } catch {
            url = "";
          }
        }
        resolve(url || null);
      };

      request.onerror = () => resolve(null);
    });
  } catch (err) {
    console.warn("IndexedDB get error:", err);
    return null;
  }
}

export function isImageArtifact(item) {
  if (!item) return false;
  const name = (item.file_name || item.name || "").toLowerCase();
  const type = (item.file_type || item.type || "").toLowerCase();
  const cat = item.category || "";
  const url = item.file_url || item.preview_data || item.previewUrl || "";

  return (
    type.startsWith("image/") ||
    url.startsWith("data:image/") ||
    url.startsWith("blob:") ||
    /\.(jpg|jpeg|png|gif|webp|svg|bmp|ico|tiff|avif)$/i.test(name) ||
    cat === "Media Evidence"
  );
}
