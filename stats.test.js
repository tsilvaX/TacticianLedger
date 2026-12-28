import { test } from "node:test";
import assert from "node:assert/strict";
import {
  stats,
  leaders,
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
test("ties share awards and zero scores go unclaimed", () => {
  const wins = leaders([player([1]), player([1])]);
  assert.equal(wins[0].length, 2);
  assert.equal(wins[1].length, 0);
});
test("sample lobbies have unique placements", () =>
  demo()[0].games.forEach((_, i) =>
    assert.equal(new Set(demo().map((p) => p.games[i].placement)).size, squad.length),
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
