/**
 * Photos customers attach to return and exchange requests, kept in this browser's IndexedDB (localStorage is too small
 * for pictures). Saved once per request, under its id. Frontend only: nothing here calls an API.
 */
const DB = 'cloute-returns';
const STORE = 'evidence';

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('This browser cannot save photos.'));
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('This browser cannot save photos.'));
    request.onblocked = () => reject(new Error('Close the other Cloute tabs and try again.'));
  }).catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise<T | undefined>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request ? request.result : undefined);
    transaction.onerror = () => reject(transaction.error ?? new Error('The photos could not be saved.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('The photos could not be saved. The browser may be out of space.'));
  });
}

/** Saves the photos (data URLs) of one request. */
export async function saveReturnPhotos(requestId: string, photos: readonly string[]): Promise<void> {
  if (photos.length) await run('readwrite', (store) => void store.put([...photos], requestId));
}

/** The photos of one request; none when there are none or this browser cannot read them. */
export async function readReturnPhotos(requestId: string): Promise<string[]> {
  try {
    const found = await run<string[] | undefined>('readonly', (store) => store.get(requestId));
    return Array.isArray(found) ? found : [];
  } catch {
    return [];
  }
}
