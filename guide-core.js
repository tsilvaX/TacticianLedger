export const tierOrder = "SABCDX";
export const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
export const average = (row) => (row ? row[1] / row[0] : Infinity);

export function lineup(catalog, comp) {
  // Some boards intentionally field three copies of one champion.
  const ids = new Set();
  return [...comp.board]
    .sort(
      (a, b) =>
        Number(b.id === comp.carry) - Number(a.id === comp.carry) ||
        b.gear.length - a.gear.length ||
        b.hex - a.hex,
    )
    .filter(({ id }) => {
      if (ids.has(id) || catalog.units[id].cost <= 0) return false;
      ids.add(id);
      return true;
    });
}

export function coreUnits(catalog, comp) {
  return lineup(catalog, comp).filter(
    (p) =>
      p.id === comp.carry ||
      p.gear.length >= 2 ||
      comp.alternatives[p.id]?.length,
  );
}

// Use Academy evidence alone for discovery. A statistical sample on an
// incidental board unit shouldn't turn that comp into an artifact match.
export function artifactMatches(catalog, comp, keys) {
  const matches = [];
  const players = lineup(catalog, comp);
  for (const key of keys) {
    const item = catalog.items[key];
    if (item?.type !== "ornns" || !item.tier) continue;
    for (const p of players) {
      const fit = academyFit(catalog, comp, p, key);
      const carry = p.id === comp.carry;
      if (!fit || (fit !== "Guide" && !carry && p.gear.length < 3)) continue;
      matches.push({ key, id: p.id, fit, carry, tier: item.tier });
    }
  }
  return matches.sort(
    (a, b) =>
      Number(b.fit === "Guide") - Number(a.fit === "Guide") ||
      tierOrder.indexOf(a.tier) - tierOrder.indexOf(b.tier) ||
      Number(b.carry) - Number(a.carry),
  );
}

// Never pool observations with expert rankings into an invented score.
export function academyFit(catalog, comp, player, key) {
  if (player.gear.includes(key) || comp.alternatives[player.id]?.includes(key))
    return "Guide";
  if (
    catalog.items[key].holders?.includes(player.id) ||
    catalog.units[player.id].preferred.includes(key)
  )
    return "Academy";
  return "";
}

export function recommendations(catalog, comp, stats, keys, focus = "") {
  const main = new Set(coreUnits(catalog, comp).map((p) => p.id));
  const players = lineup(catalog, comp).filter((p) => !focus || p.id === focus);
  const choices = [];
  for (const key of keys) {
    const item = catalog.items[key];
    const holders = players.map((player) => {
      const fit = academyFit(catalog, comp, player, key);
      const info = stats[player.id];
      const row =
        (focus || fit || main.has(player.id)) &&
        info?.patch === catalog.patch &&
        info.unit === player.id
          ? info.singles[key]
          : null;
      // Break ties using placement only for samples of at least 100 games.
      const stable = row?.[0] >= 100;
      const core = main.has(player.id);
      const priority =
        fit === "Guide"
          ? 0
          : fit === "Academy"
            ? core
              ? 1
              : 2
            : stable
              ? 3
              : 4;
      return {
        key,
        id: player.id,
        fit: fit || (stable ? "Stats" : ""),
        row,
        priority,
        tier: item.tier,
        stable,
      };
    });
    holders.sort(compare);
    if (holders.length) choices.push({ ...holders[0], holders });
  }
  return choices.sort(compare);
}

function compare(a, b) {
  const av = (x) => (x.stable ? average(x.row) : Infinity);
  return (
    a.priority - b.priority ||
    tierOrder.indexOf(a.tier) - tierOrder.indexOf(b.tier) ||
    av(a) - av(b) ||
    (b.row?.[0] || 0) - (a.row?.[0] || 0)
  );
}

export function removedItems(base, other) {
  // Subtract multisets so a second identical item still counts as a swap.
  const left = [...other];
  return base.filter((key) => {
    const index = left.indexOf(key);
    if (index === -1) return true;
    left.splice(index, 1);
    return false;
  });
}

