async function archive(mode, fn) {
  const db = await new Promise((resolve,reject) => {
    const req = indexedDB.open('meetintel-recordings',1);
    req.onupgradeneeded = () => req.result.createObjectStore('calls',{keyPath:'key'});
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return new Promise((resolve,reject) => {
    const tx = db.transaction('calls',mode);
    const req = fn(tx.objectStore('calls'));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onabort = () => { db.close(); reject(tx.error || Error('Local storage failed')); };
  });
}
