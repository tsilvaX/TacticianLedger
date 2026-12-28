export const squad = [
  "Thorns#ESP",
  "HomelessSlayer94#142",
  "kotoris kitten#6874",
  "kotooriiii#4236",
];

// Preserve existing imports, additions and removals after the one-time roster update.
export function seedRoster(saved, migrated) {
  if (migrated) return saved;
  const byId = new Map(saved.map((p) => [p.id.toLowerCase(), p]));
  byId.delete("mini wo0t#esp1");
  const initial = squad.map((id) => {
    const player = byId.get(id.toLowerCase());
    byId.delete(id.toLowerCase());
    return player ? { ...player, id } : { id, region: "americas", games: [] };
  });
  return [...initial, ...byId.values()];
}

export const awards = [
  [
    "Main Character",
    "Highest first-place rate",
    "crown",
    (g) => g.placement === 1,
  ],
  ["Trust Fund Baby", "Most gold left on average", "coins", (g) => g.gold_left],
  [
    "Lobby Bully",
    "Most damage per game",
    "swords",
    (g) => g.total_damage_to_players,
  ],
  [
    "Airport Speedrun",
    "Highest eighth-place rate",
    "skull",
    (g) => g.placement === 8,
  ],
  [
    "Pokémon Trainer",
    "Most three-stars per game",
    "star",
    (g) => g.units.filter((u) => u.tier === 3).length,
  ],
  [
    "Lobby Cleaner",
    "Most knockouts per game",
    "ghost",
    (g) => g.players_eliminated,
  ],
  [
    "First Loser",
    "Highest second-place rate",
    "medal",
    (g) => g.placement === 2,
  ],
  ["Fast 9 Merchant", "Highest average level", "trending-up", (g) => g.level],
  ["Top 4n’t", "Highest fifth-place rate", "frown", (g) => g.placement === 5],
  ["Plot Armor", "Highest top-four rate", "shield", (g) => g.placement <= 4],
  [
    "Died Rich",
    "Highest rate of bot fours with 30+ gold",
    "wallet",
    (g) => g.placement > 4 && g.gold_left >= 30,
  ],
  [
    "Cardio",
    "Highest rate of top fours with no KOs",
    "footprints",
    (g) => g.placement <= 4 && g.players_eliminated === 0,
  ],
  [
    "Just One More",
    "Highest rate of bot fours with a three-star",
    "dices",
    (g) => g.placement > 4 && g.units.some((u) => u.tier === 3),
  ],
  [
    "Paid Actor",
    "Highest rate of bot fours with 60+ damage",
    "drama",
    (g) => g.placement > 4 && g.total_damage_to_players >= 60,
  ],
  [
    "Win Con",
    "Highest rate of wins with zero gold",
    "banknote",
    (g) => g.placement === 1 && g.gold_left === 0,
  ],
];
export function stats(p) {
  const n = p.games.length;
  const mean = (fn) =>
    n ? p.games.reduce((a, g) => a + Number(fn(g)), 0) / n : 0;
  let streak = 0,
    best = 0;
  for (const g of p.games)
    best = Math.max(best, (streak = g.placement <= 4 ? streak + 1 : 0));
  return {
    ...p,
    n,
    best,
    avg: mean((g) => g.placement),
    values: awards.map((a) => mean(a[3])),
    tag: null,
  };
}
export function leaders(players) {
  return awards.map((a, i) => {
    const max = Math.max(...players.map((p) => p.values[i]));
    const winners = players.filter((p) => max > 0 && p.values[i] === max);
    for (const p of winners) p.tag ??= i;
    return winners;
  });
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
  return squad.map((id, i) => ({
    id,
    games: Array.from({ length: 20 }, (_, j) => {
      const r =
        (([0, 1, 3, 2, 0, 5, 1, 6, 2, 4, 3, 0, 1, 5, 2, 7, 0, 4, 1, 3][j] +
          i * [1, 7, 3, 5, 1][j % 5]) %
          8) +
        1;
      return {
        mid: "Game " + (20 - j),
        queue: j % 4 ? 1100 : 1090,
        placement: r,
        level: r < 5 ? 9 : 8,
        gold_left:
          i === 3 && j % 3 === 0
            ? 52 - j
            : ((j * 7 + i) % 13) + (i === 3 ? 12 : 0),
        total_damage_to_players: 91 - r * 8 + (i === 2 ? 40 : 0),
        players_eliminated: r === 8 ? 0 : (j + i) % 3,
        units: [
          {
            character_id: ["Ahri", "Garen", "Jinx", "Zed"][(i + j) % 4],
            tier: (i === 1 && j % 2 === 0) || j % 5 === 0 ? 3 : 2,
          },
        ],
        traits: [],
      };
    }),
  }));
}
export function sharedGames(players) {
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
    .filter((m) => m.entries.length >= 2)
    .sort((x, y) => (y.time ?? 0) - (x.time ?? 0))
    .map((m) => ({
      ...m,
      entries: m.entries.sort((x, y) => x.game.placement - y.game.placement),
    }));
}
export function receipt({ entries }) {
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
    ({ game: g }) => g.placement === 4 && !g.players_eliminated,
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
