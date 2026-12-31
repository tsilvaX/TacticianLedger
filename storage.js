// Keep settings usable for the current tab when storage is blocked or full.
const temporary = new Map();
export function preference(key) {
  if (temporary.has(key)) return temporary.get(key);
  try {
    return localStorage.getItem(key);
  } catch {
    warn();
    return null;
  }
}
export function remember(key, value) {
  try {
    localStorage.setItem(key, value);
    temporary.delete(key);
  } catch {
    temporary.set(key, value);
    warn();
  }
}
export function readJSON(key, fallback, valid) {
  const text = preference(key);
  if (text == null) return fallback;
  try {
    const value = JSON.parse(text);
    if (valid(value)) return value;
  } catch {}
  warn();
  return fallback;
}
const isRoster = (value) =>
  Array.isArray(value) &&
  value.every((p) => typeof p?.id === "string" && Array.isArray(p.games));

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
    if (isRoster(saved)) return saved;
    if (saved != null) warn();
  } catch {
    database = null;
  }
  return readJSON("ledger", null, isRoster);
}
export function storeRoster(roster) {
  try {
    if (!database) {
      remember("ledger", JSON.stringify(roster));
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
  const notice = globalThis.document?.getElementById("storage-error");
  if (notice) notice.hidden = false;
}
