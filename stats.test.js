import { assignTitles, board } from "./titles.js";
import { publicMatches } from "./public-games.js";
import snapshot from "./snapshot.json" with { type: "json" };
import { catalog } from "./catalog.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  stats,
  awards,
  versus,
  demo,
  squad,
  seedRoster,
  sharedGames,
  receipt,
} from "./stats.js";
const player = (places) =>
  stats({
    games: places.map((placement, mid) => ({
      placement,
      mid,
      units: [],
      gold_left: 0,
      players_eliminated: 0,
      level: 8,
      total_damage_to_players: 0,
    })),
  });
test("streak, average, top four and eighths", () => {
  const p = player([1, 4, 5, 8]);
  assert.deepEqual(
    [p.avg, p.best, p.values[9], p.values[3]],
    [4.5, 2, 0.5, 0.25],
  );
});
test("shared matches only", () =>
  assert.deepEqual(versus(player([1, 2, 3]), player([4, 1])), [1, 1]));
test("multiple shared titles, one holder per exclusive, no awards for empty categories", () => {
  const players = ["B", "A"].map((id) => ({ ...player([1, 1, 4]), id }));
  const groups = assignTitles(players, awards);
  assert.equal(
    groups.shared.find((t) => t.name === "Main Character").holders.length,
    2,
  );
  assert.ok(players.every((p) => p.titles.length >= 2));
  assert.equal(
    groups.exclusive.find((t) => t.name === "LP Landlord").holders[0].id,
    "A",
  );
  assert.equal(
    groups.exclusive.find((t) => t.name === "Alt + F8").holders.length,
    0,
  );
  players[0].games[0].time = 500;
  assert.equal(
    assignTitles(players, awards).exclusive.find(
      (t) => t.name === "LP Landlord",
    ).holders[0].id,
    "B",
  );
  assert.equal(
    players[1].titles.filter((t) => t.name === "LP Landlord").length,
    0,
  );
});
test("sample lobbies have unique placements", () =>
  demo()[0].games.forEach((_, i) =>
    assert.equal(
      new Set(demo().map((p) => p.games[i].placement)).size,
      squad.length,
    ),
  ));
test("roster migration preserves games and doesn't transfer Mini's games", () => {
  const existing = [
    { id: "Mini Wo0t#ESP1", games: [1] },
    { id: "thorns#esp", games: [2] },
    { id: "Other#NA1", games: [] },
  ];
  const roster = seedRoster(existing, false);
  assert.deepEqual(
    roster.map((p) => p.id),
    [...squad, "Other#NA1"],
  );
  assert.deepEqual(roster[0].games, [2]);
  assert.deepEqual(seedRoster(roster.slice(1), true), roster.slice(1));
  assert.deepEqual(
    demo().map((p) => p.id),
    squad,
  );
});
test("match receipts filter solo games and sort players by placement", () => {
  const players = [
    {
      id: "A#TAG",
      games: [
        { mid: 1, time: 10, placement: 7, gold_left: 35 },
        { mid: 2, time: 15, placement: 1 },
        { mid: 3, time: 20, placement: 5 },
      ],
    },
    {
      id: "B#TAG",
      games: [
        { mid: 1, time: 10, placement: 2 },
        { mid: 3, time: 20, placement: 4, players_eliminated: 1 },
      ],
    },
  ];
  const games = sharedGames(players);
  assert.deepEqual(
    games.map((g) => g.mid),
    [3, 1],
  );
  assert.equal(receipt(games[0]), "B took A’s top 4.");
  assert.equal(receipt(games[1]), "A saved 35g for next game.");
});
test("conditional titles use all selected games as the denominator", () => {
  const p = player([1, 4, 5, 7]);
  Object.assign(p.games[2], {
    gold_left: 30,
    total_damage_to_players: 60,
    units: [{ tier: 3 }],
  });
  assert.deepEqual(stats(p).values.slice(10), [0.25, 0.5, 0.25, 0.25, 0.25]);
});
test("three players can share a reroll unit and Draven build", () => {
  const guide = catalog.comps.find((c) => c.slug === "set-19-draven-kaisa");
  const units = guide.units.map((character_id) => ({
    character_id,
    tier: guide.core.includes(character_id) ? 3 : 2,
    items: guide.core.includes(character_id) ? 3 : 0,
  }));
  const list = squad.map((id, i) =>
    stats({
      id,
      games: [1, 2, 3, 4, 5].map((placement, j) => ({
        placement,
        units: i === 3 || j > 2 ? [] : units,
        traits: [],
        gold_left: 0,
        level: 8,
      })),
    }),
  );
  const groups = assignTitles(list, awards);
  for (const name of [
    "Draven Reroll",
    "Draven Kai'Sa OTP",
    "Reroll Addict",
    "Draven Merchant",
  ])
    assert.equal(groups.shared.find((t) => t.name === name).holders.length, 3);
  assert.ok(groups.exclusive.every((t) => t.holders.length <= 1));
  assert.equal(board({ units: units.slice(0, 2) }).comp, null);
});
test("no participation titles for unplayed accounts or one-game samples", () => {
  const list = [
    { ...player([]), id: "empty" },
    { ...player([1]), id: "first" },
  ];
  assignTitles(list, awards);
  assert.ok(list.every((p) => p.titles.length === 0));
});
test("public provider filters sets, strips identifiers and ignores placeholder KOs", () => {
  const sample = {
    id: "NA1_111",
    queueId: 1100,
    set: 19,
    startedAt: 1,
    placement: 4,
    level: 8,
    goldLeft: 0,
    puuid: "hidden",
    damage: 0,
    playersEliminated: 0,
    units: [{ key: "DA_Draven19", star: 3, items: [] }],
    traits: [],
  };
  const data = JSON.stringify({
    matches: [sample, { ...sample, set: 18 }, { ...sample, queueId: 1230 }],
  });
  const html =
    "<script>self.__next_f.push(" + JSON.stringify([1, data]) + ")</script>";
  const games = publicMatches(html);
  assert.equal(games.length, 1);
  assert.ok(!JSON.stringify(games).includes("hidden"));
  assert.equal(stats({ games }).values[11], null);
});
test("verified snapshot contains only Set 19 standard games", () => {
  for (const games of Object.values(snapshot.players)) {
    assert.equal(new Set(games.map((g) => g.mid)).size, games.length);
    for (const game of games) {
      assert.ok([1090, 1100].includes(game.queue) && game.set === 19);
      assert.ok(!("puuid" in game));
    }
  }
});
