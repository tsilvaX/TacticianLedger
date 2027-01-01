import { board, analyze } from "./titles.js";
export const squad = [
  "Thorns#ESP",
  "HomelessSlayer94#142",
  "oink oink#6874",
  "kotooriiii#4236",
];

const formerId = "kotoris kitten#6874";
export function currentId(id) {
  return id.toLowerCase() === formerId ? squad[2] : id;
}

export function migratePins(pins) {
  for (const key of Object.keys(pins)) {
    if (key.toLowerCase() !== formerId) continue;
    pins[squad[2]] ??= pins[key];
    delete pins[key];
  }
  return pins;
}

function includesGear(candidate, known) {
  const remaining = candidate.itemNames?.slice() ?? [];
  return known.every((id) => {
    const at = remaining.indexOf(id);
    if (at < 0) return false;
    remaining.splice(at, 1);
    return true;
  });
}

// Preserve a more complete observation only when it belongs to a unique
// holder and includes every reported copy. Never splice two builds together.
function mergeUnits(previous, current) {
  if (!current?.length) return previous;
  const unique = new Map();
  for (const u of previous) {
    unique.set(u.character_id, unique.has(u.character_id) ? null : u);
  }
  const seen = new Set();
  for (const u of current) {
    if (seen.has(u.character_id)) unique.delete(u.character_id);
    seen.add(u.character_id);
  }
  return current.map((unit) => {
    const prior = unique.get(unit.character_id);
    const known = unit.itemNames ?? [];
    if (
      !prior?.itemNames?.length ||
      prior.itemNames.length <= known.length ||
      (unit.items != null && unit.items !== prior.items)
    )
      return unit;
    if (!includesGear(prior, known)) return unit;
    return { ...unit, items: prior.items, itemNames: prior.itemNames };
  });
}

// Earlier browser saves sometimes set the slot count to the number of
// resolved names. The sync timestamp can be newer than these older boards.
// Replace an incomplete board as a whole, retaining live timestamps and LP.
export function restoreGear(saved, seed) {
  if (
    !saved ||
    saved.mid !== seed.mid ||
    saved.placement !== seed.placement ||
    saved.units.length !== seed.units.length
  )
    return saved;
  const count = (units) =>
    units.reduce((n, u) => n + (u.itemNames?.length ?? 0), 0);
  if (
    count(saved.units) >= count(seed.units) ||
    seed.units.some((u) => (u.itemNames?.length ?? 0) !== u.items)
  )
    return saved;
  const lineup = (units) =>
    units
      .map((u) => u.character_id + ":" + u.tier)
      .sort()
      .join("|");
  if (lineup(saved.units) !== lineup(seed.units)) return saved;
  for (const u of saved.units) {
    if (!u.itemNames?.length) continue;
    if (
      !seed.units.some(
        (v) =>
          u.character_id === v.character_id && includesGear(v, u.itemNames),
      )
    )
      return saved;
  }
  return { ...saved, units: seed.units };
}

// A provider can lag behind or return a shorter page. Keep newer matches and
// fill gaps in a public summary with the richer fields from the same lobby.
export function mergeGames(...histories) {
  const byId = new Map();
  for (const games of histories) {
    for (const game of games) {
      const old = byId.get(game.mid);
      if (!old) {
        byId.set(game.mid, game);
        continue;
      }
      const merged = { ...old, ...game };
      for (const key of [
        "gold_left",
        "total_damage_to_players",
        "players_eliminated",
        "endedAt",
        "before",
        "patch",
        "contested",
      ]) {
        if (merged[key] == null && old[key] != null) merged[key] = old[key];
      }
      if (old.units?.length) merged.units = mergeUnits(old.units, game.units);
      if (!game.traits?.length && old.traits?.length)
        merged.traits = old.traits;
      byId.set(game.mid, merged);
    }
  }
  return [...byId.values()].sort((a, b) => b.time - a.time);
}

