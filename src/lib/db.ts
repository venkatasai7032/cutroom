const DB_NAME = "cutroom";
const STORE = "kv";

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    // If the connection ever dies, allow the next call to reopen it.
    dbPromise
      .then((db) => {
        db.onclose = () => {
          dbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
      })
      .catch(() => {
        // Open failed (e.g. IndexedDB blocked in private browsing): clear the
        // cached promise so the next call retries instead of reusing a
        // rejected promise forever — and don't leak an unhandled rejection.
        dbPromise = null;
      });
  }
  return dbPromise;
}

/**
 * Run `fn` inside a single transaction and resolve with the request result
 * only after the whole transaction completes (so data is durable when the
 * promise settles). Rejects on request, transaction or abort errors.
 */
function run<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        let result!: T;
        req.onsuccess = () => {
          result = req.result;
        };
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error("IndexedDB aborted"));
      })
  );
}

export const dbGet = <T,>(key: string) =>
  run<T | undefined>("readonly", (s) => s.get(key));

export const dbSet = (key: string, value: unknown) =>
  run<IDBValidKey>("readwrite", (s) => s.put(value, key));

export const dbDelete = (key: string) =>
  run<undefined>("readwrite", (s) => s.delete(key));

export const dbClear = () => run<undefined>("readwrite", (s) => s.clear());

export const dbKeys = async () =>
  (await run<IDBValidKey[]>("readonly", (s) => s.getAllKeys())).map(String);
