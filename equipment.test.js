import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { itemTypes } from "./item-groups.js";
import {
  boardTrios,
  reviewRows,
  items,
  equipmentIndex,
  equipmentRows,
  referenceLoader,
  referenceResult,
  wearers,
  wore,
} from "./equipment.js";
import { filters, matchFilter } from "./history.js";
import { dashboardPath, decodeRoute } from "./routes.js";
import snap from "./snapshot.json" with { type: "json" };
import { championId } from "./titles.js";

test("item groups match Academy even for ambiguously named items and emblems omitted by Data Dragon", () => {
  const { catalog } = JSON.parse(
    gunzipSync(readFileSync(new URL("guide-seed.json.gz", import.meta.url))),
  );
  for (const [key, item] of Object.entries(catalog.items)) {
    assert.ok(items[key]?.[0], key);
    assert.equal(
      itemTypes[key],
      { ornns: "artifacts", radiants: "radiants" }[item.type],
      key,
    );
  }
  assert.equal(itemTypes.DA_RadiantLuckyItemChest, undefined);
});

const jinx = "DA_Jinx19";
const guinsoo = "DA_GuinsoosRageblade";
const blade = "DA_Artifact_GamblersBlade";
const radiant = "DA_GuinsoosRagebladeRadiant";
const equip = (character_id, ...itemNames) => ({
  character_id,
  itemNames,
  items: itemNames.length,
});
const a = {
  id: "One#1",
  games: [
    {
      mid: "same",
      placement: 1,
      units: [
        equip(jinx, guinsoo, guinsoo, blade),
        equip("TFT19_Jinx", guinsoo),
      ],
    },
    {
      mid: "split",
      placement: 8,
      units: [
        equip(jinx, blade),
        equip("DA_Yuumi19", guinsoo),
        equip(jinx, guinsoo, guinsoo),
      ],
    },
    {
      mid: "other",
      placement: 7,
      units: [equip(jinx), equip("DA_Yuumi19", guinsoo)],
    },
    {
      mid: "unknown",
      placement: 5,
      units: [equip(jinx, blade, radiant, "unknown"), equip("Unknown", blade)],
    },
  ],
};
const b = {
  id: "Two#2",
  games: [
    {
      mid: "same",
      placement: 4,
      units: [equip("TFT19_Jinx", blade, guinsoo, guinsoo)],
    },
  ],
};
const rows = equipmentIndex([a, b]);
test("board review counts a duplicated build once and ignores incomplete records", () => {
  const game = {
    ...a.games[0],
    units: [...a.games[0].units, ...b.games[0].units],
  };
  const malformed = {
    ...game,
    units: [
      { ...game.units[0], items: 4 },
      equip(jinx, [guinsoo], guinsoo, blade),
    ],
  };
  const [result] = reviewRows(game, [
    { ...a, games: [game, malformed, ...a.games.slice(1)] },
    b,
  ]);
  assert.equal(boardTrios(game).length, 1);
  assert.equal(boardTrios(malformed).length, 0);
  assert.deepEqual(result.gear, [blade, guinsoo, guinsoo]);
  assert.deepEqual([result.n, result.wins, result.avg], [2, 1, 2.5]);
  for (const other of a.games.slice(1))
    assert.deepEqual(reviewRows(other, [a, b]), []);
});

test("every reviewed trio matches the full squad Item stats totals in board order", () => {
  const players = Object.entries(snap.players).map(([id, games]) => ({
    id,
    games,
  }));
  const index = new Map(
    equipmentIndex(players)
      .filter((r) => r.gear.length === 3)
      .map((r) => [r.key, r]),
  );
  let reviewed = 0;
  for (const game of players.flatMap((p) => p.games)) {
    const expected = boardTrios(game).map((r) => index.get(r.key));
    const actual = reviewRows(game, players);
    assert.deepEqual(actual, expected, game.mid);
    reviewed += actual.length;
  }
  assert.equal(
    reviewed,
    [...index.values()].reduce((sum, r) => sum + r.n, 0),
  );
});
test("one observation per holder on a board, including two players in the same lobby", () => {
  const [r] = equipmentRows(rows, { query: "jinx Guinsoo’s" });
  assert.deepEqual([r.n, r.top, r.wins, r.avg], [3, 2, 1, 13 / 3]);
  assert.equal(r.people.length, 2);
  assert.equal(
    equipmentRows(rows, { scope: a.id, query: "jinx guinsoo", min: 2 })[0].avg,
    4.5,
  );
  assert.equal(equipmentRows(rows, { scope: b.id, min: 2 }).length, 0);
  assert.equal(equipmentRows(rows, { category: "radiants" })[0].n, 1);
  assert.deepEqual(
    equipmentRows(rows, { category: "artifacts" }).map((r) => r.gear),
    [[blade]],
  );
  assert.ok(!wore(a.games[2], r.key));
});
test("related trios require an exact item ID on the selected holder across search and scope changes", () => {
  const filter = { trios: true, contains: { holder: jinx, item: guinsoo } };
  assert.equal(equipmentRows(rows, filter)[0].n, 2);
  assert.equal(equipmentRows(rows, { ...filter, scope: b.id })[0].n, 1);
  assert.equal(
    equipmentRows(rows, { ...filter, query: "bloodthirster" }).length,
    0,
  );
  assert.equal(
    equipmentRows(rows, {
      ...filter,
      contains: { holder: jinx, item: radiant },
    }).length,
    0,
  );
  assert.equal(
    equipmentRows(rows, {
      ...filter,
      contains: { holder: "DA_Yuumi19", item: guinsoo },
    }).length,
    0,
  );
});
test("trios match exact counts in any order and cannot combine copies or unknown slots", () => {
  const results = equipmentRows(rows, { trios: true });
  assert.equal(results.length, 1);
  const row = results[0];
  assert.equal(row.n, 2);
  assert.deepEqual(row.gear, [blade, guinsoo, guinsoo]);
  assert.deepEqual([...wearers(a.games[0], row.key)], [a.games[0].units[0]]);
  assert.equal(
    equipmentRows(rows, { scope: "shared", trios: true, category: "artifacts" })
      .length,
    1,
  );
  assert.equal(
    equipmentRows(rows, { trios: true, category: "radiants" }).length,
    0,
  );
  const check = matchFilter(
    { ...filters(), focus: { gear: row.key } },
    new Set(),
  );
  const selected = a.games.filter((game) =>
    check({ mid: game.mid, entries: [{ game, player: a }] }),
  );
  assert.deepEqual(selected, [a.games[0]]);
});
test("every player and matching board behind item results has the exact holder and items", () => {
  const players = Object.entries(snap.players).map(([id, games]) => ({
    id,
    games,
  }));
  const data = equipmentIndex(players);
  for (const trios of [false, true]) {
    const list = equipmentRows(data, { trios });
    assert(list.length > 50);
    for (const r of list) {
      const boards = r.people.flatMap((p) => p.hits);
      assert.equal(r.n, boards.length);
      assert.equal(r.top, boards.filter((g) => g.placement <= 4).length);
      for (const p of r.people) {
        assert.equal(p.n, new Set(p.hits.map((g) => g.mid)).size);
        for (const game of p.hits)
          assert(
            game.units.some(
              (u) =>
                championId(u.character_id) === r.holder &&
                (trios
                  ? [...(u.itemNames ?? [])].sort().join("|") ===
                    r.gear.join("|")
                  : u.itemNames?.includes(r.gear[0])),
            ),
          );
      }
    }
  }
});
test("the item stats URL restores the game window without local player names or searches", () => {
  const path = dashboardPath({
    page: 2,
    titleView: "Item stats",
    count: 0,
    queue: 1100,
  });
  assert.equal(path, "/?view=awards&list=items&queue=ranked&games=0");
  assert.equal(decodeRoute(path.slice(1)).titleView, "Item stats");
});

