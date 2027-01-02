// Set 19 horizontal planner. All constants below are ranking preferences,
// never pick rates or win probabilities.
export const JAZZ = "DA_Jazz19",
  KDA = "DA_KDA19",
  COLLAB = "DA_Collab19";
const isTank = (u) => u.role.endsWith("Tank");
const isFront = (u) => u.range <= 2;
const damage = (u) => !isTank(u) && !["DA_Alune19", "DA_Mel19"].includes(u.id);
const magic = (u) => u.role.startsWith("Magic");
export const goalStars = (u, main, tank, level) =>
  u.cost === 5
    ? 1
    : level === 7 && (u.id === main.id || u.id === tank.id)
      ? 3
      : 2;

// Shared with Pivot when importing a team from an Emblems link.
export function validRoster(team, level) {
  return (
    (level === 7 || level === 8) &&
    (team.length === level || (level === 8 && team.length === 9)) &&
    new Set(team.map((u) => u.id)).size === team.length &&
    team.every(
      (u, i) =>
        Number.isInteger(u.cost) &&
        u.cost > 0 &&
        u.cost <= (i === 8 ? 5 : 4) &&
        typeof u.role === "string",
    ) &&
    team[0].cost === level - 4 &&
    damage(team[0]) &&
    team[1].cost === level - 4 &&
    isTank(team[1]) &&
    (level !== 7 || team.filter((u) => u.cost === 4).length <= 1)
  );
}

export function candidates(data, level, role) {
  const cost = level === 7 ? 3 : 4;
  return data.units
    .filter((u) => u.cost === cost && (role === "tank" ? isTank(u) : damage(u)))
    .sort((a, b) => a.name.localeCompare(b.name));
}
export function normalizeTree(data, raw = {}) {
  const level = +raw.level === 7 ? 7 : 8;
  const list = (values, ok) =>
    Array.isArray(values)
      ? values.filter((v) => typeof v === "string" && ok(v))
      : [];
  const valid = (id) => data.units.some((u) => u.id === id);
  const member = (role) =>
    candidates(data, level, role).some((u) => u.id === raw[role])
      ? raw[role]
      : "";
  const carry = member("carry"),
    tank = member("tank");
  return {
    level,
    carry,
    tank,
    emblems: list(raw.emblems, (id) => Object.hasOwn(data.emblems, id)).slice(
      0,
      6,
    ),
    collab: [...new Set(list(raw.collab, valid))],
    avoid: [
      ...new Set(
        list(raw.avoid, (id) => valid(id) && id !== carry && id !== tank),
      ),
    ].slice(0, 6),
  };
}

function affinity(e, u) {
  // A published holder is strong evidence. Otherwise match offensive,
  // defensive and mana stats to a role, preserving slots on the main pair.
  const s = e.stats;
  const fit = isTank(u)
    ? (s.ar || s.mr ? 3 : 0) + (s.hp ? 2 : 0)
    : (magic(u) && s.ap ? 4 : !magic(u) && s.ad ? 4 : 0) +
      (s.as && /Marksman|Fighter/.test(u.role) ? 4 : 0) +
      (s.crit ? 2 : 0) +
      (s.manaRegen || s.mana ? 2 : 0);
  return (e.preferred.includes(u.id) ? 11 : 0) + fit + u.cost * 0.7;
}

