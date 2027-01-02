import { test } from "node:test";
import assert from "node:assert/strict";
import data from "./tree-data.json" with { type: "json" };
import {
  editBoard,
  generate,
  replacements,
  buildsFor,
  teamCode,
} from "./tree-core.js";
import {
  choices,
  compile,
  emblemSlug,
  planFor,
  restore,
  withEmblemPlan,
} from "./pivot-core.js";

const units = Object.fromEntries(data.units.map((u) => [u.id, u]));
const state = {
  level: 8,
  emblems: ["DA_Jazz19", "DA_IonicSpark19", "DA_Arcanist19"],
};
const [base] = generate(data, state);
const [seven] = generate(data, { ...state, level: 7 });
const holders = (plan) => plan.holders.map((h) => h.unit);
const catalog = {
  units,
  comps: [
    {
      slug: "guide",
      style: "Fast 8",
      title: "Guide",
      tier: "B",
      carry: base.ids[0],
      alternatives: {},
      board: [{ id: base.ids[0], stars: 2, gear: [] }],
    },
  ],
};
function query(plan) {
  return new URLSearchParams({
    level: Math.min(plan.ids.length, 8),
    team: plan.ids.join("."),
    secondary: plan.secondary,
  }).toString();
}

test("a replacement preview predicts the committed breakpoints, price and emblem transfers", () => {
  const i = base.ids.indexOf(
    holders(base).find((id) => base.ids.indexOf(id) > 1),
  );
  assert(i > 1);
  const options = replacements(data, state, base, i);
  assert(options.length > 10);
  for (const option of [options[0], options.at(-1)]) {
    const { base: edited } = editBoard(data, state, option.ids, holders(base));
    assert.equal(
      edited.price - base.price,
      units[option.id].cost - units[base.ids[i]].cost,
    );
    assert.equal(option.active, edited.active);
    assert.equal(option.score, edited.score);
    assert.equal(option.price, edited.price);
    assert.deepEqual(edited.ids, base.ids.with(i, option.id));
    assert.deepEqual(
      edited.holders.filter((h, j) => h.unit !== holders(base)[j]),
      option.moved,
    );
    assert(!holders(edited).includes(base.ids[i]));
    assert.equal(option.moved.length, 1);
    const steps = (p, id) => p.traits.find((t) => t.id === id)?.step || 0;
    for (const id of Object.keys(data.bands)) {
      const before = steps(base, id),
        after = steps(edited, id);
      assert.deepEqual(
        option.changes.find((c) => c.id === id),
        before === after ? undefined : { id, before, after },
      );
    }
    assert.deepEqual(
      option.offline,
      edited.traits.filter((t) => t.boosted && !t.active).map((t) => t.id),
    );
    assert.notEqual(teamCode(data, edited.ids), teamCode(data, base.ids));
    assert(
      buildsFor(data, edited).every(
        (row) => row.items.length + (row.emblem ? 1 : 0) <= 3,
      ),
    );
  }
});
test("a legal swap never bypasses locks, exclusions, cost limits or role rules", () => {
  const locked = { ...state, carry: base.ids[0], tank: base.ids[1] };
  for (const i of [0, 1]) {
    assert.deepEqual(replacements(data, locked, base, i), []);
    const options = replacements(data, state, base, i);
    assert(options.length);
    assert(
      options.every(
        (o) =>
          units[o.id].cost === 4 &&
          units[o.id].role.endsWith("Tank") === Boolean(i),
      ),
    );
    assert.equal(editBoard(data, locked, options[0].ids), null);
  }
  const skip = replacements(data, state, base, 2)[0];
  assert(
    !replacements(data, { ...state, avoid: [skip.id] }, base, 2).some(
      (o) => o.id === skip.id,
    ),
  );
  assert.equal(editBoard(data, { ...state, avoid: [skip.id] }, skip.ids), null);
  assert.equal(editBoard(data, state, base.ids.with(2, base.ids[0])), null);
  assert.equal(
    editBoard(
      data,
      state,
      base.ids.with(2, data.units.find((u) => u.cost === 5).id),
    ),
    null,
  );
  const options = replacements(data, { ...state, level: 7 }, seven, 2);
  assert(options.length);
  assert(
    options.every(
      (o) => o.ids.filter((id) => units[id].cost === 4).length <= 1,
    ),
  );
});
test("an off-list ninth and its original eight holders survive edits and rehydration", () => {
  const nine = base.extensions[0];
  const option = replacements(data, state, nine, 8).find(
    (o) =>
      units[o.id].cost === 5 && !base.extensions.some((e) => e.ids[8] === o.id),
  );
  assert(option);
  const { base: edited, ninth } = editBoard(
    data,
    state,
    option.ids,
    holders(nine),
  );
  assert.deepEqual(edited.ids, base.ids);
  const extended = edited.extensions[ninth];
  assert.deepEqual(extended.ids, option.ids);
  assert.deepEqual(extended.holders, base.holders);
  assert.equal(extended.stars[8], 1);
  const second = replacements(data, state, extended, 3)[0];
  const result = editBoard(data, state, second.ids, holders(extended));
  assert.deepEqual(result.base.extensions[result.ninth].ids, second.ids);
});
test("duplicate emblems retain distinct holders on a flex swap", () => {
  const dup = { emblems: ["DA_Jazz19", "DA_Jazz19"] };
  const [p] = generate(data, { ...dup, carry: base.ids[0], tank: base.ids[1] });
  const idx = p.ids.findIndex((id, i) => i > 1 && !holders(p).includes(id));
  const o = replacements(data, dup, p, idx)[0];
  const { base: edited } = editBoard(data, dup, o.ids, holders(p));
  assert.deepEqual(edited.holders, p.holders);
  assert.equal(new Set(holders(edited)).size, 2);
});
for (const plan of [seven, base, base.extensions[0]]) {
  test(
    "Pivot prices the exact level " +
      plan.ids.length +
      " roster with the same core and star targets",
    () => {
      const lib = withEmblemPlan(catalog, query(plan));
      assert.equal(catalog.comps.length, 1);
      const [board, guide] = compile(lib);
      const first = plan.ids[0];
      const restored = restore(
        {
          slug: emblemSlug,
          gold: 30,
          owned: { [first]: 1 },
          contested: [plan.ids[1]],
          targets: { guide: { [base.ids[0]]: 3 } },
        },
        lib,
      );
      assert.equal(restored.imported, query(plan));
      assert.equal(restored.targets.guide[base.ids[0]], 3);
      assert.equal(restored.slug, emblemSlug);
      const field = planFor(board, restored);
      assert.equal(field.disputed, 1);
      assert.equal(field.cost, plan.price - units[first].cost);
      assert.equal(field.ready, 1);
      assert.equal(field.comp.tier, null);
      const full = planFor(board, { ...restored, goal: "guide" });
      assert.deepEqual(
        full.rows.map((r) => r.id),
        plan.ids,
      );
      assert.deepEqual(
        full.rows.flatMap((r) => r.stars),
        plan.stars,
      );
      assert.deepEqual(
        full.rows.filter((r) => r.core).map((r) => r.id),
        [first, plan.ids[1], plan.secondary],
      );
      assert.equal(
        choices([field, planFor(guide, restored)], {
          sort: "tier",
          query: "",
        })[0].comp.slug,
        "guide",
      );
      assert.deepEqual(
        restore(restored, withEmblemPlan(catalog, restored.imported)),
        restored,
      );
    },
  );
}
test("unknown and malformed imports leave the guide catalog untouched", () => {
  for (const value of [
    "",
    null,
    {},
    "x".repeat(6001),
    "team=constructor",
    query(base).replace("level=8", "level=7"),
    query(base) + "&skip=" + base.ids[1],
    query(base) + "&carry=" + base.ids[2],
    query({ ...base, ids: base.ids.with(2, base.ids[1]) }),
    query({ ...base, ids: base.ids.with(2, "__proto__") }),
  ]) {
    assert.equal(withEmblemPlan(catalog, value), catalog);
  }
});
