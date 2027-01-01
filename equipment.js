import { catalog } from "./catalog.js";
import { items as dragonItems } from "./items.js";
import { itemTypes, extraItems } from "./item-groups.js";
import { championId } from "./titles.js";
import { placementShape } from "./form.js";

const cache = new WeakMap();
const clean = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
export const items = { ...extraItems, ...dragonItems };

// One observation per holder and build on each player's final board. Never
// combine items from duplicate champions or reconstruct missing gear.
function equipment(game) {
  if (cache.has(game)) return cache.get(game);
  const found = new Map();
  for (const unit of game.units) {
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
    for (const item of new Set(keys)) add([item]);
    if (
      unit.itemNames?.length === 3 &&
      keys.length === 3 &&
      (unit.items == null || unit.items === 3)
    )
      add(keys);
  }
  cache.set(game, found);
  return found;
}

export const wore = (game, key) => equipment(game).has(key);
export const wearers = (game, key) =>
  key ? equipment(game).get(key)?.wearers : null;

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
  return [...groups.values()].map(({ hits, ...match }) => {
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
  });
}

export function equipmentRows(
  index,
  {
    scope = "squad",
    min = 1,
    query = "",
    category = "",
    trios = false,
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
