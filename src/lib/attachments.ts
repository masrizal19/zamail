export const MAX_ATTACHMENT_BYTES = 25 * 1048576;

const mem = new Map<string, Blob>();
const urls = new Map<string, string>();

const dbPromise: Promise<IDBDatabase | null> = new Promise((resolve) => {
  try {
    const req = indexedDB.open('zamail', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('f');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  } catch {
    resolve(null);
  }
});

export async function putFile(key: string, blob: Blob): Promise<boolean> {
  mem.set(key, blob);
  const db = await dbPromise;
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('f', 'readwrite');
      tx.objectStore('f').put(blob, key);
      tx.oncomplete = () => resolve(true);
      tx.onabort = () => resolve(false);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getFile(key: string): Promise<Blob | undefined> {
  if (mem.has(key)) return mem.get(key);
  const db = await dbPromise;
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const req = db.transaction('f').objectStore('f').get(key);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

export async function urlOf(key: string): Promise<string | undefined> {
  if (urls.has(key)) return urls.get(key);
  const blob = await getFile(key);
  if (!blob) return undefined;
  if (!urls.has(key)) {
    urls.set(key, URL.createObjectURL(blob));
  }
  return urls.get(key);
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

export function fileKind(file: {name: string; type: string}): [string, string] {
  if (/^image\//.test(file.type)) return ['🖼️', 'Gambar'];
  if (/^audio\//.test(file.type)) return ['🎵', 'Audio'];
  if (/^video\//.test(file.type)) return ['🎬', 'Video'];
  if (/\.(pdf|docx?|xlsx?|pptx?|txt|csv|rtf|odt|json)$/i.test(file.name)) {
    return ['📄', 'Dokumen'];
  }
  return ['📦', 'File'];
}

export function linkHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return 'Link';
  }
}

export function normalizeAttachmentLink(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const withProto = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (!/^https?:$/.test(parsed.protocol) || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