// Exact maximum-weight matching. One emblem per holder keeps all builds
// wearable. Identical emblems remain separate rows in the assignment.
export function assignEmblems(data, team, emblems, stars, retained = []) {
  const masks = 1 << emblems.length;
  let scores = new Float64Array(masks).fill(-Infinity);
  scores[0] = 0;
  const steps = [];
  for (const [i, u] of team.entries()) {
    const next = scores.slice(),
      from = new Int8Array(masks).fill(-1);
    for (let k = 0; k < emblems.length; k++) {
      const trait = emblems[k];
      if (u.traits.includes(trait)) continue;
      // Prefer retaining an equipped emblem over any role-fit improvement.
      const w =
        (retained[k] === u.id ? 1000 : 0) +
        affinity(data.emblems[trait], u) -
        (i < 2 ? 4 : 0) +
        (trait === KDA ? stars[i] * 4 : 0);
      for (let m = 0; m < masks; m++) {
        const target = m | (1 << k);
        if (target !== m && scores[m] + w > next[target]) {
          next[target] = scores[m] + w;
          from[target] = k;
        }
      }
    }
    scores = next;
    steps.push(from);
  }
  let mask = masks - 1;
  if (!Number.isFinite(scores[mask])) return null;
  const assignments = [];
  for (let i = team.length - 1; i >= 0; i--) {
    const k = steps[i][mask];
    if (k < 0) continue;
    assignments[k] = { trait: emblems[k], unit: team[i].id };
    mask ^= 1 << k;
  }
  return assignments;
}

export function traitTable(data, team, stars, assignments, collab) {
  const result = [];
  for (const [id, trait] of Object.entries(data.bands)) {
    const members = [];
    let count = 0;
    for (const [i, u] of team.entries()) {
      const emblem = assignments.some((e) => e.unit === u.id && e.trait === id);
      if (
        !emblem &&
        !u.traits.includes(id) &&
        !(id === COLLAB && collab.includes(u.id))
      )
        continue;
      const amount = id === KDA ? stars[i] : 1;
      count += amount;
      members.push({ id: u.id, emblem, amount });
    }
    if (!count) continue;
    const steps = trait.steps.filter((n) => n <= count);
    result.push({
      id,
      count,
      members,
      active: steps.length > 0,
      step: steps.at(-1) ?? 0,
      next: trait.steps[steps.length] ?? null,
      boosted: members.some((m) => m.emblem),
    });
  }
  return result.sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      Number(b.boosted) - Number(a.boosted) ||
      b.count - a.count ||
      a.id.localeCompare(b.id),
  );
}

