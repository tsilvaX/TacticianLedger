// Public data behind the Set 19 comp/item pages and MetaTFT's ranked unit detail view.
const academy = "https://tftacademy.com";
export const rank = "CHALLENGER,DIAMOND,EMERALD,GRANDMASTER,MASTER,PLATINUM";
export const unitId = /^[A-Za-z0-9_]{2,64}$/;
const tags = ["ornns", "radiants"];
const knownTier = ["S", "A", "B", "C", "D", "X"];
const check = (value, why) => {
  if (!value) throw new Error(why);
};
async function request(url, html = false) {
  const r = await fetch(url, { signal: AbortSignal.timeout(8500) });
  check(r.ok, "Source HTTP " + r.status);
  return html ? r.text() : r.json();
}

export async function loadAcademy() {
  const read = (path) => request(academy + "/api/" + path + "?set=19");
  return academyData(
    ...(await Promise.all([
      request(academy + "/tierlist/comps", true),
      read("tierlist/comps"),
      read("tierlist/items"),
      read("assets/champions"),
      read("assets/items"),
    ])),
  );
}
export function academyData(
  html,
  { guides },
  { items_tierlists: lists },
  { champions },
  { items: assets },
) {
  const patch = html.match(/Patch (19\.\d+[a-z]?)/)?.[1];
  check(patch, "Unverified Academy patch");
  const units = {},
    items = {},
    ids = new Map();
  for (const c of champions.filter((c) => Number(c.set) === 19)) {
    check(unitId.test(c.apiName) && c.name, "Invalid champion");
    units[c.apiName] = {
      name: c.name,
      cost: c.cost,
      role: c.role || "",
      preferred: c.recommendedItems ?? [],
    };
    ids.set(c.id, c.apiName);
  }
  const tiers = {},
    tierDates = {},
    order = {};
  for (const kind of tags) {
    const list = lists
      .filter((l) => l.type === kind && Number(l.set) === 19)
      .sort((a, b) => b.updated.localeCompare(a.updated))[0];
    check(list?.tier?.S?.length, "Missing Academy item tier");
    tierDates[kind] = list.updated;
    for (const [tier, group] of Object.entries(list.tier)) {
      check(knownTier.includes(tier), "Unknown tier");
      for (const id of group) {
        check(!tiers[id], "Duplicate published tier");
        tiers[id] = tier;
        order[id] = group.indexOf(id);
      }
    }
  }
  for (const it of assets.filter((i) => Number(i.set) === 19)) {
    const key = it.apiName;
    if (!unitId.test(key)) continue;
    const type = it.type;
    items[key] = { name: it.name, type };
    if (tags.includes(type)) {
      items[key].tier = tiers[key] ?? null;
      items[key].order = order[key];
      items[key].holders = (it.recommendedChampions ?? [])
        .map((k) => ids.get(k))
        .filter(Boolean);
    }
  }
  check(
    Object.keys(tiers).length >= 40 &&
      Object.keys(tiers).every((k) => items[k]?.tier),
    "Incomplete item catalog",
  );
  // The public API also returns guides removed from the current tier list.
  const published = [
    ...new Set(
      Array.from(
        html.matchAll(/href="\/tierlist\/comps\/([a-z0-9-]+)"/g),
        (m) => m[1],
      ),
    ),
  ];
  const comps = published.map((slug) => {
    const g = guides.find(
      (g) => g.compSlug === slug && Number(g.set) === 19 && g.isPublic === true,
    );
    check(g, "Published comp missing from feed");
    const seen = new Set();
    const board = g.finalComp.map(
      ({ apiName: id, boardIndex: hex, items: gear, stars }) => {
        check(
          units[id] &&
            Number.isInteger(hex) &&
            hex >= 0 &&
            hex < 28 &&
            !seen.has(hex),
          "Invalid Academy position",
        );
        check(
          gear.every((key) => items[key]),
          "Unknown final board item",
        );
        seen.add(hex);
        return { id, hex, gear, stars };
      },
    );
    check(
      board.length &&
        /^[a-z0-9-]+$/.test(g.compSlug) &&
        knownTier.includes(g.tier),
      "Invalid Academy guide",
    );
    const alternatives = {};
    for (const alt of g.altBuilds ?? [])
      if (units[alt.apiName]) {
        alternatives[alt.apiName] = [
          ...(alternatives[alt.apiName] ?? []),
          ...(alt.items ?? []).filter((it) => items[it]),
        ];
      }
    const levels = (g.levelUpUnits || []).flatMap((p) => {
      const level = p.predecessors?.[0]?.match(/^TFT_Flex_Lv(7|8|9|10)$/)?.[1];
      return level && units[p.apiName]
        ? [{ level: Number(level), id: p.apiName }]
        : [];
    });
    check(
      board.some((p) => units[p.id].cost > 0) && units[g.mainChampion.apiName],
      "Missing carry",
    );
    return {
      levels,
      title: g.title.trim(),
      slug: g.compSlug,
      style: g.style,
      tier: g.tier,
      carry: g.mainChampion?.apiName,
      board,
      alternatives,
      updated: g.updated,
    };
  });
  check(
    comps.length >= 15 &&
      new Set(comps.map((c) => c.slug)).size === comps.length,
    "Incomplete Academy comps",
  );
  return { patch, checked: Date.now(), tierDates, comps, units, items };
}

