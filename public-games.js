// Only read public match summaries. Never evaluate page code or store account identifiers.
function matchList(payload) {
  const marker = /"matches"\s*:\s*(?=\[\{"id":"[A-Z0-9]+_\d+")/.exec(payload);
  if (!marker) return [];
  const start = marker.index + marker[0].length;
  let depth = 0,
    quoted = false;
  for (let i = start; i < payload.length; i++) {
    const c = payload[i];
    if (quoted && c === "\\") {
      i++;
      continue;
    }
    if (c === '"') quoted = !quoted;
    if (quoted) continue;
    if (c === "[") depth++;
    if (c === "]" && --depth === 0)
      return JSON.parse(payload.slice(start, i + 1));
  }
  return [];
}
export function publicMatches(html) {
  const payload = Array.from(
    html.matchAll(
      /<script[^>]*>self\.__next_f\.push\((\[1,.*?\])\)<\/script>/gs,
    ),
    (m) => JSON.parse(m[1])[1],
  ).join("");
  return matchList(payload)
    .filter(
      (m) =>
        m.set === 19 &&
        [1090, 1100].includes(m.queueId) &&
        Number.isInteger(m.placement) &&
        m.placement >= 1 &&
        m.placement <= 8 &&
        m.startedAt &&
        m.units?.length,
    )
    .map((m) => ({
      mid: m.id,
      time: m.startedAt,
      queue: m.queueId,
      set: 19,
      patch: m.version,
      placement: m.placement,
      level: m.level,
      gold_left: m.goldLeft,
      // OP.GG public summaries use zeros even on known wins. Omit these counters.
      units: m.units.map((u) => ({
        character_id: u.key,
        tier: u.observedStar ?? u.star,
        items: u.items?.length ?? 0,
      })),
      traits: m.traits
        .filter((t) => t.style > 0)
        .map((t) => ({ name: t.name, count: t.count })),
    }))
    .sort((a, b) => b.time - a.time)
    .slice(0, 20);
}
export function profileUrl(id) {
  return (
    "https://op.gg/tft/summoners/na/" +
    id.split("#").map(encodeURIComponent).join("-")
  );
}
export async function publicGames(id) {
  const r = await fetch(profileUrl(id), { signal: AbortSignal.timeout(12000) });
  if (!r.ok)
    throw Error(
      r.status === 404 ? "No public NA profile" : "Profile unavailable",
    );
  const html = await r.text();
  const title = html
    .match(/<title>(.*?) - TFT stats/i)?.[1]
    ?.replace(" #", "#")
    .replaceAll("&#x27;", "'")
    .replaceAll("&amp;", "&");
  if (title?.toLowerCase() !== id.toLowerCase())
    throw Error("Could not confirm Riot ID");
  const games = publicMatches(html);
  if (!games.length) throw Error("No public Set 19 games");
  return games;
}
