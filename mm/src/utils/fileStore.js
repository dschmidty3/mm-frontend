// mm/src/utils/fileStore.js
// Stores File blobs in IndexedDB so we can recover after navigating to Register/Login.


const DB_NAME = 'mm_workflow_db';
const DB_VERSION = 3;
const STORE = 'workflow_files';

function openDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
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

// Save/update one file record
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

// Remove one by id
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

// Load all stored files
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

// Clear everything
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
