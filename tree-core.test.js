import { test } from "node:test";
import assert from "node:assert/strict";
import data from "./tree-data.json" with { type: "json" };
import {
  generate,
  normalizeTree,
  teamCode,
  buildsFor,
  position,
  traitTable,
  assignEmblems,
  JAZZ,
  KDA,
  COLLAB,
} from "./tree-core.js";
const get = (id) => data.units.find((u) => u.id === id);
const picks = ["DA_IonicSpark19", "DA_Manager19", "DA_OceanSong19"];
const pair = { carry: "DA_Jinx19", tank: "DA_Shyvana19" };
const inspect = (plan, level, emblems) => {
  assert.equal(new Set(plan.ids).size, level);
  const units = plan.ids.map(get);
  assert(units[1].role.endsWith("Tank"));
  assert.equal(units[0].cost, level === 7 ? 3 : 4);
  assert.equal(units[1].cost, level === 7 ? 3 : 4);
  assert(units.slice(0, 8).every((u) => u.cost <= 4));
  assert.equal(
    plan.price,
    units.reduce((sum, u) => sum + u.cost, 0),
  );
  assert.equal(plan.active, plan.traits.filter((t) => t.active).length);
  const grid = position(data, plan);
  assert.equal(grid.length, 28);
  assert.deepEqual(grid.filter(Boolean).sort(), [...plan.ids].sort());
  assert(grid.indexOf(plan.ids[1]) < 7);
  if (units[0].range > 2) assert(grid.indexOf(plan.ids[0]) >= 21);
  assert.equal(new Set(plan.holders.map((h) => h.unit)).size, emblems.length);
  assert.deepEqual(
    plan.holders.map((h) => h.trait),
    emblems,
  );
  for (const h of plan.holders) {
    assert(plan.ids.includes(h.unit));
    assert(!get(h.unit).traits.includes(h.trait));
    const t = plan.traits.find((x) => x.id === h.trait);
    assert(t.boosted && t.members.some((m) => m.id === h.unit && m.emblem));
  }
  const builds = buildsFor(data, plan);
  assert.deepEqual(
    builds.slice(0, 2).map((b) => b.id),
    plan.ids.slice(0, 2),
  );
  for (const row of builds) {
    assert.equal(row.items.length + (row.emblem ? 1 : 0), 3);
    assert(
      row.items.every(
        (i) =>
          data.gear[i] &&
          data.recipes[i].length === 2 &&
          data.recipes[i].every((c) => data.components[c]),
      ),
    );
    assert.equal(
      !!row.emblem,
      plan.holders.some((h) => h.unit === row.id),
    );
  }
};
test("every available emblem can be activated individually at 7 and 8", () => {
  assert.equal(Object.keys(data.emblems).length, 22);
  for (const level of [7, 8])
    for (const id of Object.keys(data.emblems)) {
      const plans = generate(data, { level, emblems: [id] });
      assert.equal(plans.length, 3);
      assert.equal(new Set(plans.map((p) => p.ids[0])).size, 3);
      const p = plans[0];
      inspect(p, level, [id]);
      assert(p.traits.find((t) => t.id === id)?.active, level + " " + id);
      if (level === 7) {
        assert.deepEqual(p.stars.slice(0, 2), [3, 3]);
        assert(p.ids.filter((id) => get(id).cost === 4).length <= 1);
        assert.deepEqual(p.extensions, []);
      }
    }
});
test("Trait Tree builds toward three-unit thresholds, even with both roles locked", () => {
  const [p] = generate(data, { ...pair, emblems: picks });
  inspect(p, 8, picks);
  assert.deepEqual(p.ids.slice(0, 2), Object.values(pair));
  assert(p.traits.filter((t) => t.boosted).every((t) => t.active));
  assert.equal(p.extensions.length, 3);
  assert.equal(new Set(p.extensions.map((x) => x.ids[8])).size, 3);
  for (const e of p.extensions) {
    inspect(e, 9, picks);
    assert.deepEqual(e.ids.slice(0, 8), p.ids);
    assert.deepEqual(e.holders, p.holders);
    assert(
      e.gains.every(
        (id) =>
          e.traits.find((t) => t.id === id).step >
          (p.traits.find((t) => t.id === id)?.step ?? 0),
      ),
    );
  }
});
test("duplicate emblems use distinct non-native units and take an item slot", () => {
  const emblems = Array(6).fill(JAZZ);
  const [p] = generate(data, { ...pair, emblems });
  inspect(p, 8, emblems);
  assert(p.traits.find((t) => t.id === JAZZ).count >= 6);
  const team = Object.values(pair).map(get);
  assert.equal(assignEmblems(data, team, [JAZZ, JAZZ, JAZZ], [2, 2]), null);
  const holders = assignEmblems(data, team, [JAZZ, JAZZ], [2, 2]);
  assert(
    buildsFor(data, { ids: Object.values(pair), holders }).every(
      (b) => b.items.length === 2,
    ),
  );
});
test("K/DA uses star targets, Collab counts marked units on the board only", () => {
  const units = data.units.filter((u) => !u.traits.includes(KDA)).slice(0, 3);
  const [a, b, c] = units.map((u) => u.id);
  const rows = traitTable(
    data,
    units,
    [3, 2, 2],
    [{ unit: a, trait: KDA }],
    [a, b, b, "offboard"],
  );
  assert.equal(rows.find((t) => t.id === KDA).step, 3);
  assert.equal(rows.find((t) => t.id === COLLAB).active, false);
  const [p] = generate(data, {
    ...pair,
    collab: [
      ...Object.values(pair),
      c,
      ...data.units.slice(2, 24).map((u) => u.id),
    ],
    emblems: [KDA, JAZZ],
  });
  const k = p.traits.find((t) => t.id === KDA);
  assert.equal(k.count, 2 * k.members.length);
});
test("exclusions apply across extensions, locked units take priority and invalid inputs are ignored", () => {
  const state = normalizeTree(data, {
    ...pair,
    emblems: ["__proto__", "fake", KDA],
    avoid: [pair.tank, "DA_Mel19", "DA_Mel19", "bad", "DA_DrMundo19"],
    collab: [pair.tank, pair.tank],
  });
  assert.deepEqual(state.emblems, [KDA]);
  assert.deepEqual(state.collab, [pair.tank]);
  assert(!state.avoid.includes(pair.tank));
  const [p] = generate(data, state);
  for (const plan of [p, ...p.extensions])
    assert(plan.ids.every((id) => !state.avoid.includes(id)));
  assert.equal(normalizeTree(data, { level: 7, ...pair }).carry, "");
  assert.equal(
    normalizeTree(data, { emblems: Array(30).fill(KDA) }).emblems.length,
    6,
  );
  inspect(generate(data, pair)[0], 8, []);
});
test("team code matches an exported Set 19 eight-unit team, padded to ten slots", () => {
  const ids = [
    "Olaf",
    "Illaoi",
    "Swain",
    "Braum",
    "Draven",
    "Kaisa",
    "Vayne",
    "TwistedFate",
  ].map((n) => "DA_" + n + "19");
  assert.equal(teamCode(data, ids), "0244740542D3F63FA40A437435000000TFTSet19");
  assert.equal(teamCode(data, ["unknown"]), "");
});
