export interface OfflineDraftEnvelope<T = unknown> {
  key: string;
  payload: T;
  updatedAt: string;
  synced: boolean;
}

const DB_NAME = 'meritiq-offline-v1';
const STORE_NAME = 'drafts';
const LS_PREFIX = 'meritiq-offline-draft:';

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveOfflineDraft<T>(
  key: string,
  payload: T,
  synced = false
): Promise<OfflineDraftEnvelope<T>> {
  const record: OfflineDraftEnvelope<T> = {
    key,
    payload,
    updatedAt: new Date().toISOString(),
    synced,
  };

  // Synchronous localStorage mirror for ultra-fast 2G/3G resume
  try {
    window.localStorage.setItem(`${LS_PREFIX}${key}`, JSON.stringify(record));
  } catch {
    // Ignore storage quota issues
  }

  // Primary IndexedDB persistence for larger code drafts & quiz states
  const db = await openOfflineDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  }

  return record;
}

export async function loadOfflineDraft<T>(key: string): Promise<OfflineDraftEnvelope<T> | null> {
  const db = await openOfflineDb();
  if (db) {
    const idbRecord = await new Promise<OfflineDraftEnvelope<T> | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => {
          db.close();
          resolve((req.result as OfflineDraftEnvelope<T> | undefined) ?? null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      } catch {
        db.close();
        resolve(null);
      }
    });
    if (idbRecord) return idbRecord;
  }

  try {
    const raw = window.localStorage.getItem(`${LS_PREFIX}${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as OfflineDraftEnvelope<T>;
  } catch {
    return null;
  }
}

export async function markOfflineDraftSynced(key: string): Promise<void> {
  const existing = await loadOfflineDraft(key);
  if (!existing) return;
  await saveOfflineDraft(key, existing.payload, true);
}

export async function clearOfflineDraft(key: string): Promise<void> {
  try {
    window.localStorage.removeItem(`${LS_PREFIX}${key}`);
  } catch {
    // ignore
  }
  const db = await openOfflineDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  }
}
