import test from "node:test";
import assert from "node:assert/strict";
import {
  compile,
  planFor,
  initialPlan,
  choices,
  commonBuys,
  restore,
  rollBudget,
} from "./pivot-core.js";
const unit = (name, cost) => ({ name, cost });
const slot = (id, stars, gear = []) => ({ id, stars, gear });
const data = {
  units: {
    a: unit("Kai'Sa", 4),
    b: unit("Tank", 2),
    c: unit("Extra", 1),
    x: unit("Object", 0),
  },
  comps: [
    {
      slug: "a",
      title: "Board A",
      style: "Fast 8",
      tier: "A",
      carry: "a",
      alternatives: {},
      board: [
        slot("a", 3),
        slot("b", 2, ["item1", "item2"]),
        slot("b", 1),
        slot("x", 2),
      ],
    },
    {
      slug: "b",
      title: "Board B",
      style: "Flex",
      tier: "S",
      carry: "b",
      alternatives: {},
      board: [slot("b", 2), slot("c", 2)],
    },
  ],
};
const [a, b] = compile(data);
test("each slot consumes copies once, objects are free, and three stars require nine", () => {
  const state = { ...initialPlan(), owned: { a: 3, b: 1 } };
  const field = planFor(a, state);
  assert.equal(field.slots, 3);
  assert.equal(field.ready, 2);
  assert.equal(field.cost, 2);
  const core = planFor(a, { ...state, goal: "core" });
  assert.equal(core.cost, 6);
  assert.equal(core.missing, 3);
  const full = planFor(a, { ...state, goal: "guide" });
  assert.equal(full.cost, 30);
  assert.equal(full.missing, 9);
});
test("a per-comp deferral changes shared purchases, cost, and contest status only for that plan", () => {
  const state = {
    ...initialPlan(),
    contested: ["b"],
    owned: { b: 1 },
    goal: "guide",
  };
  let main = planFor(a, state);
  const second = planFor(b, state);
  assert.deepEqual(
    commonBuys(main, second).map((r) => [r.id, r.left]),
    [["b", 2]],
  );
  assert.equal(main.disputed, 1);
  state.targets.a = { b: 0, a: 2 };
  main = planFor(a, state);
  assert.equal(main.disputed, 0);
  assert.equal(main.cost, 12);
  assert.equal(commonBuys(main, second).length, 0);
  assert.equal(planFor(b, state).cost, second.cost);
});
test("choices honor held slots, tier, gold, contested filters and normalized unit names", () => {
  const state = { ...initialPlan(), owned: { a: 1 }, contested: ["b"] };
  const plans = [planFor(a, state), planFor(b, state)];
  const visible = (options) =>
    choices(plans, { query: "", ...options }).map((p) => p.comp.slug);
  assert.deepEqual(visible({}), ["a", "b"]);
  assert.deepEqual(visible({ sort: "tier" }), ["b", "a"]);
  assert.deepEqual(visible({ sort: "cost" }), ["b", "a"]);
  assert.deepEqual(visible({ query: "kaisa fast" }), ["a"]);
  assert.deepEqual(visible({ avoid: true }), []);
});
test("roll budget counts whole 2g refreshes and does not silently assume zero gold", () => {
  assert.equal(rollBudget(null, 30), null);
  assert.deepEqual(rollBudget(0, 30), { short: 30, rolls: 0 });
  assert.deepEqual(rollBudget(50, 33), { short: 0, rolls: 8 });
});
test("tab state drops unavailable boards, invalid stars and non-purchasable units", () => {
  const result = restore(
    {
      slug: "retired",
      contested: ["x", "a", "a"],
      goal: "bad",
      owned: { x: 1, a: 9, b: -3, c: 1.5 },
      targets: { a: { x: 1, b: 0, c: 2 }, retired: { a: 2 } },
      gold: -1,
    },
    data,
  );
  assert.deepEqual(result, {
    ...initialPlan(),
    contested: ["a"],
    owned: { a: 9 },
    targets: { a: { b: 0 } },
  });
});