export function statsUrl(id) {
  check(unitId.test(id), "Invalid unit");
  return (
    "https://api-hc.metatft.com/tft-stat-api/unit_detail_items?queue=1100&patch=current&days=3&rank=" +
    rank +
    "&permit_filter_adjustment=true&unit=" +
    id +
    "&num_items=3"
  );
}
export async function loadUnit(id) {
  return unitData(id, await request(statsUrl(id)));
}
// Save integer sums, not rounded averages. Avoid shipping the full source response.
function counts(row) {
  const { places } = row;
  check(
    places?.length === 8 &&
      places.every((n) => Number.isSafeInteger(n) && n >= 0),
    "Invalid placement histogram",
  );
  const n = places.reduce((s, v) => s + v, 0);
  check(
    n > 0 && (row.total === undefined || n === row.total),
    "Inconsistent sample",
  );
  return [
    n,
    places.reduce((s, v, i) => s + v * (i + 1), 0),
    places.slice(0, 4).reduce((s, v) => s + v, 0),
    places[0],
  ];
}
const patchName = (p) => p?.patch + (p?.b_patch_version || "");
export function unitData(id, raw) {
  const patch = patchName(raw.resolved_patch);
  check(
    raw.unit === id &&
      raw.queue_id === 1100 &&
      raw.num_items === 3 &&
      raw.tft_set === "TFTSet19",
    "Mismatched MetaTFT unit, set or queue",
  );
  check(
    /^19\.\d+[a-z]?$/.test(patch) &&
      [raw.item_games, raw.build_games].every(
        (list) => list?.length && list.every((g) => patchName(g) === patch),
      ),
    "Mixed MetaTFT patches",
  );
  check(
    raw.filter_adjustment?.rank_filter === rank &&
      !raw.filter_adjustment.override_applied,
    "Unexpected MetaTFT rank filter",
  );
  check(Number.isFinite(raw.updated) && raw.updated > 0, "Missing update time");
  const singles = {};
  for (const row of raw.items) {
    const id = row.itemName.match(/^([A-Za-z0-9_]+)-1$/)?.[1];
    if (id) singles[id] = counts(row);
  }
  const trios = [];
  for (const row of raw.builds) {
    const parts = row.buildNames.split("|");
    if (parts.length !== 3 || !parts.every((k) => unitId.test(k))) continue;
    trios.push([parts, ...counts(row)]);
  }
  return { unit: id, updated: raw.updated, patch, singles, trios };
}