function searchContext(data, state) {
  const keys = Object.keys(data.bands),
    N = keys.length,
    jazz = keys.indexOf(JAZZ),
    kda = keys.indexOf(KDA);
  const thresholds = keys.map((id) => data.bands[id].steps);
  const targets = new Uint8Array(N);
  for (const id of state.emblems) targets[keys.indexOf(id)]++;
  const requested = keys.map((_, i) => i).filter((i) => targets[i]);
  const list = data.units
    .filter((u) => !state.avoid.includes(u.id))
    .map((unit, index) => {
      const traits = unit.traits.map((id) => keys.indexOf(id));
      if (state.collab.includes(unit.id)) traits.push(keys.indexOf(COLLAB));
      return {
        index,
        unit,
        traits,
        tank: +isTank(unit),
        front: +isFront(unit),
        secondary: +(damage(unit) && unit.cost >= 3),
        fits: requested.map((i) =>
          traits.includes(i) ? -1 : affinity(data.emblems[keys[i]], unit),
        ),
      };
    });
  // Reuse the scratch space across every single-slot trial.
  const counts = new Uint8Array(N),
    best = new Float64Array(requested.length);
  function evaluate(board, level, exactKda) {
    counts.fill(0);
    best.fill(0);
    let front = 0,
      tanks = 0,
      damageOptions = 0,
      quality = 0,
      expensive = 0;
    for (let n = 0; n < board.length; n++) {
      const u = board[n],
        cost = u.unit.cost;
      front += u.front;
      tanks += u.tank;
      if (n >= 2) damageOptions += u.secondary;
      if (cost === 4) expensive++;
      quality += cost * 1.9;
      for (let j = 0; j < u.traits.length; j++) counts[u.traits[j]]++;
      for (let j = 0; j < best.length; j++)
        best[j] = Math.max(best[j], u.fits[j] - (n <= 1 ? 4 : 0));
    }
    if (level === 7 && expensive > 1) return -Infinity;
    const remaining = level - board.length;
    let points = quality - (level === 7 ? expensive * 22 : 0),
      active = 0;
    for (let j = 0; j < requested.length; j++) {
      const i = requested[j];
      if (counts[i] + targets[i] > level) return -Infinity;
      points += best[j] * 0.68;
    }
    // Most units are planned at two stars. Recount K/DA with the actual
    // matched emblem wearers and star targets before ranking final boards.
    counts[kda] *= 2;
    if (level === 7) {
      if (board[0].traits.includes(kda)) counts[kda]++;
      if (board[1].traits.includes(kda)) counts[kda]++;
    }
    if (
      level === 9 &&
      board.at(-1).unit.cost === 5 &&
      board.at(-1).traits.includes(kda)
    )
      counts[kda]--;
    const kdaTotal = exactKda ?? counts[kda] + 2 * targets[kda];
    for (let i = 0; i < N; i++) {
      const total = i === kda ? kdaTotal : counts[i] + targets[i];
      if (!total) continue;
      const steps = thresholds[i];
      if (total >= steps[0]) {
        active++;
        points += steps[0] === 1 ? 10 : 17;
        // A partial emblem must be worth building toward even when it
        // needs two flex slots. Otherwise greedy swaps miss 3-unit traits.
        if (targets[i]) points += 62;
        for (let j = 1; j < steps.length && steps[j] <= total; j++)
          points += (j === 1 ? 6 : 3) + (targets[i] ? 4 : 0);
      } else {
        if (targets[i]) points -= (steps[0] - total) * 38;
        else points += remaining ? (3 * total) / steps[0] : -1;
      }
    }
    for (let i = 0; i < 2; i++)
      for (const idx of board[i].traits) {
        if (
          (idx === kda ? kdaTotal : counts[idx] + targets[idx]) >=
          thresholds[idx][0]
        )
          points += i === 0 ? 7 : 5;
      }
    if (counts[jazz] + targets[jazz] >= 2) points += Math.min(14, active * 1.5);
    const minFront = level === 9 ? 4 : 3;
    points -=
      Math.max(0, minFront - front - remaining) * 48 +
      Math.max(0, front - (level === 9 ? 5 : 4)) * 19;
    points -=
      Math.max(0, 2 - tanks - remaining) * 42 + Math.max(0, tanks - 4) * 13;
    if (!damageOptions && !remaining) points -= 25;
    points -= Math.max(0, expensive - (level === 9 ? 5 : 4)) * 8;
    return points;
  }
  return { list, evaluate };
}

// Start with every eligible carry/tank pair, then complete each team and
// revisit flex slots. There is no seed lineup, comp similarity or tier input.
function complete(ctx, pair, pool, level) {
  const { evaluate } = ctx;
  const board = [...pair],
    used = new Set(pair);
  function improve(i) {
    const prior = board[i];
    let best = prior,
      score = prior ? evaluate(board, level) : -Infinity;
    for (const u of pool) {
      if (used.has(u)) continue;
      board[i] = u;
      const value = evaluate(board, level);
      if (value > score) {
        best = u;
        score = value;
      }
    }
    if (!best) return false;
    used.delete(prior);
    used.add(best);
    board[i] = best;
    return prior !== best;
  }
  while (board.length < level) if (!improve(board.length)) return null;
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (let i = 2; i < level; i++) if (improve(i)) changed = true;
    if (!changed) break;
  }
  return board;
}

function describe(data, state, ctx, board, base, retained) {
  const team = board.map((u) => u.unit);
  const stars = team.map((u) => goalStars(u, team[0], team[1], state.level));
  const holders = base
    ? base.holders
    : assignEmblems(data, team, state.emblems, stars, retained);
  if (!holders) return null;
  const traits = traitTable(data, team, stars, holders, state.collab);
  const active = traits.filter((t) => t.active).length;
  const est = ctx.evaluate(
    board,
    board.length,
    traits.find((t) => t.id === KDA)?.count ?? 0,
  );
  const offline = traits.filter((t) => t.boosted && !t.active).length;
  const secondary =
    base?.secondary ??
    team
      .slice(2)
      .filter(damage)
      .sort((a, b) => {
        const value = (u) =>
          u.cost * 2 +
          Number(magic(u) !== magic(team[0])) +
          traits.filter((t) => t.active && t.members.some((m) => m.id === u.id))
            .length +
          Number(u.range > 2);
        return value(b) - value(a);
      })[0]?.id;
  return {
    ids: team.map((u) => u.id),
    stars,
    holders,
    traits,
    active,
    secondary,
    score: est + active * 5 - offline * 90,
    price: team.reduce((sum, u) => sum + u.cost, 0),
  };
}

