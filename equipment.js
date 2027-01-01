import { catalog } from "./catalog.js";
import { items as dragonItems } from "./items.js";
import { itemTypes, extraItems } from "./item-groups.js";
import { championId } from "./titles.js";
import { placementShape } from "./form.js";

const cache = new WeakMap();
const trioCache = new WeakMap();
const clean = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
export const items = { ...extraItems, ...dragonItems };

// The reference describes the published unit sample across comps. Its time
// window and rank filter are independent of a player's local match selection.
export function referenceResult(data, { holder, gear }) {
  if (
    data?.unit !== holder ||
    !/^19\.\d+[a-z]?$/.test(data.patch) ||
    !Number.isFinite(data.updated) ||
    data.updated <= 0 ||
    !data.singles ||
    !Array.isArray(data.trios)
  )
    throw new Error("Invalid unit sample");
  let counts;
  if (gear.length === 1) counts = data.singles[gear[0]];
  else if (gear.length === 3) {
    const wanted = gear.slice().sort().join("|");
    const rows = data.trios.filter(
      ([keys]) => keys.length === 3 && keys.slice().sort().join("|") === wanted,
    );
    if (rows.length > 1) throw new Error("Ambiguous trio");
    counts = rows[0]?.slice(1);
  } else throw new Error("Invalid item count");
  const result = { patch: data.patch, updated: data.updated };
  if (!counts) return result;
  // Older snapshots do not include first-place counts.
  const [n, sum, top, wins] = counts;
  if (
    ![n, sum, top].every(Number.isSafeInteger) ||
    n < 1 ||
    top < 0 ||
    top > n ||
    (wins !== undefined &&
      (!Number.isSafeInteger(wins) || wins < 0 || wins > top)) ||
    sum < top + 5 * (n - top) ||
    sum > 4 * top + 8 * (n - top)
  )
    throw new Error("Invalid unit counts");
  return { ...result, n, avg: sum / n, top, wins };
}

// One click requests one champion. Reuse the same payload for that champion's
// other items, including while the first request is still pending.
export function referenceLoader(request = fetch) {
  const cache = new Map();
  return async (row) => {
    const id = row.holder;
    if (!Object.hasOwn(catalog.champions, id))
      throw new Error("Unknown champion");
    const now = Date.now();
    for (const [key, entry] of cache)
      if (now - entry.start >= 300000) cache.delete(key);
    if (!cache.has(id)) {
      const job = request("/api/guide?unit=" + encodeURIComponent(id), {
        signal: AbortSignal.timeout(8000),
      }).then((response) => {
        if (!response.ok) throw new Error("Unit unavailable");
        return response.json();
      });
      cache.set(id, { start: now, job });
    }
    const entry = cache.get(id);
    try {
      return referenceResult(await entry.job, row);
    } catch (error) {
      if (cache.get(id) === entry) cache.delete(id);
      throw error;
    }
  };
}

// Item stats and board reviews share requests, including pending lookups.
export const loadReference = referenceLoader();

function fullTrio(unit) {
  return (
    (unit.items == null || unit.items === 3) &&
    Array.isArray(unit.itemNames) &&
    unit.itemNames.length === 3 &&
    unit.itemNames.every((k) => typeof k === "string")
  );
}

// One observation per holder and build on each player's final board. Never
// combine items from duplicate champions or reconstruct missing gear.
function equipment(game, triosOnly = false) {
  if (cache.has(game) && !triosOnly) return cache.get(game);
  if (triosOnly && trioCache.has(game)) return trioCache.get(game);
  const found = new Map();
  for (const unit of game.units) {
    const full = fullTrio(unit);
    if (triosOnly && !full) continue;
    const holder = championId(unit.character_id);
    if (!Object.hasOwn(catalog.champions, holder)) continue;
    const keys = (unit.itemNames ?? [])
      .filter((k) => typeof k === "string" && Object.hasOwn(items, k))
      .sort();
    function add(gear) {
      const key = [holder, ...gear].join("|");
      if (found.has(key)) {
        found.get(key).wearers.add(unit);
        return;
      }
      const champion = catalog.champions[holder].name;
      const label = gear.map((k) => items[k][0]).join(" + ");
      found.set(key, {
        wearers: new Set([unit]),
        key,
        holder,
        champion,
        gear,
        label,
        text: clean(champion + " " + label),
      });
    }
    if (!triosOnly) for (const item of new Set(keys)) add([item]);
    if (full && keys.length === 3) add(keys);
  }
  (triosOnly ? trioCache : cache).set(game, found);
  return found;
}

