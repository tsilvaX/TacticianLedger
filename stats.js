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
    "Fastest Alt+F4",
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
    "The Undertaker",
    "Most knockouts per game",
    "ghost",
    (g) => g.players_eliminated,
  ],
  [
    "Always the Bridesmaid",
    "Highest second-place rate",
    "medal",
    (g) => g.placement === 2,
  ],
  ["XP Enjoyer", "Highest average level", "trending-up", (g) => g.level],
  ["Bubble Boy", "Highest fifth-place rate", "frown", (g) => g.placement === 5],
  ["Plot Armor", "Highest top-four rate", "shield", (g) => g.placement <= 4],
];
export function stats(p) {
  const n = p.games.length;
  const mean = (fn) => p.games.reduce((a, g) => a + Number(fn(g)), 0) / n;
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
  return [
    "PoroCEO",
    "MilkTea",
    "RatKing",
    "BingBong",
    "GigaChad",
    "SoftInt",
    "Mortdogged",
    "TaxEvader",
  ].map((id, i) => ({
    id: id + "#LOL",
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
        gold_left: ((j * 7 + i) % 13) + (i === 3 ? 29 : 0),
        total_damage_to_players: 91 - r * 8 + (i === 2 ? 40 : 0),
        players_eliminated: r === 8 ? 0 : (j + i) % 3,
        units: [
          {
            character_id: ["Ahri", "Garen", "Jinx", "Zed"][(i + j) % 4],
            tier: i === 1 || j % 5 === 0 ? 3 : 2,
          },
        ],
        traits: [],
      };
    }),
  }));
}