function extensions(data, state, ctx, board, base, ninth) {
  const names = new Set(board.map((u) => u.unit.name));
  const options = [];
  for (const u of ctx.list) {
    if (names.has(u.unit.name)) continue;
    const next = describe(data, state, ctx, [...board, u], base);
    const gains = next.traits.filter(
      (t) =>
        t.active &&
        t.step > (base.traits.find((p) => p.id === t.id)?.step ?? 0),
    );
    next.gains = gains.map((t) => t.id);
    options.push(next);
  }
  const winning = options.sort((a, b) => b.score - a.score);
  const top = winning.slice(0, 3);
  // The player's ninth may no longer be a top suggestion after a swap.
  const pinned = ninth && winning.find((p) => p.ids[8] === ninth);
  if (pinned && !top.includes(pinned)) top[2] = pinned;
  return top;
}

// Score a single replacement using the same rules as the generator. Only
// expand level-nine choices once the player commits to a specific edit.
function editor(data, raw) {
  const state = normalizeTree(data, raw);
  const ctx = searchContext(data, state);
  const available = new Map(ctx.list.map((u) => [u.unit.id, u]));
  function evaluate(ids, retained, expand) {
    if (
      !Array.isArray(ids) ||
      ids.length > 9 ||
      (state.carry && ids[0] !== state.carry) ||
      (state.tank && ids[1] !== state.tank)
    )
      return null;
    const board = ids.map((id) => available.get(id));
    if (
      board.some((u) => !u) ||
      !validRoster(
        board.map((u) => u.unit),
        state.level,
      )
    )
      return null;
    const core = board.slice(0, state.level);
    const base = describe(data, state, ctx, core, null, retained);
    if (!base || !Number.isFinite(base.score)) return null;
    if (!expand)
      return ids.length === 9 ? describe(data, state, ctx, board, base) : base;
    const options =
      state.level === 8 ? extensions(data, state, ctx, core, base, ids[8]) : [];
    return {
      base: { ...base, extensions: options },
      ninth: options.findIndex((p) => p.ids[8] === ids[8]),
    };
  }
  return { evaluate, available };
}

export function editBoard(data, raw, ids, retained = []) {
  return editor(data, raw).evaluate(ids, retained, true);
}

// Report real breakpoint changes rather than treating every extra unit
// with the same trait as an upgrade.
export function replacements(data, raw, plan, index) {
  if (!Number.isInteger(index) || !plan.ids[index]) return [];
  const { evaluate, available } = editor(data, raw);
  const retained = plan.holders.map((h) => h.unit);
  const old = new Map(plan.traits.map((t) => [t.id, t.step]));
  const choices = [];
  for (const id of available.keys()) {
    if (plan.ids.includes(id)) continue;
    const ids = plan.ids.with(index, id);
    const next = evaluate(ids, retained, false);
    if (!next) continue;
    const now = new Map(next.traits.map((t) => [t.id, t.step]));
    const changes = [];
    for (const key of new Set([...old.keys(), ...now.keys()])) {
      const before = old.get(key) || 0,
        after = now.get(key) || 0;
      if (before !== after) changes.push({ id: key, before, after });
    }
    const moved = next.holders.filter((h, i) => h.unit !== retained[i]);
    choices.push({
      id,
      ids,
      active: next.active,
      price: next.price,
      score: next.score,
      changes,
      moved,
      offline: next.traits
        .filter((t) => t.boosted && !t.active)
        .map((t) => t.id),
    });
  }
  return choices.sort(
    (a, b) =>
      a.offline.length - b.offline.length ||
      b.score - a.score ||
      a.price - b.price,
  );
}

