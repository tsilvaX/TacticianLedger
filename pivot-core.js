// Compute shopping lists from Academy's base board. Optional level additions
// are alternatives, not extra shopping slots. Keep repeated slots intact.
import { normalize, tierOrder } from "./guide-core.js";

export const unitName = (units, id) =>
  ({ DA_AkaliKDA19: "Akali K/DA", DA_Akali_TrueDamage19: "Akali TD" })[id] ||
  units[id].name;

export function compile({ comps, units }) {
  return comps.map((comp, index) => {
    const targets = new Map();
    for (const slot of comp.board) {
      const { id } = slot,
        { cost } = units[id];
      if (!cost) continue;
      const carry = id === comp.carry;
      const core =
        carry || slot.gear.length >= 2 || !!comp.alternatives[id]?.length;
      if (!targets.has(id))
        targets.set(id, { id, cost, carry, core: false, stars: [] });
      const target = targets.get(id);
      target.core ||= core;
      target.stars.push(slot.stars);
    }
    const rows = [...targets.values()].sort(
      (a, b) =>
        Number(b.carry) - Number(a.carry) ||
        Number(b.core) - Number(a.core) ||
        b.cost - a.cost,
    );
    const terms = [
      comp.title,
      comp.style,
      ...rows.map((r) => unitName(units, r.id)),
    ].map(normalize);
    return { comp, index, rows, terms };
  });
}

export function planFor(board, { owned, contested, goal, targets }) {
  let ready = 0,
    slots = 0,
    coreHeld = 0,
    cost = 0,
    missing = 0,
    disputed = 0;
  const rows = board.rows.map((row) => {
    const have = owned[row.id] || 0;
    const custom = targets?.[board.comp.slug]?.[row.id];
    const stars = row.stars.map((n) =>
      custom != null
        ? custom
        : goal === "field"
          ? 1
          : goal === "core"
            ? row.core
              ? Math.min(2, n)
              : 1
            : n,
    );
    const need = stars.reduce(
      (sum, n) => sum + (n === 0 ? 0 : 3 ** (n - 1)),
      0,
    );
    const left = Math.max(0, need - have);
    const risk = left > 0 && contested.includes(row.id);
    const covered = Math.min(have, stars.length);
    slots += stars.length;
    ready += covered;
    if (row.core) coreHeld += covered;
    if (risk) disputed++;
    cost += left * row.cost;
    missing += left;
    return { ...row, stars, left, have, need, risk, custom };
  });
  return { ...board, rows, slots, ready, coreHeld, cost, missing, disputed };
}

export function choices(plans, { sort, query, avoid }) {
  const words = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  const tier = (a, b) =>
    tierOrder.indexOf(a.comp.tier) - tierOrder.indexOf(b.comp.tier);
  const fit = (a, b) =>
    b.ready - a.ready || b.coreHeld - a.coreHeld || a.disputed - b.disputed;
  const byCost = (a, b) => a.cost - b.cost;
  const first = sort === "cost" ? byCost : sort === "tier" ? tier : fit;
  return plans
    .filter(
      (p) =>
        (!avoid || !p.disputed) &&
        words.every((w) => p.terms.some((t) => t.includes(w))),
    )
    .sort(
      (a, b) => first(a, b) || fit(a, b) || tier(a, b) || a.index - b.index,
    );
}

export function commonBuys(main, backup) {
  if (!backup) return [];
  return main.rows.flatMap((row) => {
    const other = backup.rows.find((r) => r.id === row.id);
    if (!other?.left || !row.left) return [];
    return [{ ...row, left: Math.min(row.left, other.left) }];
  });
}

export function rollBudget(gold, cost) {
  if (gold === null) return null;
  return gold < cost
    ? { short: cost - gold, rolls: 0 }
    : { short: 0, rolls: Math.floor((gold - cost) / 2) };
}

export const initialPlan = () => ({
  owned: {},
  targets: {},
  contested: [],
  goal: "field",
  slug: "",
  backup: "",
  gold: null,
});
export function restore(raw, catalog) {
  const valid = (id) =>
    Object.hasOwn(catalog.units, id) && catalog.units[id].cost > 0;
  const state = initialPlan();
  if (!raw || typeof raw !== "object") return state;
  for (const [id, n] of Object.entries(raw.owned ?? {})) {
    if (valid(id) && Number.isInteger(n) && n > 0 && n <= 27)
      state.owned[id] = n;
  }
  for (const c of catalog.comps) {
    const settings = raw.targets?.[c.slug];
    if (!settings) continue;
    const overrides = {};
    for (const { id } of c.board) {
      if (valid(id) && [0, 1, 2, 3].includes(settings[id]))
        overrides[id] = settings[id];
    }
    if (Object.keys(overrides).length) state.targets[c.slug] = overrides;
  }
  if (Array.isArray(raw.contested))
    state.contested = [
      ...new Set(
        raw.contested.filter((id) => typeof id === "string" && valid(id)),
      ),
    ];
  if (["field", "core", "guide"].includes(raw.goal)) state.goal = raw.goal;
  if (Number.isInteger(raw.gold) && raw.gold >= 0 && raw.gold <= 999)
    state.gold = raw.gold;
  for (const field of ["slug", "backup"])
    if (catalog.comps.some((c) => c.slug === raw[field]))
      state[field] = raw[field];
  return state;
}