// Sync timestamps change on every poll. Compare all the fields used by
// views and the backfill cursor, including corrections to older games.
export function samePlayerUpdate(saved, next) {
  if (!saved) return false;
  return [
    "id",
    "region",
    "source",
    "ratingMid",
    "archiveTotal",
    "rating",
    "after",
    "games",
  ].every(
    (key) =>
      saved[key] === next[key] ||
      JSON.stringify(saved[key]) === JSON.stringify(next[key]),
  );
}

// Preserve existing imports, additions and removals after the one-time roster update.
export function seedRoster(saved, migrated) {
  const byId = new Map();
  for (const p of saved) {
    const id = currentId(p.id);
    const key = id.toLowerCase();
    const previous = byId.get(key);
    if (!previous) byId.set(key, { ...p, id });
    else {
      const preferred = p.id.toLowerCase() === formerId ? previous : p;
      byId.set(key, {
        ...preferred,
        id,
        games: mergeGames(previous.games, p.games),
      });
    }
  }
  if (migrated) return [...byId.values()];
  byId.delete("mini wo0t#esp1");
  const initial = squad.map((id) => {
    const player = byId.get(id.toLowerCase());
    byId.delete(id.toLowerCase());
    return player ? { ...player, id } : { id, region: "americas", games: [] };
  });
  return [...initial, ...byId.values()];
}