export function generate(data, raw) {
  const state = normalizeTree(data, raw),
    ctx = searchContext(data, state);
  const level = state.level,
    pool = ctx.list.filter((u) => u.unit.cost <= 4);
  const leads = pool.filter((u) =>
    state.carry
      ? u.unit.id === state.carry
      : u.unit.cost === level - 4 && damage(u.unit) && !u.front,
  );
  const tanks = pool.filter((u) =>
    state.tank ? u.unit.id === state.tank : u.unit.cost === level - 4 && u.tank,
  );
  const results = [];
  for (const lead of leads)
    for (const tank of tanks) {
      const board = complete(ctx, [lead, tank], pool, level);
      if (!board) continue;
      const plan = describe(data, state, ctx, board);
      if (plan) results.push({ plan, board });
    }
  results.sort((a, b) => b.plan.score - a.plan.score);
  const selected = [];
  // Keep the alternatives useful even when several slots are interchangeable.
  for (const p of results) {
    if (
      selected.some(
        (s) =>
          s.plan.ids[state.carry ? 1 : 0] === p.plan.ids[state.carry ? 1 : 0],
      )
    )
      continue;
    selected.push(p);
    if (selected.length === 3) break;
  }
  return selected.map(({ plan, board }) => ({
    ...plan,
    extensions: level === 8 ? extensions(data, state, ctx, board, plan) : [],
  }));
}

// Row zero faces the opposing board. The protected side can be mirrored.
// Reserve the middle of the first row for the tank and split ranged threats.
export function position(data, plan) {
  const team = plan.ids.map((id) => data.units.find((u) => u.id === id));
  const slots = Array(28).fill("");
  function place(u, order) {
    const index = order.find((i) => !slots[i]);
    slots[index ?? slots.indexOf("")] = u.id;
  }
  const [carry, tank, ...flex] = team;
  place(tank, tank.id === "DA_Amumu19" ? [0] : [3]);
  const melee = [10, 11, 9, 12, 8, 13, 7];
  place(carry, isFront(carry) ? melee : [27]);
  const idle = flex.find((u) => u.id === "DA_Amumu19");
  if (idle) place(idle, [0]);
  const separated = slots[0] === "DA_Amumu19";
  const first = separated
    ? [5, 2, 4, 6, 11, 12, 10, 13]
    : [5, 1, 4, 2, 6, 0, 9, 11];
  const back = [21, 25, 23, 19, 16, 26, 22, 24, 18, 15, 20];
  for (const u of flex.sort(
    (a, b) =>
      Number(b.id === plan.secondary) - Number(a.id === plan.secondary) ||
      b.cost - a.cost,
  )) {
    if (u === idle) continue;
    if (isTank(u)) place(u, first);
    else if (isFront(u))
      place(u, separated ? [11, 12, 10, 9, 13, 5, 4] : melee);
    else place(u, back);
  }
  return slots;
}

export function buildsFor(data, plan) {
  return [plan.ids[0], plan.ids[1], plan.secondary]
    .filter(Boolean)
    .map((id, i) => {
      const u = data.units.find((u) => u.id === id);
      const held = plan.holders.find((h) => h.unit === id);
      const emblem = held ? data.emblems[held.trait].id : null;
      return {
        id,
        label: ["Carry", "Main tank", "Secondary"][i],
        emblem,
        items: u.build.slice(0, emblem ? 2 : 3),
      };
    });
}

// The client imports up to ten champion codes. Item and hex assignments
// are only present in Ledger links, never in the client team code.
export function teamCode(data, ids) {
  const codes = ids.map((id) => data.units.find((u) => u.id === id)?.code);
  if (
    !ids.length ||
    ids.length > 10 ||
    codes.some((code) => !/^[0-9A-F]{3}$/.test(code))
  )
    return "";
  return "02" + codes.join("").padEnd(30, "0") + "TFTSet19";
}
