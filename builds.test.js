import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "./catalog.js";
import { compRows } from "./builds.js";
import { stats } from "./stats.js";
import snap from "./snapshot.json" with { type: "json" };

const [first, second] = catalog.comps;
const games = (places) =>
  places.map((placement, i) => ({ placement, mid: "game" + i }));
const crew = [
  {
    id: "A#1",
    builds: [
      { key: first, hits: games([1, 2, 3, 4]) },
      { key: second, hits: games([2]) },
    ],
  },
  { id: "B#2", builds: [{ key: first, hits: games([8]) }] },
];
test("squad comp summaries weight each final board and preserve exact player breakdowns", () => {
  const rows = compRows(crew);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].comp, first);
  assert.equal(rows[0].avg, 18 / 5);
  assert.deepEqual([rows[0].n, rows[0].top, rows[0].wins], [5, 4, 1]);
  assert.equal(rows[0].people[0].hits, crew[0].builds[0].hits);
  assert.equal(compRows(crew, { scope: "shared" }).length, 1);
  assert.equal(compRows(crew, { scope: "B#2" })[0].top, 0);
  assert.equal(compRows(crew, { min: 6 }).length, 0);
  assert.equal(compRows(crew, { sort: "top" })[0].comp, second);
  assert.equal(compRows(crew, { sort: "avg" })[0].comp, second);
});
test("comp search combines champions and build names, and unplayed guides have no stats", () => {
  const list = compRows([], { scope: "guides", sort: "tier" });
  assert.deepEqual(
    list.map((r) => r.comp),
    catalog.comps.filter((c) => c.listed),
  );
  assert(list.every((r) => r.avg === null && r.n === 0));
  const target = list[0].comp;
  const query = catalog.champions[target.carry].name + " " + target.name;
  assert(
    compRows([], { scope: "guides", query }).some((r) => r.comp === target),
  );
  assert.equal(compRows(crew, { query: "unrecognizedsearch" }).length, 0);
});
test("all library games reconcile to recognized final boards in the tracked roster", () => {
  const players = Object.entries(snap.players).map(([id, games]) =>
    stats({ id, games }),
  );
  const rows = compRows(players);
  const recognized = players.flatMap((p) => p.games.filter((g) => g.comp));
  assert.equal(
    rows.reduce((n, r) => n + r.n, 0),
    recognized.length,
  );
  for (const r of rows)
    for (const p of r.people) {
      assert.equal(p.player.builds[p.slot].key, r.comp);
      assert(
        p.hits.every((g) => g.comp === r.comp && p.player.games.includes(g)),
      );
    }
});