// Shared milestones are independent of the rest of the squad.
export const awards = [
  [
    "Main Character",
    "Win at least 15% of games",
    "crown",
    (g) => g.placement === 1,
    0.15,
  ],
  [
    "Trust Fund Baby",
    "Average 15+ unspent gold",
    "coins",
    (g) => g.gold_left,
    15,
  ],
  [
    "Lobby Bully",
    "Average 60+ player damage",
    "swords",
    (g) => g.total_damage_to_players,
    60,
  ],
  [
    "Airport Speedrun",
    "Go eighth at least 15% of the time",
    "skull",
    (g) => g.placement === 8,
    0.15,
  ],
  [
    "Pokémon Trainer",
    "Average at least one 3★ per game",
    "star",
    (g) => g.units.filter((u) => u.tier >= 3).length,
    1,
  ],
  [
    "Lobby Cleaner",
    "Average two or more KOs",
    "ghost",
    (g) => g.players_eliminated,
    2,
  ],
  [
    "First Loser",
    "Go second in at least 20% of games",
    "medal",
    (g) => g.placement === 2,
    0.2,
  ],
  [
    "Fast 9 Merchant",
    "Average level 9 or higher",
    "trending-up",
    (g) => g.level,
    9,
  ],
  [
    "Top 4n’t",
    "Finish fifth in 15%+ of games",
    "frown",
    (g) => g.placement === 5,
    0.15,
  ],
  [
    "Plot Armor",
    "Top four in 65%+ of games",
    "shield",
    (g) => g.placement <= 4,
    0.65,
  ],
  [
    "Died Rich",
    "Bot four with 30+ gold in 10%+ of games",
    "wallet",
    (g) =>
      g.placement > 4 && g.gold_left == null
        ? null
        : g.placement > 4 && g.gold_left >= 30,
    0.1,
  ],
  [
    "Cardio",
    "Top four with no KOs in 25%+ of games",
    "footprints",
    (g) =>
      g.players_eliminated == null
        ? null
        : g.placement <= 4 && g.players_eliminated === 0,
    0.25,
  ],
  [
    "Just One More",
    "Bot four with a 3★ in 20%+ of games",
    "dices",
    (g) => g.placement > 4 && g.units.some((u) => u.tier >= 3),
    0.2,
  ],
  [
    "Paid Actor",
    "Bot four with 60+ damage in 10%+ of games",
    "drama",
    (g) =>
      g.total_damage_to_players == null
        ? null
        : g.placement > 4 && g.total_damage_to_players >= 60,
    0.1,
  ],
  [
    "Win Con",
    "Win with zero gold in 10%+ of games",
    "banknote",
    (g) =>
      g.placement === 1 && g.gold_left == null
        ? null
        : g.placement === 1 && g.gold_left === 0,
    0.1,
  ],
];
export function stats(p) {
  return scoredStats({ ...p, games: p.games.map(board) });
}
export function scoredStats(p) {
  const games = p.games;
  const n = games.length;
  const mean = (fn) => {
    const values = games.map(fn);
    return n && values.every((v) => v != null)
      ? values.reduce((s, v) => s + Number(v), 0) / n
      : null;
  };
  let streak = 0,
    best = 0;
  for (const g of games)
    best = Math.max(best, (streak = g.placement <= 4 ? streak + 1 : 0));
  return {
    ...p,
    games,
    n,
    best,
    avg: mean((g) => g.placement),
    values: awards.map((a) => mean(a[3])),
    ...analyze(games),
  };
}
export function versus(a, b) {
  const shared = a.games.flatMap((g) => {
    const other = b.games.find((t) => t.mid === g.mid);
    return other ? [[g.placement, other.placement]] : [];
  });
  return [
    shared.filter(([x, y]) => x < y).length,
    shared.filter(([x, y]) => x > y).length,
  ];
}
export function demo() {
  const end = Date.now();
  return squad.map((id, i) => ({
    id,
    rating: [
      { score: 2043, label: "Emerald IV · 43 LP" },
      { score: 1231, label: "Gold IV · 31 LP" },
      { score: 980, label: "Silver III · 80 LP" },
      { score: 1632, label: "Platinum IV · 32 LP" },
    ][i],
    games: Array.from({ length: 20 }, (_, j) => {
      const r =
        (([0, 1, 3, 2, 0, 5, 1, 6, 2, 4, 3, 0, 1, 5, 2, 7, 0, 4, 1, 3][j] +
          i * [1, 7, 3, 5, 1][j % 5]) %
          8) +
        1;
      return {
        mid: "Game " + (20 - j),
        time: end - (j + 1) * 40 * 60000,
        endedAt: end - (j * 40 + 5) * 60000,
        set: 19,
        queue: j % 4 ? 1100 : 1090,
        placement: r,
        level: r < 5 ? 9 : 8,
        gold_left:
          i === 3 && j % 3 === 0
            ? 52 - j
            : ((j * 7 + i) % 13) + (i === 3 ? 12 : 0),
        total_damage_to_players: 91 - r * 8 + (i === 2 ? 40 : 0),
        players_eliminated: r === 8 ? 0 : (j + i) % 3,
        units: (j % 3 === 0 || i === 1
          ? ["Draven", "Kaisa", "Braum", "Olaf", "Illaoi", "Vayne", "Swain"]
          : ["Yorick", "Kayle", "Bard", "Galio", "Locke", "Swain", "Mel"]
        ).map((unit, k) => ({
          character_id: "DA_" + unit + "19",
          tier: k === 0 && (i === 1 || j % 3 === 0) ? 3 : 2,
          items: k < 3 ? 3 : 0,
        })),
        traits: [],
      };
    }),
  }));
}
export function matchHistory(players, sharedOnly = false) {
  const groups = new Map();
  for (const player of players)
    for (const game of player.games) {
      if (!groups.has(game.mid))
        groups.set(game.mid, {
          mid: game.mid,
          time: game.time,
          queue: game.queue,
          entries: [],
        });
      groups.get(game.mid).entries.push({ player, game });
    }
  return [...groups.values()]
    .filter((m) => !sharedOnly || m.entries.length >= 2)
    .sort((x, y) => (y.time ?? 0) - (x.time ?? 0))
    .map((m) => ({
      ...m,
      entries: m.entries.sort((x, y) => x.game.placement - y.game.placement),
    }));
}
export function receipt({ entries }) {
  if (entries.length === 1) {
    const { player, game } = entries[0];
    return player.id.split("#")[0] + " placed #" + game.placement + ".";
  }
  const names = entries.map(({ player }) => player.id.split("#")[0]);
  const last = names.at(-1);
  const rich = entries.find(
    ({ game: g }) => g.placement > 4 && g.gold_left >= 30,
  );
  if (rich)
    return (
      rich.player.id.split("#")[0] +
      " saved " +
      rich.game.gold_left +
      "g for next game."
    );
  const carried = entries.find(
    ({ game: g }) => g.placement === 4 && g.players_eliminated === 0,
  );
  if (carried)
    return (
      carried.player.id.split("#")[0] + " went 4th with 0 KOs. Group project."
    );
  const fourth = entries.findIndex((e) => e.game.placement === 4);
  if (fourth >= 0 && entries[fourth + 1]?.game.placement === 5)
    return names[fourth] + " took " + names[fourth + 1] + "’s top 4.";
  const grief = entries.findIndex(
    ({ game: g }) => g.placement > 4 && g.total_damage_to_players >= 60,
  );
  if (grief >= 0)
    return (
      names[grief] +
      " did " +
      entries[grief].game.total_damage_to_players +
      " damage for a bot 4."
    );

  if (entries.at(-1).game.placement === 8)
    return last + " held the door for the entire lobby.";
  if (entries[0].game.placement === 1)
    return (
      names[0] +
      (entries[0].game.gold_left === 0
        ? " spent every last gold for that first."
        : " won the lobby.")
    );
  if (entries[0].game.placement > 4) return "Nobody here made top 4.";
  return (
    names[0] +
    " outplaced " +
    last +
    " by " +
    (entries.at(-1).game.placement - entries[0].game.placement) +
    "."
  );
}

