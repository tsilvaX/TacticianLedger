import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { rank, unitData } from "./guide-source.js";
import { guideResponse } from "./api/guide.js";
import { catalog as known } from "./catalog.js";
import {
  average,
  builds,
  coreUnits,
  lineup,
  matchItems,
  recommendations,
  removedItems,
} from "./guide-core.js";

const { catalog, ...saved } = JSON.parse(
  gunzipSync(readFileSync(new URL("guide-seed.json.gz", import.meta.url))),
);
test("all published board positions, gear and champion snapshots resolve on one patch", () => {
  assert.ok(catalog.comps.length > 15);
  const keys = Object.keys(catalog.items).filter(
    (id) => catalog.items[id].tier,
  );
  for (const c of catalog.comps) {
    assert.equal(c.board.length, new Set(c.board.map((p) => p.hex)).size);
    assert.ok(coreUnits(catalog, c).length);
    assert.equal(recommendations(catalog, c, saved, keys).length, keys.length);
    const ids = lineup(catalog, c).map((p) => p.id);
    assert.equal(ids.length, new Set(ids).size);
    for (const p of c.board) {
      assert.ok(p.hex >= 0 && p.hex < 28 && Number.isInteger(p.hex));
      assert.ok(p.gear.every((k) => catalog.items[k]));
      if (!catalog.units[p.id].cost) continue;
      assert.ok(known.champions[p.id]);
      assert.equal(saved[p.id].unit, p.id);
      assert.equal(saved[p.id].patch, catalog.patch);
    }
  }
  for (const unit of Object.values(saved)) {
    for (const [keys, n, sum, top] of unit.trios) {
      assert.equal(keys.length, 3);
      assert.ok(keys.every((k) => catalog.items[k]));
      assert.ok(n > 0 && sum >= n && sum <= 8 * n && top <= n);
    }
  }
});

const id = "DA_Yuumi19",
  key = "DA_Artifact_Manazane",
  player = { id, gear: ["buff", "jg", "flail"] };
const patch = "19.2b";
const base = { patch: "19.2", b_patch_version: "b" };
const raw = {
  unit: id,
  tft_set: "TFTSet19",
  updated: 1798675276994,
  resolved_patch: base,
  queue_id: 1100,
  num_items: 3,
  filter_adjustment: { rank_filter: rank, override_applied: false },
  item_games: [base],
  build_games: [base],
  items: [
    { itemName: key + "-1", places: [0, 1, 0, 2, 0, 0, 0, 1] },
    { itemName: key + "-2", places: [3, 0, 0, 0, 0, 0, 0, 0] },
  ],
  builds: [
    {
      buildNames: key + "|jg|flail",
      places: [2, 0, 0, 1, 1, 0, 0, 0],
      total: 4,
    },
  ],
};
test("MetaTFT histograms give exact weighted placement and top-four counts, without duplicate copies", () => {
  const result = unitData(id, raw);
  assert.deepEqual(result.singles[key], [4, 18, 3]);
  assert.equal(average(result.singles[key]), 4.5);
  assert.deepEqual(result.trios, [[[key, "jg", "flail"], 4, 11, 3]]);
});
test("malformed, mixed patch, adjusted rank and off-queue observations are rejected", () => {
  for (const changes of [
    { queue_id: 1160 },
    { unit: "other" },
    { num_items: 2 },
    { tft_set: "TFTSet18" },
    { build_games: [{ ...base, b_patch_version: "a" }] },
    { filter_adjustment: { ...raw.filter_adjustment, override_applied: true } },
    { builds: [{ ...raw.builds[0], total: 8 }] },
    { items: [{ itemName: key + "-1", places: [1, 1] }] },
  ]) {
    assert.throws(() => unitData(id, { ...raw, ...changes }));
  }
});
test("guide endpoint rejects unlisted champions and duplicate or arbitrary queries", async () => {
  for (const q of [
    "unit=FAKE",
    "unit=constructor",
    "unit=" + id + "&unit=" + id,
    "comp=abc",
  ]) {
    assert.equal((await guideResponse(new URLSearchParams(q))).status, 400);
  }
});
const craft = { type: "craftables" };
const fixture = {
  patch,
  items: {
    [key]: { name: "Manazane", type: "ornns", holders: [id], tier: "B" },
    fish: { name: "Fishbones", type: "ornns", holders: [], tier: "S" },
    blade: { name: "Gambler’s Blade", type: "ornns", tier: "A", holders: [] },
    buff: craft,
    jg: craft,
    flail: craft,
    staff: craft,
  },
  units: {
    [id]: { cost: 4, preferred: [] },
    other: { cost: 4, preferred: [] },
  },
};
const comp = {
  carry: id,
  board: [player, { id: "other", gear: ["jg", "buff"] }],
  alternatives: { other: ["blade"] },
};
const stats = {
  unit: id,
  patch,
  singles: { fish: [100, 300, 65], [key]: [450, 1900, 250] },
  trios: [
    [[key, "jg", "staff"], 500, 1800, 251],
    [[key, "jg", "flail"], 150, 600, 75],
    [[key, "jg", "buff"], 6, 6, 6],
    [[key, "fish", "flail"], 300, 700, 230],
    [["buff", "jg", "flail"], 1110, 4500, 690],
  ],
};
test("match a guide or champion before an unendorsed S-tier item and allow a locked holder", () => {
  const choices = ["fish", key, "blade"];
  assert.deepEqual(
    recommendations(fixture, comp, { [id]: stats }, choices).map((x) => [
      x.key,
      x.id,
      x.fit,
    ]),
    [
      ["blade", "other", "Guide"],
      [key, id, "Academy"],
      ["fish", id, "Stats"],
    ],
  );
  const locked = recommendations(fixture, comp, { [id]: stats }, choices, id);
  assert.ok(locked.every((x) => x.id === id));
  assert.equal(locked[0].key, key);
  assert.deepEqual(matchItems(fixture.items, choices, "gambler's blade"), [
    "blade",
  ]);
});
test("show real trios with the required item, exact swap, sample and partner filters", () => {
  const rows = (options) => builds(fixture, stats, player, key, options);
  assert.equal(rows().length, 2);
  assert.deepEqual(rows()[0].out, ["buff", "flail"]);
  assert.deepEqual(rows({ sort: "keep" })[0].out, ["buff"]);
  assert.equal(rows({ min: 1 })[0].row[0], 6);
  assert.equal(rows({ all: true })[0].row[0], 300);
  assert.equal(rows({ all: true, sort: "games" })[0].row[0], 500);
  assert.deepEqual(builds(fixture, stats, player, "")[0].out, []);
  assert.deepEqual(
    removedItems(["jg", "jg", "flail"], ["jg", "flail", "mana"]),
    ["jg"],
  );
  assert.deepEqual(
    builds(fixture, { ...stats, patch: "19.1" }, player, key),
    [],
  );
  assert.deepEqual(builds(fixture, undefined, player, key), []);
});
