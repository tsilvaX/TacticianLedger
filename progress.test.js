import assert from "node:assert/strict";
import test from "node:test";
import { race, runStats, runs, sinceMark, splits } from "./progress.js";

const game = (mid, time, placement, queue = 1100) => ({
  mid,
  time: time * 60000,
  endedAt: (time + 30) * 60000,
  placement,
  queue,
});
const matches = [
  game("d", 280, 7),
  game("c", 251, 1),
  game("b", 130, 6, 1090),
  game("a", 10, 2),
];
test("runs count breaks from match end, include normals, and retain newest-first history", () => {
  const grouped = runs(matches);
  assert.deepEqual(
    grouped.map((r) => r.id),
    ["c", "a"],
  );
  assert.deepEqual(
    grouped.map((r) => r.games.map((g) => g.mid)),
    [
      ["d", "c"],
      ["b", "a"],
    ],
  );
  assert.equal(grouped[0].end, matches[0].endedAt);
  assert.deepEqual(
    matches.map((g) => g.mid),
    ["d", "c", "b", "a"],
  );
});
test("session peak follows ranked game order and requires complete readings", () => {
  const lp = new Map([
    ["a", 33],
    ["c", 45],
    ["d", -40],
  ]);
  const total = runStats(matches, lp);
  assert.equal(total.high, 78);
  assert.equal(total.net, 38);
  assert.equal(total.top, 2);
  lp.delete("a");
  const partial = runStats(matches, lp);
  assert.equal(partial.net, null);
  assert.equal(partial.high, null);
  assert.equal(partial.measured, 2);
  assert.equal(runStats([matches[2]], lp).net, null);
  assert.equal(runStats([matches[0]], lp).high, 0);
});
test("friend splits count a shared lobby once and per opponent", () => {
  const p = { index: 0, games: matches, id: "A" };
  const { pairs, withFriends, without } = splits(p, [
    p,
    { id: "B", games: [game("c", 251, 2), game("d", 280, 6)] },
    { id: "C", games: [game("c", 251, 5)] },
  ]);
  assert.equal(withFriends.length, 2);
  assert.deepEqual(without, matches.slice(2));
  assert.deepEqual(
    pairs.map(({ ahead, behind }) => [ahead, behind]),
    [
      [1, 1],
      [1, 0],
    ],
  );
});
test("race crosses division and Master boundaries without fabricating GM cutoffs", () => {
  const rated = (score) => ({ rating: { score } });
  const near = rated(2150),
    far = rated(2514);
  assert.deepEqual(race(rated(1998), [far, {}, near]), {
    next: near,
    gap: 152,
    division: "Emerald IV",
    needed: 2,
  });
  assert.equal(race(rated(2799), []).division, "Master");
  assert.equal(race(rated(2800), []).division, undefined);
  assert.deepEqual(race({}, [far]), {});
});
test("a checkpoint only counts newer matches, with no fallback when the boundary is missing", () => {
  assert.deepEqual(sinceMark(matches, "c"), matches.slice(0, 1));
  assert.deepEqual(
    sinceMark(matches.concat(game("z", 1, 2)), "c"),
    matches.slice(0, 1),
  );
  assert.equal(sinceMark(matches, "expired"), null);
});
