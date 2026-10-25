const DB_NAME = "cutroom";
const STORE = "kv";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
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