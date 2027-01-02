// Only individual Set 19 assets enter the solver. No team or tier-list records.
const validId = (id) =>
  typeof id === "string" && /^[A-Za-z0-9_]{3,70}$/.test(id);
const check = (condition) => {
  if (!condition) throw new Error("Incomplete Set 19 asset feed");
};
const set19 = (row) => Number(row.set) === 19;
export function packTree({ champions }, { traits }, { items }, patch) {
  check(/^19\.\d+[a-z]?$/.test(patch));
  const bands = {},
    gear = {},
    recipes = {},
    components = {},
    emblems = {},
    units = [];
  for (const t of traits.filter(set19)) {
    if (t.type === "unique" || t.apiName === "DA_MysticInstrument19") continue;
    const steps = [...new Set(t.breakpoints)].sort((a, b) => a - b);
    check(
      validId(t.apiName) &&
        t.name &&
        steps.length &&
        steps.every((n) => Number.isInteger(n) && n > 0),
    );
    bands[t.apiName] = { name: t.name, steps };
  }
  const ids = new Map(champions.filter(set19).map((c) => [c.id, c.apiName]));
  for (const i of items.filter(set19)) {
    if (i.type === "components") {
      check(validId(i.apiName) && i.name);
      components[i.apiName] = i.name;
    }
    if (
      i.type === "craftables" &&
      !/^DA_(Tacticians|ThiefsGloves)/.test(i.apiName)
    ) {
      check(validId(i.apiName) && i.name);
      gear[i.apiName] = i.name;
      recipes[i.apiName] = i.composition;
    }
    if (i.type !== "emblems") continue;
    check(
      validId(i.apiName) &&
        bands[i.trait] &&
        i.targetRules?.grantsTrait === i.trait &&
        i.targetRules.cannotEquipIfHasTrait === i.trait,
    );
    const preferred = i.recommendedChampions
      .map((id) => ids.get(id))
      .filter(Boolean);
    emblems[i.trait] = { id: i.apiName, preferred, stats: i.stats || {} };
  }
  for (const recipe of Object.values(recipes)) {
    check(
      recipe?.length === 2 &&
        recipe.every((id) => Object.hasOwn(components, id)),
    );
  }
  for (const c of champions.filter(set19)) {
    if (c.cost < 1 || c.cost > 5 || c.teamSizeContribution !== 1) continue;
    const links = Object.keys(c.traitContributions).filter((id) => bands[id]);
    const build = c.recommendedItems.filter((id) => gear[id]).slice(0, 5);
    check(
      validId(c.apiName) &&
        /^[0-9A-F]{3}$/.test(c.hexIndex) &&
        c.hexIndex !== "000" &&
        c.name &&
        c.role &&
        Number.isInteger(c.cost) &&
        c.stats?.range > 0 &&
        build.length >= 3 &&
        links.every((id) => c.traitContributions[id] === 1),
    );
    units.push({
      id: c.apiName,
      code: c.hexIndex,
      name:
        c.name === "Akali"
          ? "Akali " + (c.apiName.includes("KDA") ? "K/DA" : "TD")
          : c.name,
      cost: c.cost,
      role: c.role,
      range: c.stats.range,
      traits: links,
      build,
    });
  }
  check(
    units.length >= 85 &&
      new Set(units.map((u) => u.id)).size === units.length &&
      new Set(units.map((u) => u.code)).size === units.length &&
      Object.keys(emblems).length === 22 &&
      bands.DA_Jazz19 &&
      bands.DA_KDA19 &&
      bands.DA_Collab19,
  );
  units.sort((a, b) => a.id.localeCompare(b.id));
  return {
    patch,
    checked: Date.now(),
    units,
    bands,
    emblems,
    gear,
    recipes,
    components,
  };
}

export async function loadTree() {
  const get = async (path, json = true) => {
    const r = await fetch("https://tftacademy.com" + path, {
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw Error("Assets HTTP " + r.status);
    return json ? r.json() : r.text();
  };
  const [champions, traits, items, text] = await Promise.all([
    ...["champions", "traits", "items"].map((x) =>
      get("/api/assets/" + x + "?set=19"),
    ),
    get("/tierlist/items", false),
  ]);
  return packTree(
    champions,
    traits,
    items,
    text.match(/Patch (19\.\d+[a-z]?)/)?.[1],
  );
}
