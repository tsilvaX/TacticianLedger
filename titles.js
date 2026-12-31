import { catalog } from "./catalog.js";
const champs = catalog.champions;
const aliases = new Map(
  Object.keys(champs).map((k) => [
    k.replace(/^DA_/, "").replace("19", "").replaceAll("_", "").toLowerCase(),
    k,
  ]),
);
export function championId(raw) {
  if (champs[raw]) return raw;
  return (
    aliases.get(
      String(raw)
        .replace(/^TFT19_/i, "")
        .replace(/[^a-z0-9]/gi, "")
        .toLowerCase(),
    ) ?? raw
  );
}
export function board(game) {
  const units = game.units
    .map((u) => ({ ...u, id: championId(u.character_id) }))
    .filter((u) => champs[u.id]);
  const ids = new Set(units.map((u) => u.id));
  const built = new Set(
    units.filter((u) => u.tier >= 3 || u.items >= 2).map((u) => u.id),
  );
  const rolled = new Set(
    units.filter((u) => u.tier >= 3 && champs[u.id].cost <= 3).map((u) => u.id),
  );
  let comp = null,
    best = -1;
  for (const c of catalog.comps) {
    const overlap = c.units.filter((id) => ids.has(id)).length;
    const anchor = ids.has(c.carry);
    const core = c.core.filter((id) => built.has(id)).length;
    if (
      overlap < Math.max(4, c.units.length * 0.6) ||
      (!anchor && core < 2) ||
      (!core && !built.has(c.carry))
    )
      continue;
    const score =
      (2 * overlap) / (c.units.length + ids.size) +
      0.09 * core +
      0.18 * Number(built.has(c.carry)) +
      0.05 * Number(anchor);
    if (score > best) {
      comp = c;
      best = score;
    }
  }
  const reroll =
    rolled.size >= 2 ||
    units.some((u) => rolled.has(u.id) && u.items >= 2) ||
    Boolean(comp?.style.includes("Reroll") && built.has(comp.carry));
  return {
    ...game,
    comp,
    reroll,
    built,
    rolled,
    stars: units.filter((u) => u.tier >= 3).length,
  };
}
function frequency(games, keys) {
  const results = new Map();
  for (const g of games)
    for (const key of new Set(keys(g))) {
      if (!key) continue;
      if (!results.has(key)) results.set(key, []);
      results.get(key).push(g);
    }
  return Array.from(results, ([key, hits]) => ({
    key,
    hits,
    count: hits.length,
    avg: hits.reduce((sum, g) => sum + g.placement, 0) / hits.length,
  })).sort((a, b) => b.count - a.count || a.avg - b.avg);
}
export function analyze(games) {
  return {
    builds: frequency(games, (g) => [g.comp]),
    units: frequency(games, (g) => g.built),
    rolls: frequency(games, (g) => g.rolled),
    traits: frequency(games, (g) =>
      (g.traits ?? []).filter((t) => t.count >= 3).map((t) => t.name),
    ),
    reroll: games.filter((g) => g.reroll).length,
  };
}
const specials = [
  [
    "Send Jhin Pics",
    "Most Jhin boards with 2+ items",
    "camera",
    (g) =>
      Number(
        g.units.some(
          (u) => championId(u.character_id) === "DA_Jhin19" && u.items >= 2,
        ),
      ),
  ],
  ["Alt + F8", "Most eighths", "skull", (g) => Number(g.placement === 8)],
  [
    "Generational Wealth",
    "Most gold left in bot fours",
    "coins",
    (g) => (g.placement > 4 ? g.gold_left : 0),
    "g",
  ],
  [
    "D Key on Life Support",
    "Most three-star units",
    "keyboard",
    (g) => g.stars,
  ],
  ["LP Landlord", "Most wins", "crown", (g) => Number(g.placement === 1)],
  [
    "One Off, I Swear",
    "Most fifths",
    "unplug",
    (g) => Number(g.placement === 5),
  ],
  [
    "We Have Chosen at Home",
    "Most 1★ units holding 3 items in bot fours",
    "package-open",
    (g) =>
      g.placement > 4
        ? g.units.filter((u) => u.tier === 1 && u.items >= 3).length
        : 0,
  ],
  [
    "My Bad, Wrong Side",
    "Most bot fours after hitting 3★",
    "rotate-ccw",
    (g) => Number(g.placement > 4 && g.stars > 0),
  ],
  ["No Scout No Pivot", "Most games on one build", "eye-off", null],
];
// The same evidence drives the holder, the race display and profile drill-downs.
export function titleRace(players, index) {
  const [, , , score, suffix = ""] = specials[index];
  return players
    .map((player) => {
      const best = player.builds[0];
      const games = score ? player.games : (best?.hits ?? []);
      const scores = score ? games.map(score) : games.map(() => 1);
      const hits = games.filter((_, i) => scores[i] > 0);
      const missing = scores.some((v) => v == null);
      const value = missing ? null : scores.reduce((a, b) => a + b, 0);
      const eligible = player.n >= 3 && value >= (score ? 1 : 2);
      const last = hits[0]?.time ?? 0;
      const detail = missing
        ? "Incomplete data"
        : String(value) +
          suffix +
          (!score && best ? " × " + best.key.name : "");
      return { player, value, eligible, last, detail, hits };
    })
    .sort(
      (x, y) =>
        Number(y.eligible) - Number(x.eligible) ||
        (y.value ?? -1) - (x.value ?? -1) ||
        y.last - x.last ||
        (x.player.id < y.player.id ? -1 : 1),
    );
}
export function exclusiveAwards(players) {
  return specials.map(([name, rule, icon], index) => {
    const winner = titleRace(players, index).find((r) => r.eligible);
    const detail = winner?.detail ?? "";
    const title = {
      key: "exclusive:" + icon,
      name,
      rule,
      icon,
      exclusive: true,
      detail,
      holders: winner ? [winner.player] : [],
    };
    if (winner) winner.player.titles.push(title);
    return title;
  });
}
export function assignTitles(players, rules) {
  const shared = new Map();
  for (const p of players) {
    p.titles = [];
    const add = (key, name, icon, rule, detail, kind = "Style") => {
      const t = { key, name, icon, rule, detail, kind };
      p.titles.push(t);
      if (!shared.has(key)) shared.set(key, { ...t, holders: [] });
      shared.get(key).holders.push(p);
    };
    if (p.n < 3) continue;
    const min = Math.max(2, Math.ceil(p.n * 0.15));
    for (const { key, count } of p.builds)
      if (count >= min)
        add(
          "comp:" + key.slug,
          key.name + " OTP",
          "layers",
          "Same estimated build in 15%+ of games, at least twice",
          count + "/" + p.n,
          "Comp",
        );
    for (const { key, count } of p.rolls)
      if (count >= 2)
        add(
          "roll:" + key,
          champs[key].name + " Reroll",
          "dices",
          "Hit this low-cost 3★ in at least two games",
          count + "/" + p.n,
          "Unit",
        );
    if (p.reroll >= Math.ceil(p.n * 0.4))
      add(
        "reroll",
        "Reroll Addict",
        "refresh-cw",
        "Reroll boards in at least 40% of games",
        p.reroll + "/" + p.n,
      );
    for (const { key, count } of p.units)
      if (count >= Math.max(2, Math.ceil(p.n * 0.25)))
        add(
          "unit:" + key,
          champs[key].name + " Merchant",
          "shopping-cart",
          "2+ items or 3★ on this unit in 25%+ of games, at least twice",
          count + "/" + p.n,
          "Unit",
        );
    for (const { key, count } of p.traits)
      if (count >= Math.max(2, Math.ceil(p.n * 0.4)))
        add(
          "trait:" + key,
          key + " Loyalist",
          "heart",
          "3+ units in this trait in 40%+ of games, at least twice",
          count + "/" + p.n,
          "Trait",
        );
    rules.forEach(([name, rule, icon, , threshold], i) => {
      if (p.values[i] != null && p.values[i] >= threshold)
        add(
          "stat:" + i,
          name,
          icon,
          rule,
          i >= 10 || [0, 3, 6, 8, 9].includes(i)
            ? Math.round(p.values[i] * 100) + "%"
            : +p.values[i].toFixed(2),
        );
    });
  }
  const exclusive = exclusiveAwards(players);
  return {
    exclusive,
    shared: [...shared.values()].sort(
      (x, y) => y.holders.length - x.holders.length,
    ),
  };
}
