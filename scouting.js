import { catalog } from "./catalog.js";
import { championId } from "./titles.js";
import { items } from "./equipment.js";

const cached = new WeakMap();
export function holdings(game) {
  if (cached.has(game)) return cached.get(game);
  const result = new Map();
  const contested = Array.isArray(game.contested)
    ? new Set(game.contested.map(championId))
    : null;
  for (const unit of game.units) {
    const id = championId(unit.character_id);
    if (!Object.hasOwn(catalog.champions, id) || !(unit.items >= 2)) continue;
    if (!result.has(id))
      result.set(id, {
        status: !contested
          ? "unknown"
          : contested.has(id)
            ? "contested"
            : "open",
        units: new Set(),
        items: new Set(),
      });
    const entry = result.get(id);
    entry.units.add(unit);
    for (const key of unit.itemNames ?? [])
      if (Object.hasOwn(items, key)) entry.items.add(key);
  }
  cached.set(game, result);
  return result;
}
export function inScout(game, { id, status }) {
  const held = holdings(game).get(id);
  return !!held && (!status || held.status === status);
}
function stats(entries) {
  const n = entries.length;
  const top = entries.filter((e) => e.game.placement <= 4).length;
  const wins = entries.filter((e) => e.game.placement === 1).length;
  return {
    n,
    top,
    wins,
    rate: n ? top / n : null,
    avg: n ? entries.reduce((sum, e) => sum + e.game.placement, 0) / n : null,
  };
}
function split(entries) {
  const open = stats(entries.filter((e) => e.status === "open"));
  const contested = stats(entries.filter((e) => e.status === "contested"));
  const known = open.n + contested.n;
  return {
    ...stats(entries),
    open,
    contested,
    known,
    unknown: entries.length - known,
    pressure: known ? contested.n / known : null,
    change: open.n && contested.n ? contested.avg - open.avg : null,
  };
}

// One observation per holder and board. Two friends in the same lobby
// contribute separate placements, even when contest data is missing.
export function scoutRows(players) {
  const map = new Map();
  for (const player of players) {
    for (const game of player.games) {
      for (const [id, held] of holdings(game)) {
        if (!map.has(id)) map.set(id, []);
        map.get(id).push({ ...held, player, game });
      }
    }
  }
  return Array.from(map, ([id, entries]) => ({
    id,
    champion: catalog.champions[id],
    entries,
    ...split(entries),
  })).sort(
    (a, b) =>
      b.n - a.n ||
      a.avg - b.avg ||
      a.champion.name.localeCompare(b.champion.name),
  );
}
function group(rows, key) {
  const result = new Map();
  for (const row of rows) {
    const id = key(row);
    if (!result.has(id)) result.set(id, []);
    result.get(id).push(row);
  }
  return result;
}
export function breakdown(row) {
  const owners = Array.from(
    group(row.entries, (e) => e.player),
    ([player, entries]) => ({
      player,
      ...split(entries),
    }),
  ).sort((a, b) => b.n - a.n || a.avg - b.avg);
  const meetings = Array.from(
    group(row.entries, (e) => e.game.mid),
    ([mid, sides]) => ({
      mid,
      sides: sides.sort((a, b) => a.game.placement - b.game.placement),
    }),
  )
    .filter((m) => m.sides.length > 1)
    .sort((a, b) => b.sides[0].game.time - a.sides[0].game.time);
  const gear = new Map();
  for (const entry of row.entries)
    for (const key of entry.items) gear.set(key, (gear.get(key) || 0) + 1);
  const popular = [...gear]
    .sort((a, b) => b[1] - a[1] || items[a[0]][0].localeCompare(items[b[0]][0]))
    .slice(0, 4);
  return { owners, meetings, popular };
}
export function spotlight(rows) {
  return (
    rows
      .filter((r) => r.contested.n)
      .sort((a, b) => b.contested.n - a.contested.n || b.known - a.known)[0] ??
    rows[0]
  );
}
export function scoutFilter(
  rows,
  { query = "", order = "games", min = 1, mode = "all" },
) {
  const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const term = normalize(query);
  const filtered = rows.filter(
    (r) =>
      r.n >= min &&
      normalize(r.champion.name).includes(term) &&
      (mode === "all" ||
        (mode === "compare" && r.open.n >= 2 && r.contested.n >= 2) ||
        (mode === "friends" &&
          new Set(r.entries.map((e) => e.game.mid)).size < r.n)),
  );
  const value = {
    games: (r) => -r.n,
    contested: (r) => -r.contested.n,
    pressure: (r) => (r.known ? -r.pressure : Infinity),
    avg: (r) => r.avg,
    top: (r) => -r.rate,
    change: (r) => (r.change === null ? Infinity : -r.change),
  }[order];
  return filtered.sort(
    (a, b) => value(a) - value(b) || b.n - a.n || a.avg - b.avg,
  );
}
