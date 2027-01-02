import { catalog } from "./catalog.js";
import { championId } from "./titles.js";

// All conditions use the recorded final board or finishing position. Private
// imports can omit any optional statistic. Missing evidence never earns a tile.
const goals = [
  ["win", "crown", "Lobby owner", "Win a lobby."],
  ["fourth", "shield-check", "Just made it", "Finish exactly fourth."],
  ["eighth", "ghost", "Fast exit", "Finish eighth."],
  ["second", "medal", "So close", "Finish second."],
  ["nine", "trending-up", "Nine lives", "Finish at level 9 or higher."],
  ["stars", "star", "Golden board", "Field at least two three-star units."],
  ["gold", "coins", "Trust fund", "Finish with at least 20 gold."],
  ["broke", "wallet", "Zero balance", "Finish with exactly 0 gold."],
  [
    "top",
    "users",
    "All safe",
    "Every squad player in a lobby finishes top four.",
  ],
  [
    "bot",
    "skull",
    "Group project",
    "Every squad player in a lobby finishes bottom four.",
  ],
  [
    "gap",
    "move-vertical",
    "The gap",
    "Two friends finish at least five places apart.",
  ],
  [
    "close",
    "footprints",
    "Photo finish",
    "Two friends finish one place apart.",
  ],
  [
    "recover",
    "zap",
    "Locked in",
    "Climb at least four places from your previous game in this session.",
  ],
  [
    "repeat",
    "rotate-ccw",
    "Déjà vu",
    "Repeat your previous placement in this session.",
  ],
  [
    "run",
    "flame",
    "On a roll",
    "Finish top four in two of your session games in a row.",
  ],
  [
    "crowded",
    "swords",
    "Still hit",
    "Finish top four with a contested champion. Both final boards must have 2+ items on that champion.",
  ],
];

export const lines = [
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [8, 9, 10, 11],
  [12, 13, 14, 15],
  [0, 4, 8, 12],
  [1, 5, 9, 13],
  [2, 6, 10, 14],
  [3, 7, 11, 15],
  [0, 5, 10, 15],
  [3, 6, 9, 12],
];

