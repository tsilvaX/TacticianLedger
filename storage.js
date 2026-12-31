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
// Stored game rows may predate the current board format. Keep older sets for
// the migration in app.js and isolate damaged rows within Set 19.
function usableGame(g) {
  if (!g || typeof g !== "object") return false;
  if (g.set !== 19) return true;
  return (
    typeof g.mid === "string" &&
    g.mid.length > 0 &&
    Number.isFinite(g.time) &&
    Number.isInteger(g.placement) &&
    g.placement >= 1 &&
    g.placement <= 8 &&
    [1090, 1100].includes(g.queue) &&
    Array.isArray(g.units) &&
    g.units.every(
      (u) =>
        typeof u?.character_id === "string" &&
        (u.itemNames == null || Array.isArray(u.itemNames)),
    ) &&
    (g.traits == null ||
      (Array.isArray(g.traits) &&
        g.traits.every((t) => typeof t?.name === "string"))) &&
    (g.contested == null || Array.isArray(g.contested))
  );
}
export function restoreRoster(value) {
  if (!Array.isArray(value)) return { players: null, damaged: true };
  let damaged = false;
  const players = [];
  for (const player of value) {
    if (
      typeof player?.id !== "string" ||
      !player.id.trim() ||
      !Array.isArray(player.games)
    ) {
      damaged = true;
      continue;
    }
    const games = player.games.filter(usableGame);
    const restored = { ...player, games };
    if (games.length !== player.games.length) {
      damaged = true;
      // Ask for older pages again to replace any rejected rows.
      restored.archiveTotal = 0;
    }
    if (
      player.rating != null &&
      (!Number.isFinite(player.rating.score) ||
        typeof player.rating.label !== "string")
    ) {
      damaged = true;
      delete restored.rating;
      delete restored.ratingMid;
    }
    players.push(restored);
  }
  return { players: damaged && !players.length ? null : players, damaged };
}

let database, recovery;
function openRoster(timeout) {
  return new Promise((resolve, reject) => {
    let db,
      settled = false;
    const timer = setTimeout(fail, timeout);
    function fail() {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      db?.close();
      reject(new Error("Local history unavailable"));
    }
    try {
      const request = indexedDB.open("TacticianLedger", 1);
      request.onblocked = request.onerror = fail;
      request.onupgradeneeded = () => request.result.createObjectStore("data");
      request.onsuccess = () => {
        db = request.result;
        // An open request cannot be cancelled. A late result must never
        // replace the active fallback or block an upgrade in another tab.
        if (settled) return db.close();
        db.onversionchange = () => {
          db.close();
          if (!settled) return fail();
          if (database === db) {
            database = null;
            warn();
          }
        };
        try {
          const read = db.transaction("data").objectStore("data").get("roster");
          read.onerror = fail;
          read.onsuccess = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve({ db, saved: read.result });
          };
        } catch {
          fail();
        }
      };
    } catch {
      fail();
    }
  });
}
export async function readRoster(timeout = 1800) {
  try {
    const { db, saved } = await openRoster(timeout);
    database = db;
    if (saved != null) {
      const { players, damaged } = restoreRoster(saved);
      if (damaged) {
        warn();
        recovery = saved;
      }
      if (players) return players;
    }
  } catch {
    database = null;
    warn();
  }
  const text = preference("ledger");
  if (text == null) return null;
  let legacy;
  try {
    legacy = JSON.parse(text);
  } catch {}
  const { players, damaged } = restoreRoster(legacy);
  if (damaged) {
    warn();
    if (!database) recovery = text;
  }
  return players;
}
export function storeRoster(roster) {
  try {
    if (!database) {
      if (recovery !== undefined) {
        localStorage.setItem("ledger-before-repair", recovery);
        recovery = undefined;
      }
      remember("ledger", JSON.stringify(roster));
      return;
    }
    const tx = database.transaction("data", "readwrite");
    tx.onabort = warn;
    const store = tx.objectStore("data");
    if (recovery !== undefined) {
      // Preserve the original in the same transaction as the repaired copy.
      store.put(recovery, "roster-before-repair");
      tx.oncomplete = () => {
        recovery = undefined;
      };
    }
    store.put(roster, "roster");
  } catch {
    warn();
  }
}
function warn() {
  const notice = globalThis.document?.getElementById("storage-error");
  if (notice) notice.hidden = false;
}