export function sampleGames(games, queue, count) {
  const filtered = queue ? games.filter((g) => g.queue === queue) : games;
  return count ? filtered.slice(0, count) : filtered;
}

// Pages are newest first. A completed backfill only needs to catch up the
// gap since the previous count. Page one is already in the main response.
export function archivePages(archive, savedTotal = 0) {
  if (!archive) return [];
  const { total, size } = archive;
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    !Number.isSafeInteger(size) ||
    size <= 0
  )
    return [];
  const missing = total < savedTotal ? total : total - savedTotal;
  const last = Math.ceil(missing / size);
  return Array.from({ length: Math.max(0, last - 1) }, (_, i) => i + 2);
}

export function standings(roster) {
  const recent = roster.map((p, index) =>
    stats({ ...p, index, games: p.games.slice(0, 20) }),
  );
  return podiumGroups(recent);
}
export function podiumGroups(recent) {
  const podium = (eligible, score, label) =>
    recent
      .filter(eligible)
      .sort(
        (x, y) =>
          score(y) - score(x) ||
          y.n - x.n ||
          x.avg - y.avg ||
          x.id.localeCompare(y.id),
      )
      .slice(0, 3)
      .map((p, _, group) => {
        const tied = group.filter(
          (other) => other !== p && score(other) === score(p),
        );
        const equalGames = tied.filter((other) => other.n === p.n);
        const tiebreak = !tied.length
          ? ""
          : !equalGames.length
            ? p.n + " games"
            : equalGames.some((other) => other.avg === p.avg)
              ? "Riot ID"
              : p.avg.toFixed(2) + " avg";
        return { id: p.id, index: p.index, label: label(p), tiebreak };
      });
  return [
    podium(
      (p) => Number.isFinite(p.rating?.score),
      (p) => p.rating.score,
      (p) => p.rating.label,
    ),
    podium(
      (p) => p.n > 0,
      (p) => p.values[9],
      (p) =>
        p.games.filter((g) => g.placement <= 4).length + "/" + p.n + " top 4",
    ),
    podium(
      (p) => p.builds.length > 0,
      (p) => p.builds.length,
      (p) => p.builds.length + (p.builds.length === 1 ? " comp" : " comps"),
    ),
  ];
}
