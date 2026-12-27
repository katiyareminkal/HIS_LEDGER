// Local replacement for firebase/storage (in-memory blobs for current browser session).

const blobUrls = new Map();

export function getStorage() {
  return { type: 'local-storage' };
}

export function ref(_storage, path) {
  return { type: 'storage-ref', fullPath: path, name: path.split('/').pop() };
}

export function uploadBytesResumable(storageRef, file) {
  const listeners = [];

  const run = () => {
    try {
      const url = URL.createObjectURL(file);
      blobUrls.set(storageRef.fullPath, url);
    } catch {
      // ignore if environment doesn't support object URLs
    }

    const totalBytes = file?.size || 1;
    for (const { onProgress, onComplete } of listeners) {
      if (typeof onProgress === 'function') {
        onProgress({ bytesTransferred: totalBytes, totalBytes });
      }
      if (typeof onComplete === 'function') {
        onComplete();
      }
    }
  };

  return {
    on(_event, onProgress, onError, onComplete) {
      listeners.push({ onProgress, onError, onComplete });
      Promise.resolve().then(run);
    },
  };
}

export async function getDownloadURL(storageRef) {
  const existing = blobUrls.get(storageRef.fullPath);
  if (existing) return existing;
  throw new Error(`No local file uploaded for "${storageRef.fullPath}" in this session.`);
}
