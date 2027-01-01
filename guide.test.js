import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { rank, unitData } from "./guide-source.js";
import { guideResponse } from "./api/guide.js";
import { catalog as known } from "./catalog.js";
import {
  average,
  sharedOffer,
  offerPath,
  artifactMatches,
  builds,
  compareTrios,
  holderGrid,
  guideSwaps,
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
  assert.deepEqual(result.singles[key], [4, 18, 3, 0]);
  assert.equal(average(result.singles[key]), 4.5);
  assert.deepEqual(result.trios, [[[key, "jg", "flail"], 4, 11, 3, 2]]);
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
test("one-slot swaps use published exact guide trios and respect locks and game minimums", () => {
  const [guide, buff, jg, flail] = guideSwaps(fixture, stats, player, key);
  assert.deepEqual(guide.row, [1110, 4500, 690]);
  assert.equal(buff.out, "buff");
  assert.deepEqual(buff.keep, ["jg", "flail"]);
  assert.deepEqual(buff.row, [150, 600, 75]);
  assert.equal(buff.blocked, undefined);
  assert.equal(jg.row, undefined);
  assert.equal(flail.blocked, "sample");
  assert.equal(
    guideSwaps(fixture, stats, player, key, { min: 1 })[3].blocked,
    undefined,
  );
  assert.equal(
    guideSwaps(fixture, stats, player, key, { locked: ["buff"] })[1].blocked,
    "locked",
  );
  for (const wrong of [
    undefined,
    { ...stats, unit: "wrong" },
    { ...stats, patch: "19.1" },
  ])
    assert.deepEqual(guideSwaps(fixture, wrong, player, key), []);
  assert.deepEqual(guideSwaps(fixture, stats, player, ""), []);
  assert.deepEqual(guideSwaps(fixture, stats, player, "jg"), []);
  assert.deepEqual(
    guideSwaps(fixture, stats, { id, gear: ["jg", "buff"] }, key),
    [],
  );
});
test("guide swaps count duplicate items once per unique replacement, never combine ambiguous samples", () => {
  const two = { id, gear: ["jg", "jg", "buff"] };
  const data = {
    ...stats,
    trios: [...stats.trios, [["jg", key, "jg"], 111, 315, 89]],
  };
  const rows = guideSwaps(fixture, data, two, key, { locked: ["jg", "jg"] });
  assert.equal(rows.length, 3);
  assert.equal(rows[1].blocked, "locked");
  assert.deepEqual(rows[2].keep, ["jg", "jg"]);
  assert.deepEqual(rows[2].row, [111, 315, 89]);
  data.trios.push([[key, "jg", "jg"], 150, 450, 90]);
  assert.equal(guideSwaps(fixture, data, two, key)[2].row, null);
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
test("offer comparison preserves order and uses only published trios for each holder", () => {
  const data = { [id]: stats };
  const ranked = recommendations(fixture, comp, data, ["fish", key, "blade"]);
  const rows = compareTrios(fixture, comp, data, ranked, "");
  assert.deepEqual(
    rows.map((r) => r.key),
    ["blade", key, "fish"],
  );
  assert.equal(rows[0].reason, "data");
  assert.equal(rows[0].player.id, "other");
  assert.deepEqual(rows[1].best.gear, [key, "jg", "staff"]);
  assert.equal(rows[1].total, 2);
  assert.equal(average(rows[1].best.row), 3.6);
  assert.equal(rows[2].reason, "partners");
  const all = compareTrios(fixture, comp, data, ranked, id, { all: true });
  assert.equal(all[0].reason, "missing");
  assert.equal(all[2].best.row[0], 300);
  assert.ok(all.every((r) => r.player.id === id));
  const stale = { [id]: { ...stats, patch: "19.1" } };
  assert.ok(
    compareTrios(fixture, comp, stale, ranked, id).every(
      (r) => r.reason === "data",
    ),
  );
  assert.equal(
    compareTrios(fixture, comp, data, [{ key, id, fit: "" }], "")[0].reason,
    "holder",
  );
});
test("comparison and drill-down agree on crafted locks, sample sizes and fewest swaps", () => {
  const data = { [id]: stats };
  const ranked = recommendations(fixture, comp, data, [key]);
  const choice = (settings) =>
    compareTrios(fixture, comp, data, ranked, id, settings)[0];
  const locked = ["jg", "buff"];
  assert.equal(choice({ locked }).reason, "sample");
  assert.equal(choice({ locked: ["buff", "buff"] }).reason, "locks");
  assert.equal(choice({ locked, min: 1 }).best.row[0], 6);
  assert.deepEqual(choice({ sort: "keep" }).best.out, ["buff"]);
  for (const settings of [
    { sort: "keep" },
    { locked, min: 1 },
    { all: true, sort: "games" },
  ])
    assert.deepEqual(
      choice(settings).best,
      builds(fixture, stats, player, key, settings)[0],
    );
});
test("artifact discovery matches any selected key and excludes incidental units and statistical guesses", () => {
  const item = { type: "ornns", tier: "S", holders: ["main", "utility"] };
  const c = {
    units: Object.fromEntries(
      ["main", "utility", "tank", "alt"].map((k) => [
        k,
        { cost: 3, preferred: [] },
      ]),
    ),
    items: {
      one: item,
      two: { ...item, holders: ["tank"] },
      explicit: { ...item, holders: [], tier: "B" },
      other: { ...item, holders: [] },
      radiant: { ...item, type: "radiants" },
    },
  };
  const board = {
    carry: "main",
    board: [
      { id: "main", gear: ["a", "b"] },
      { id: "utility", gear: ["oneA", "b"] },
      { id: "tank", gear: ["a", "b", "c"] },
      { id: "alt", gear: [] },
    ],
    alternatives: { alt: ["explicit"] },
  };
  assert.deepEqual(
    artifactMatches(c, board, ["one"]).map((x) => x.id),
    ["main"],
  );
  assert.deepEqual(
    artifactMatches(c, board, ["two"]).map((x) => x.id),
    ["tank"],
  );
  assert.deepEqual(
    artifactMatches(c, board, ["other", "radiant", "missing"]),
    [],
  );
  assert.deepEqual(
    artifactMatches(c, board, ["one", "two", "explicit"]).map((x) => [
      x.id,
      x.fit,
    ]),
    [
      ["alt", "Guide"],
      ["main", "Academy"],
      ["tank", "Academy"],
    ],
  );
});

test("every finder match is supported by the Academy comp or item/unit data", () => {
  const keys = Object.keys(catalog.items).filter(
    (key) => catalog.items[key].type === "ornns" && catalog.items[key].tier,
  );
  let n = 0;
  for (const c of catalog.comps) {
    for (const m of artifactMatches(catalog, c, keys)) {
      n++;
      const p = c.board.find((p) => p.id === m.id);
      assert.ok(p);
      assert.equal(m.tier, catalog.items[m.key].tier);
      if (m.fit === "Guide")
        assert.ok(
          p.gear.includes(m.key) || c.alternatives[m.id]?.includes(m.key),
        );
      else {
        assert.equal(m.fit, "Academy");
        assert.ok(p.id === c.carry || p.gear.length === 3);
        assert.ok(
          catalog.units[p.id].preferred.includes(m.key) ||
            catalog.items[m.key].holders.includes(p.id),
        );
      }
    }
  }
  assert.ok(n > 0);
});
test("already-built item locks respect every copy and do not invent unsampled trios", () => {
  const rows = (locked, opts = {}) =>
    builds(fixture, stats, player, key, { locked, ...opts });
  assert.equal(rows(["jg", "staff"]).length, 1);
  assert.deepEqual(rows(["staff"])[0].gear, [key, "jg", "staff"]);
  assert.equal(rows(["jg", "jg"]).length, 0);
  const double = {
    ...stats,
    trios: [...stats.trios, [[key, "jg", "jg"], 115, 459, 55]],
  };
  assert.equal(
    builds(fixture, double, player, key, { locked: ["jg", "jg"] }).length,
    1,
  );
  assert.equal(rows(["buff"]).length, 0);
  assert.equal(rows(["buff"], { min: 1 }).length, 1);
  assert.equal(
    builds(fixture, stats, player, "", { locked: ["jg", "staff"] }).length,
    0,
  );
  assert.equal(
    builds(fixture, stats, player, "", { locked: ["buff", "jg"] }).length,
    1,
  );
});
test("links share comp offers without preselecting an item or accepting mismatched input", () => {
  const guide = { ...comp, slug: "set-19-test" };
  const opts = [key, "fish"];
  const path = offerPath(guide, "ornns", opts, id);
  const parse = (query) => sharedOffer(fixture, guide, query);
  assert.deepEqual(parse(path.split("?")[1]), {
    kind: "ornns",
    offers: opts,
    focus: id,
  });
  assert.equal(parse("comp=other&offers=fish"), null);
  for (const bad of [
    "mode=unknown",
    "offers=fish,fish",
    "offers=fish&mode=radiants",
    "offers=constructor",
    "holder=notOnBoard",
    "offers=buff",
    "offers=a,b,c,d,e",
  ]) {
    assert.equal(parse("comp=set-19-test&" + bad), null);
  }
});

test("holder grid keeps recommendations separate from evidence on the correct patch", () => {
  const keys = [key, "blade"];
  const data = {
    [id]: stats,
    other: { ...stats, unit: "other", patch: "19.1" },
  };
  const [first, second] = holderGrid(fixture, comp, data, keys);
  assert.deepEqual(
    first.cells.map((c) => c.key),
    keys,
  );
  assert.equal(first.cells[0].fit, "Academy");
  assert.deepEqual(first.cells[0].best.gear, [key, "jg", "staff"]);
  assert.equal(second.cells[1].fit, "Guide");
  assert.equal(second.cells[1].reason, "data");
  assert.equal(first.cells[1].reason, "missing");
  assert.deepEqual(
    holderGrid(fixture, comp, data, keys, { locked: ["buff"] }),
    [],
  );
  assert.deepEqual(
    holderGrid(fixture, comp, data, keys, { sort: "keep" })[0].cells[0].best
      .out,
    ["buff"],
  );
});
test("single item view never substitutes trio placement, guesses missing samples or joins patches", () => {
  const data = {
    [id]: stats,
    other: { ...stats, unit: "other", patch: "19.1" },
  };
  const keys = [key, "fish", "blade"];
  const [first, second] = holderGrid(fixture, comp, data, keys, {
    singles: true,
    min: 150,
  });
  assert.deepEqual(first.cells[0].single, stats.singles[key]);
  assert.equal(first.cells[0].best, undefined);
  assert.equal(first.cells[1].reason, "sample");
  assert.equal(first.cells[2].reason, "missing");
  assert(second.cells.every((cell) => cell.reason === "data"));
  const guide = { ...comp, slug: "test" };
  const settings = { singles: true, min: 50, sort: "avg", all: false };
  const path = offerPath(guide, "ornns", [key], "", settings);
  assert.deepEqual(
    sharedOffer(fixture, guide, path.split("?")[1]).grid,
    settings,
  );
});
test("each key unit's grid cell opens the first exact published result under the same filters", () => {
  const choices = [
    "DA_Artifact_Manazane",
    "DA_Artifact_GamblersBlade",
    "DA_Artifact_NavoriFlickerblade",
    "DA_Artifact_Fishbones",
  ];
  for (const guide of catalog.comps) {
    for (const opts of [
      {},
      { min: 1, sort: "games", all: true },
      { min: 500, sort: "keep" },
    ]) {
      const grid = holderGrid(catalog, guide, saved, choices, opts);
      assert.deepEqual(
        grid.map((r) => r.player.id),
        coreUnits(catalog, guide).map((p) => p.id),
      );
      for (const { player, cells } of grid) {
        for (const cell of cells) {
          const results = builds(
            catalog,
            saved[player.id],
            player,
            cell.key,
            opts,
          );
          assert.deepEqual(cell.best, results[0]);
          assert.equal(cell.total ?? 0, results.length);
          if (cell.best) assert.equal(cell.best.gear[0], cell.key);
        }
      }
    }
  }
});
test("comparison links restore only supported settings and cannot open without valid offers", () => {
  const guide = { ...comp, slug: "test" };
  const grid = { min: 50, sort: "keep", all: true };
  const path = offerPath(guide, "ornns", [key, "fish"], "", grid);
  assert.deepEqual(sharedOffer(fixture, guide, path.split("?")[1]).grid, grid);
  assert.equal(
    sharedOffer(fixture, guide, "comp=test&view=units").grid,
    undefined,
  );
  assert.deepEqual(
    sharedOffer(
      fixture,
      guide,
      "comp=test&view=units&offers=fish&sort=no&partners=unknown&min=0",
    ).grid,
    { min: 100, sort: "avg", all: false },
  );
});