// Seed only from the opening match. Later results, roster ordering and
// local clocks cannot change the order of the goals.
function layout(mid) {
  let seed = 7;
  for (const c of mid) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0;
  const tiles = goals.map(([id, icon, title, rule]) => ({
    id,
    icon,
    title,
    rule,
    hits: [],
  }));
  for (let i = tiles.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((seed / 4294967296) * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}
const cache = new WeakMap();
export function sessionCard(session) {
  if (cache.has(session)) return cache.get(session);
  const tiles = layout(session.id);
  const byId = new Map(tiles.map((t) => [t.id, t]));
  const last = new Map();
  for (const [index, round] of session.rounds.entries()) {
    const entries = round.entries;
    if (entries.length < 2) continue;
    const hit = (key, people, detail) => {
      byId.get(key).hits.push({ index, people, detail });
    };
    for (const entry of entries) {
      const { player, game: g } = entry;
      const place = g.placement;
      const earned = (key, detail) => hit(key, [entry], detail);
      const finish = { 1: "win", 2: "second", 4: "fourth", 8: "eighth" }[place];
      if (finish) earned(finish, "Placed #" + place);
      if (g.level >= 9) earned("nine", "Level " + g.level);
      const stars = g.units.filter((u) => u.tier >= 3).length;
      if (stars >= 2) earned("stars", stars + " three-star units");
      if (g.gold_left === 0) earned("broke", "0 gold left");
      if (g.gold_left >= 20) earned("gold", g.gold_left + " gold left");
      if (place <= 4 && g.contested?.length) {
        const unit = g.units.find(
          (u) =>
            u.items >= 2 &&
            g.contested.some(
              (id) => championId(id) === championId(u.character_id),
            ),
        );
        if (unit) {
          const champ = catalog.champions[championId(unit.character_id)]?.name;
          earned("crowded", (champ ?? "Contested unit") + " · #" + place);
        }
      }
      const prev = last.get(player.id);
      if (prev) {
        const change =
          "G" +
          (prev.index + 1) +
          " #" +
          prev.place +
          " → G" +
          (index + 1) +
          " #" +
          place;
        if (prev.place - place >= 4) earned("recover", change);
        if (prev.place === place) earned("repeat", change);
        if (prev.place <= 4 && place <= 4) earned("run", change);
      }
      last.set(player.id, { place, index });
    }
    const places = entries.map((e) => e.game.placement);
    const all = places.map((p) => "#" + p).join(" · ");
    if (places.every((p) => p <= 4)) hit("top", entries, all);
    if (places.every((p) => p > 4)) hit("bot", entries, all);
    for (const [i, a] of entries.entries())
      for (const b of entries.slice(i + 1)) {
        const gap = Math.abs(a.game.placement - b.game.placement);
        const result = "#" + a.game.placement + " and #" + b.game.placement;
        if (gap >= 5) hit("gap", [a, b], result);
        if (gap === 1) hit("close", [a, b], result);
      }
  }
  const card = { tiles, total: session.rounds.length };
  cache.set(session, card);
  return card;
}

// Compute a prefix without disclosing later hits. Everyone who earns a tile
// in its first qualifying lobby gets credit, including simultaneous finishes.
export function progress(card, through = card.total) {
  const end = Math.max(0, Math.min(through, card.total));
  const credits = new Map();
  const tiles = card.tiles.map((t) => {
    const hits = t.hits.filter((h) => h.index < end);
    const first = hits[0]?.index;
    const people = new Map();
    for (const hit of hits) {
      if (hit.index !== first) break;
      for (const { player } of hit.people) people.set(player.id, player);
    }
    for (const id of people.keys()) credits.set(id, (credits.get(id) ?? 0) + 1);
    return {
      ...t,
      hits,
      first,
      people: [...people.values()],
      lines: 0,
      away: 0,
    };
  });
  const completed = [];
  for (const [index, line] of lines.entries()) {
    const missing = line.filter((i) => tiles[i].first == null);
    if (!missing.length) {
      completed.push({
        index,
        game: 1 + Math.max(...line.map((i) => tiles[i].first)),
      });
      for (const i of line) tiles[i].lines++;
    } else if (missing.length === 1) tiles[missing[0]].away++;
  }
  completed.sort((a, b) => a.game - b.game);
  const filled = tiles.filter((t) => t.first != null).length;
  const added = tiles.filter((t) => t.first === end - 1);
  const near = tiles.filter((t) => t.away).sort((a, b) => b.away - a.away);
  return { end, tiles, credits, filled, added, completed, near };
}
export function bingoSummary(session) {
  const state = progress(sessionCard(session));
  return {
    lines: state.completed.length,
    filled: state.filled,
    first: state.completed[0]?.game,
    near: state.near.length,
  };
}

// Session totals are intentionally separate from the rewound game. A shared
// square gives each of its first contributors one credit, never one per hit.
export function bingoRecords(groups) {
  const people = new Map();
  let wins = 0,
    fastest = null,
    fullest = null;
  for (const [index, group] of groups.entries()) {
    const state = progress(sessionCard(group));
    const first = state.completed[0]?.game;
    const record = {
      index,
      group,
      first,
      filled: state.filled,
      lines: state.completed.length,
    };
    if (first) {
      wins++;
      if (!fastest || first < fastest.first) fastest = record;
    }
    if (
      !fullest ||
      record.filled > fullest.filled ||
      (record.filled === fullest.filled && record.lines > fullest.lines)
    )
      fullest = record;
    for (const { player } of group.scores) {
      let row = people.get(player.id);
      if (!row) {
        row = { player, total: 0, sessions: 0, best: null };
        people.set(player.id, row);
      }
      const tiles = state.credits.get(player.id) ?? 0;
      row.sessions++;
      row.total += tiles;
      if (!row.best || tiles > row.best.tiles)
        row.best = { index, tiles, group };
    }
  }
  const standings = [...people.values()].sort(
    (a, b) =>
      b.total - a.total ||
      b.best.tiles - a.best.tiles ||
      a.player.id.localeCompare(b.player.id),
  );
  return { wins, fastest, fullest, standings };
}
