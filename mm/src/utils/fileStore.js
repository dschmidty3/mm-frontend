// mm/src/utils/fileStore.js
// Stores File blobs in IndexedDB so we can recover after navigating to Register/Login.
// Used by UploadStep, PreviewStep, PreviewStage, and CompleteOrderStep.

// IndexedDB database name and version — bump DB_VERSION to trigger onupgradeneeded
const DB_NAME = 'mm_workflow_db';
const DB_VERSION = 3;
// Object store (table) name within the database
const STORE = 'workflow_files';

// Opens (or creates) the IndexedDB database and returns a db handle.
// Handles version conflicts by deleting and recreating the database.
function openDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const req = indexedDB.open(DB_NAME, DB_VERSION);

    // Called when the database is created fresh or version number has increased
    req.onupgradeneeded = () => {
      const db = req.result;
      // Drop and recreate the store to ensure a clean schema on version bump
      if (db.objectStoreNames.contains(STORE)) {
        db.deleteObjectStore(STORE);
      }
      db.createObjectStore(STORE, { keyPath: 'id' });
    };

    req.onsuccess = () => resolve(req.result);

    req.onerror = () => {
      const err = req.error;
      // Local DB has a version higher than DB_VERSION — delete and recreate.
      if (err?.name === 'VersionError') {
        const del = indexedDB.deleteDatabase(DB_NAME);
        del.onsuccess = () => openDb().then(resolve, reject);
        del.onerror = () =>
          reject(new Error('Database version conflict. Please clear your browser storage and reload.'));
      } else {
        reject(err || new Error('Failed to open IndexedDB'));
      }
    };

    req.onblocked = () =>
      reject(new Error('IndexedDB is blocked. Please close other tabs using this app and reload.'));
  });
}

// Persist or overwrite a single file record in IndexedDB.
// Input: record { id, file (File blob), name, tag } — id must be a UUID from UploadStep.
// Output: resolves void on success, rejects with an error on failure.
export async function saveWorkflowFile(record) {
  if (!record?.id) throw new Error('saveWorkflowFile requires record.id');
  if (!record?.file) throw new Error('saveWorkflowFile requires record.file');

  const db = await openDb();

  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(STORE, 'readwrite');
    } catch (e) {
      db.close();
      reject(e);
      return;
    }

    const req = tx.objectStore(STORE).put({
      id: record.id,
      name: record.name || record.file?.name || 'file',
      tag: record.tag || 'Main Manuscript',
      type: record.file?.type || '',
      size: record.file?.size || 0,
      file: record.file,
      savedAt: Date.now(),
    });

    req.onerror = () => reject(req.error || new Error('Put request failed'));

    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => {
      db.close();
      const err = tx.error;
      if (err?.name === 'QuotaExceededError') {
        reject(new Error('Storage quota exceeded. Free up browser storage and try again.'));
      } else {
        reject(err || new Error('Transaction failed'));
      }
    };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('Transaction aborted')); };
  });
}

// Delete a single file record from IndexedDB by its UUID.
// Called from UploadStep's onDelete handler after the user removes a file.
export async function removeWorkflowFile(id) {
  if (!id) return;
  const db = await openDb();
  await new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(STORE, 'readwrite');
    } catch (e) {
      db.close();
      reject(e);
      return;
    }
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Transaction failed')); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('Transaction aborted')); };
  });
}

// Read all stored file records from IndexedDB.
// Returns: array of { id, name, tag, file (File blob), type, size, savedAt }
// Used by PreviewStep and CompleteOrderStep to retrieve blobs for preview and upload.
export async function loadWorkflowFiles() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(STORE, 'readonly');
    } catch (e) {
      db.close();
      reject(e);
      return;
    }
    const req = tx.objectStore(STORE).getAll();
    req.onerror = () => reject(req.error || new Error('getAll failed'));
    tx.oncomplete = () => {
      db.close();
      resolve(
        (req.result || []).map((x) => ({
          id: x.id,
          name: x.name,
          tag: x.tag,
          file: x.file,
          type: x.type,
          size: x.size,
          savedAt: x.savedAt,
        }))
      );
    };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Transaction failed')); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('Transaction aborted')); };
  });
}

// Wipe the entire object store — called after a successful checkout to free storage.
export async function clearWorkflowFiles() {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(STORE, 'readwrite');
    } catch (e) {
      db.close();
      reject(e);
      return;
    }
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Transaction failed')); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('Transaction aborted')); };
  });
}
