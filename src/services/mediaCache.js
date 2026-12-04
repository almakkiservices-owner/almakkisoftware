const DB_NAME = "AlMakkiMedia";
const STORE_NAME = "downloads";

function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);

        request.onupgradeneeded = () => {
            const db = request.result;

            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export async function getCachedMedia(key) {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const request = tx.objectStore(STORE_NAME).get(key);

        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);

        tx.oncomplete = () => db.close();
        tx.onabort = () => db.close();
    });
}

export async function saveCachedMedia(key, blob) {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");

        tx.objectStore(STORE_NAME).put(blob, key);

        tx.oncomplete = () => {
            db.close();
            resolve(true);
        };

        tx.onabort = () => {
            db.close();
            reject(tx.error);
        };
    });
}
