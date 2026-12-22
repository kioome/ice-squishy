export const libraryLimit = 10;
let database;

export function openLibrary() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open("ice-lab-library", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("items", { keyPath: "id" });
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          database = undefined;
        };
        resolve(request.result);
      };
      request.onerror = () => {
        database = undefined;
        reject(request.error);
      };
      request.onblocked = () => {
        database = undefined;
        reject(new Error("无法打开捏捏库，请关闭其他页面后重试。"));
      };
    });
  }
  return database;
}

export async function listItems() {
  const db = await openLibrary();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("items", "readonly");
    const request = transaction.objectStore("items").getAll();
    transaction.oncomplete = () => resolve(request.result.sort((a, b) => a.created - b.created));
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function saveItem(item) {
  const db = await openLibrary();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("items", "readwrite");
    const store = transaction.objectStore("items");
    const check = item.id ? store.get(item.id) : store.count();
    let failure;
    check.onsuccess = () => {
      if (item.id && !check.result) {
        failure = "这张素材已被删除，请重新上传。";
        transaction.abort();
        return;
      }
      if (!item.id && check.result >= libraryLimit) {
        failure = `捏捏库已满 ${libraryLimit} 个，请先删除一个素材。`;
        transaction.abort();
        return;
      }
      const saved = {
        ...item,
        id: item.id || crypto.randomUUID(),
        created: item.id ? check.result.created : Date.now(),
        iceRevision: crypto.randomUUID(),
      };
      store.put(saved);
      transaction.oncomplete = () => resolve(saved);
    };
    transaction.onerror = () => reject(new Error(failure || "保存失败，请检查浏览器存储空间后重试。"));
    transaction.onabort = () => reject(new Error(failure || "保存失败，请检查浏览器存储空间后重试。"));
  });
}

export async function deleteItem(id) {
  const db = await openLibrary();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("items", "readwrite");
    transaction.objectStore("items").delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}
