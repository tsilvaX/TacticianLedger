// Store the full roster in one transaction so match pages, ratings and the
// corresponding archive totals survive reloads together. Legacy rosters are
// read from localStorage on first load and in browsers without IndexedDB.
let database;
export async function readRoster() {
  try {
    database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("TacticianLedger", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("data");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const saved = await new Promise((resolve, reject) => {
      const read = database
        .transaction("data")
        .objectStore("data")
        .get("roster");
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    });
    if (saved) return saved;
  } catch {
    database = null;
  }
  return JSON.parse(localStorage.ledger || "[]");
}
export function storeRoster(roster) {
  try {
    if (!database) {
      localStorage.ledger = JSON.stringify(roster);
      return;
    }
    const tx = database.transaction("data", "readwrite");
    tx.onabort = warn;
    tx.objectStore("data").put(roster, "roster");
  } catch {
    warn();
  }
}
function warn() {
  document.getElementById("storage-error").hidden = false;
}