// The guide and each distinct one-slot replacement use independent, exact
// published samples. Do not infer a missing trio from single-item averages.
export function guideSwaps(
  catalog,
  data,
  player,
  key,
  { min = 100, locked = [] } = {},
) {
  if (
    !key ||
    !player ||
    player.gear.length !== 3 ||
    player.gear.includes(key) ||
    ![key, ...player.gear].every((id) => Object.hasOwn(catalog.items, id)) ||
    !data ||
    data.unit !== player.id ||
    data.patch !== catalog.patch
  )
    return [];
  const rows = [{ out: null, gear: player.gear }];
  for (const out of new Set(player.gear)) {
    const keep = removedItems(player.gear, [out]);
    rows.push({ out, keep, gear: [key, ...keep] });
  }
  const signature = (ids) => ids.slice().sort().join("|");
  const wanted = new Map(rows.map((r) => [signature(r.gear), r]));
  for (const [ids, n, sum, top] of data.trios) {
    const match = wanted.get(signature(ids));
    if (!match) continue;
    match.row = match.row === undefined ? [n, sum, top] : null;
  }
  for (const result of rows) {
    if (!result.out || !result.row) continue;
    if (removedItems(locked, result.keep).length) result.blocked = "locked";
    else if (result.row[0] < min) result.blocked = "sample";
    else if (result.keep.some((id) => catalog.items[id].type !== "craftables"))
      result.blocked = "special";
  }
  return rows;
}

export function builds(
  catalog,
  stats,
  player,
  key,
  { min = 100, sort = "avg", all = false, locked = [] } = {},
) {
  if (!stats || stats.unit !== player.id || stats.patch !== catalog.patch)
    return [];
  const options = [];
  for (const [gear, n, sum, top] of stats.trios) {
    if (
      n < min ||
      (key && !gear.includes(key)) ||
      !gear.every((id) => catalog.items[id])
    )
      continue;
    const others = removedItems(gear, key ? [key] : []);
    if (locked.length && removedItems(locked, others).length) continue;
    if (!all && !others.every((id) => catalog.items[id].type === "craftables"))
      continue;
    const out = removedItems(player.gear, gear);
    options.push({
      gear: key ? [key, ...others] : gear,
      out,
      row: [n, sum, top],
    });
  }
  return options.sort(
    (a, b) =>
      (sort === "keep" ? a.out.length - b.out.length : 0) ||
      (sort === "games" ? b.row[0] - a.row[0] : 0) ||
      average(a.row) - average(b.row) ||
      b.row[0] - a.row[0],
  );
}

export function matchItems(items, keys, term) {
  const query = normalize(term);
  const names = (k) => normalize(items[k].name.replace(/^Radiant /, ""));
  if (!query) return keys;
  const exact = keys.filter(
    (k) => names(k) === query || normalize(items[k].name) === query,
  );
  return exact.length
    ? exact
    : keys.filter(
        (k) =>
          names(k).includes(query) || normalize(items[k].name).includes(query),
      );
}

// Preserve the offer table's order. Only compare published trios on the
// recommended unit, unless the player has explicitly fixed a holder.
export function compareTrios(
  catalog,
  comp,
  stats,
  ranked,
  holder,
  settings = {},
) {
  const players = lineup(catalog, comp);
  return ranked.map((offer) => {
    const id = holder || (offer.fit ? offer.id : "");
    const player = players.find((p) => p.id === id);
    const key = offer.key;
    if (!player) return { key, reason: "holder" };
    const data = stats[id];
    const base = { key, player };
    if (!data || data.patch !== catalog.patch || data.unit !== id)
      return { ...base, reason: "data" };
    const rows = builds(catalog, data, player, key, settings);
    if (rows.length) return { ...base, best: rows[0], total: rows.length };
    if (
      (settings.min ?? 100) > 1 &&
      builds(catalog, data, player, key, { ...settings, min: 1 }).length
    )
      return { ...base, reason: "sample" };
    if (
      !settings.all &&
      builds(catalog, data, player, key, { ...settings, min: 1, all: true })
        .length
    )
      return { ...base, reason: "partners" };
    return { ...base, reason: settings.locked?.length ? "locks" : "missing" };
  });
}

// A share link describes the choices in the anvil. It never chooses the
// winning item, changes game sample filters, or attaches browser preferences.
export function offerPath(comp, kind, offers, focus) {
  const q = new URLSearchParams({ comp: comp.slug });
  if (kind === "radiants") q.set("mode", kind);
  if (offers.length) q.set("offers", offers.join(","));
  if (focus) q.set("holder", focus);
  return "/anvil?" + q;
}
export function sharedOffer(catalog, comp, search) {
  const q = new URLSearchParams(search);
  if (q.get("comp") !== comp.slug) return null;
  const kind = q.get("mode") || "ornns";
  const offers = q.get("offers")?.split(",") ?? [];
  const focus = q.get("holder") || "";
  if (
    !["ornns", "radiants"].includes(kind) ||
    (focus && !lineup(catalog, comp).some((u) => u.id === focus)) ||
    offers.length > 4 ||
    new Set(offers).size !== offers.length ||
    offers.some(
      (key) =>
        !Object.hasOwn(catalog.items, key) ||
        catalog.items[key].type !== kind ||
        !catalog.items[key].tier,
    )
  )
    return null;
  return { kind, offers, focus };
}