export const wore = (game, key) => equipment(game).has(key);
export const wearers = (game, key) =>
  key ? equipment(game).get(key)?.wearers : null;

export function boardTrios(game) {
  return [...equipment(game, true).values()];
}

// Only aggregate the handful of exact builds on this board. Preserve the
// holder order even if the squad has played other combinations more often.
export function reviewRows(game, players) {
  const trios = boardTrios(game);
  if (!trios.length) return [];
  const keys = new Map(trios.map((row) => [row.key, new Map()]));
  const holders = new Set(trios.map((row) => row.holder));
  for (const p of players) {
    for (const board of p.games) {
      for (const u of board.units) {
        if (!fullTrio(u)) continue;
        const id = championId(u.character_id);
        if (!holders.has(id)) continue;
        const matches = keys.get([id, ...u.itemNames.slice().sort()].join("|"));
        if (!matches) continue;
        if (!matches.has(p)) matches.set(p, []);
        const hits = matches.get(p);
        if (hits.at(-1) !== board) hits.push(board);
      }
    }
  }
  return trios
    .map(({ wearers, ...match }) => summarize(match, keys.get(match.key)))
    .filter((row) => row.n);
}

export function equipmentIndex(players) {
  const groups = new Map();
  for (const player of players) {
    for (const game of player.games) {
      for (const { wearers, ...match } of equipment(game).values()) {
        let group = groups.get(match.key);
        if (!group) {
          group = { ...match, hits: new Map() };
          groups.set(match.key, group);
        }
        if (!group.hits.has(player)) group.hits.set(player, []);
        group.hits.get(player).push(game);
      }
    }
  }
  return [...groups.values()].map(({ hits, ...match }) =>
    summarize(match, hits),
  );
}
function summarize(match, hits) {
  const people = [...hits]
    .map(([player, hits]) => ({ player, hits, ...placementShape(hits) }))
    .sort(
      (a, b) =>
        a.avg - b.avg || b.n - a.n || a.player.id.localeCompare(b.player.id),
    );
  return {
    ...match,
    people,
    ...placementShape(people.flatMap((p) => p.hits)),
  };
}

export function equipmentRows(
  index,
  {
    scope = "squad",
    min = 1,
    query = "",
    category = "",
    trios = false,
    contains = null,
    sort = "games",
  } = {},
) {
  const terms = query.trim().split(/\s+/).map(clean);
  const order = {
    games: (a, b) => b.n - a.n,
    avg: (a, b) => a.avg - b.avg,
    top: (a, b) => b.top / b.n - a.top / a.n,
    wins: (a, b) => b.wins - a.wins,
  };
  const rows = [];
  for (let r of index) {
    if ((r.gear.length === 3) !== trios) continue;
    if (
      contains &&
      (r.holder !== contains.holder || !r.gear.includes(contains.item))
    )
      continue;
    if (category && !r.gear.some((key) => itemTypes[key] === category))
      continue;
    if (!terms.every((t) => r.text.includes(t))) continue;
    if (scope === "shared" && r.people.length < 2) continue;
    if (scope !== "squad" && scope !== "shared") {
      const person = r.people.find((p) => p.player.id === scope);
      if (!person) continue;
      r = { ...r, ...placementShape(person.hits), people: [person] };
    }
    if (r.n >= min) rows.push(r);
  }
  return rows.sort(
    (a, b) =>
      order[sort](a, b) ||
      b.n - a.n ||
      a.avg - b.avg ||
      a.key.localeCompare(b.key),
  );
}
