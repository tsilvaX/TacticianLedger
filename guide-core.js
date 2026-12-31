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

export function builds(
  catalog,
  stats,
  player,
  key,
  { min = 100, sort = "avg", all = false } = {},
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