const sample = {
  unit: jinx,
  patch: "19.2b",
  updated: 1798708943341,
  singles: { [guinsoo]: [99, 396, 55] },
  trios: [
    [[blade, guinsoo, guinsoo], 10, 35, 7],
    [[guinsoo, radiant, blade], 15, 60, 8],
  ],
};
const trio = { holder: jinx, gear: [guinsoo, blade, guinsoo] };
const single = { holder: jinx, gear: [guinsoo] };
test("reference keeps the exact three-item multiset separate from single and absent samples", () => {
  const result = referenceResult(sample, trio);
  assert.equal(result.n, 10);
  assert.equal(result.avg, 3.5);
  assert.equal(result.top, 7);
  assert.equal(result.wins, undefined);
  assert.equal(
    referenceResult({ ...sample, trios: [[trio.gear, 10, 35, 7, 2]] }, trio)
      .wins,
    2,
  );
  assert.throws(() =>
    referenceResult({ ...sample, trios: [[trio.gear, 10, 35, 7, 8]] }, trio),
  );
  assert.equal(referenceResult(sample, single).n, 99);
  assert.equal(
    referenceResult(sample, { holder: jinx, gear: [blade, blade, guinsoo] }).n,
    undefined,
  );
  assert.throws(() =>
    referenceResult(
      { ...sample, trios: [...sample.trios, [trio.gear, 10, 35, 7]] },
      trio,
    ),
  );
  assert.throws(() =>
    referenceResult({ ...sample, trios: [[trio.gear, 1, 5, 1]] }, trio),
  );
  assert.throws(() => referenceResult({ ...sample, patch: "18.3" }, single));
  assert.throws(() =>
    referenceResult({ ...sample, unit: "DA_Yuumi19" }, single),
  );
});

test("reference coalesces simultaneous lookups by champion and permits retry after failure", async () => {
  let calls = 0;
  const reference = referenceLoader(async (url) => {
    calls++;
    assert.equal(url, "/api/guide?unit=" + jinx);
    return { ok: calls !== 1, json: async () => sample };
  });
  assert.equal(calls, 0);
  await assert.rejects(reference(single));
  const [a, b] = await Promise.all([reference(single), reference(trio)]);
  assert.equal(a.n, 99);
  assert.equal(b.n, 10);
  assert.equal((await reference(single)).n, 99);
  assert.equal(calls, 2);
});

test("all tracked item references use exact source counts, without combining match populations", () => {
  const { catalog, ...stats } = JSON.parse(
    gunzipSync(readFileSync(new URL("guide-seed.json.gz", import.meta.url))),
  );
  const players = Object.entries(snap.players).map(([id, games]) => ({
    id,
    games,
  }));
  const index = equipmentIndex(players);
  let matches = 0;
  for (const row of index) {
    const raw = stats[row.holder];
    if (!raw) continue;
    const ref = referenceResult(raw, row);
    const expected =
      row.gear.length === 1
        ? raw.singles[row.gear[0]]
        : raw.trios
            .find(
              ([keys]) =>
                JSON.stringify([...keys].sort()) === JSON.stringify(row.gear),
            )
            ?.slice(1);
    assert.equal(ref.n, expected?.[0]);
    assert.equal(ref.patch, catalog.patch);
    if (expected) {
      assert.equal(ref.top, expected[2]);
      assert.equal(ref.avg, expected[1] / expected[0]);
      matches++;
    }
  }
  assert(matches > 100);
});
