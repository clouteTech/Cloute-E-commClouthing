/**
 * Review photos, kept in this browser's IndexedDB as Blobs (localStorage is too small for pictures and
 * only holds text). Each photo is saved under its own id with the review and product it belongs to.
 * Frontend only: nothing here calls an API.
 */
const DB = 'cloute-reviews';
const STORE = 'images';

interface StoredImage {
  id: string;
  reviewId: string;
  productId: string;
  blob: Blob;
}

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('This browser cannot save photos.'));
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: 'id' });
      store.createIndex('reviewId', 'reviewId');
      store.createIndex('productId', 'productId');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('This browser cannot save photos.'));
    request.onblocked = () => reject(new Error('Close the other Cloute tabs and try again.'));
  }).catch((error) => {
    opening = null; // try again next time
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
    transaction.onerror = () => reject(transaction.error ?? new Error('The photo could not be saved.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('The photo could not be saved. The browser may be out of space.'));
  });
}

/** Saves the photos of one review in a single transaction: all of them or none. */
export async function saveReviewImages(images: { id: string; reviewId: string; productId: string; blob: Blob }[]): Promise<void> {
  if (!images.length) return;
  await run('readwrite', (store) => {
    for (const image of images) store.put(image satisfies StoredImage);
  });
}

export async function readReviewImage(id: string): Promise<Blob | null> {
  const found = (await run<StoredImage | undefined>('readonly', (store) => store.get(id))) as StoredImage | undefined;
  return found?.blob ?? null;
}

export async function deleteReviewImages(ids: readonly string[]): Promise<void> {
  if (!ids.length) return;
  await run('readwrite', (store) => {
    for (const id of ids) store.delete(id);
  });
}
