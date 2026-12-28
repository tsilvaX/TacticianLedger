import { test } from "node:test";
import assert from "node:assert/strict";
import { stats, leaders, versus, demo } from "./stats.js";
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
    assert.equal(new Set(demo().map((p) => p.games[i].placement)).size, 8),
  ));
