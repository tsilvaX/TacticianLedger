import { mergeGames } from "./stats.js";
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
  const r = await fetch(profileUrl(id), {
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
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

export function metaMatches(data, id) {
  const { summoner, matches } = data;
  if (
    summoner?.riot_id?.toLowerCase() !== id.toLowerCase() ||
    summoner.summoner_region?.toLowerCase() !== "na1" ||
    summoner.is_profile_hidden ||
    !Array.isArray(matches)
  )
    throw Error("Could not confirm public NA profile");
  // match_timestamp is the end of the lobby. Sort by start, like Riot and OP.GG.
  // The public trait suffix denotes a breakpoint, not a unit count. The public
  // damage and elimination counters are placeholders, even on winning boards.
  return matches
    .filter(
      (m) =>
        m.tft_set === "TFTSet19" &&
        [1090, 1100].includes(m.queue_id) &&
        /^NA1_\d+$/.test(m.riot_match_id) &&
        Number.isInteger(m.placement) &&
        m.placement >= 1 &&
        m.placement <= 8 &&
        Number.isFinite(m.match_timestamp) &&
        Number.isFinite(m.game_duration) &&
        m.game_duration > 0 &&
        Number.isInteger(m.summary?.level) &&
        Array.isArray(m.summary.units) &&
        m.summary.units.length &&
        m.summary.units.every(
          (u) => typeof u.character_id === "string" && Number.isInteger(u.tier),
        ),
    )
    .map((m) => ({
      mid: m.riot_match_id,
      time: m.match_timestamp - m.game_duration * 1000,
      endedAt: m.match_timestamp,
      queue: m.queue_id,
      set: 19,
      patch: m.patch,
      placement: m.placement,
      level: m.summary.level,
      gold_left: null,
      traits: [],
      units: m.summary.units.map((u) => ({
        character_id: u.character_id,
        tier: u.tier,
        items: u.itemNames?.length ?? 0,
      })),
    }));
}
async function metaGames(id) {
  const path = id.split("#").map(encodeURIComponent).join("/");
  const r = await fetch(
    "https://api.metatft.com/public/profile/lookup_by_riotid/NA1/" + path,
    { cache: "no-store", signal: AbortSignal.timeout(9000) },
  );
  if (!r.ok) throw Error("MetaTFT unavailable");
  return metaMatches(await r.json(), id);
}

// LoLCHESS returns the whole lobby. Only retain the requested player's board.
// Like MetaTFT, it gives the match end time and duration in seconds.
export function chessMatches(data, id) {
  if (!Array.isArray(data.matches)) throw Error("Missing LoLCHESS history");
  const games = [];
  for (const m of data.matches) {
    if (
      m.season !== "set19" ||
      m.shard !== "na1" ||
      ![1090, 1100].includes(m.queueId) ||
      !Number.isSafeInteger(m.matchId) ||
      !Number.isFinite(m.gameCreatedAt) ||
      !Number.isFinite(m.gameLength) ||
      m.gameLength <= 0
    )
      continue;
    const p = m.participants.find(
      (p) => (p.gameName + "#" + p.tagLine).toLowerCase() === id.toLowerCase(),
    );
    if (
      !p ||
      !Number.isInteger(p.placement) ||
      p.placement < 1 ||
      p.placement > 8 ||
      !Number.isInteger(p.level) ||
      !p.units?.length ||
      !p.units.every(
        (u) => typeof u.character_id === "string" && Number.isInteger(u.tier),
      )
    )
      continue;
    games.push({
      mid: "NA1_" + m.matchId,
      time: m.gameCreatedAt - m.gameLength * 1000,
      endedAt: m.gameCreatedAt,
      set: 19,
      patch: m.patchVersion,
      queue: m.queueId,
      placement: p.placement,
      level: p.level,
      gold_left: Number.isFinite(p.goldLeft) ? p.goldLeft : null,
      traits: (p.traits ?? [])
        .filter((t) => t.style > 0)
        .map((t) => ({
          name: t.name.replace(/^TFT19_|^DA_|19$/g, ""),
          count: t.num_units,
        })),
      units: p.units.map((u) => ({
        character_id: u.character_id,
        tier: u.tier,
        items: u.items?.length ?? 0,
      })),
    });
  }
  if (!games.length) throw Error("No LoLCHESS matches");
  return games;
}
async function chessGames(id) {
  const path = encodeURIComponent(id.replace("#", "-"));
  const r = await fetch(
    "https://tft.dakgg.io/api/v1/summoners/na1/" +
      path +
      "/matches?season=set19&page=1",
    { cache: "no-store", signal: AbortSignal.timeout(9000) },
  );
  if (!r.ok) throw Error("LoLCHESS unavailable");
  return chessMatches(await r.json(), id);
}

export async function publicHistory(id) {
  const providers = {
    MetaTFT: metaGames,
    LoLCHESS: chessGames,
    "OP.GG": publicGames,
  };
  const results = await Promise.allSettled(
    Object.values(providers).map((read) => read(id)),
  );
  const sources = Object.keys(providers).filter(
    (_, i) => results[i].status === "fulfilled",
  );
  if (!sources.length) throw results.at(-1).reason;
  const games = mergeGames(...results.map((r) => r.value ?? []));
  return {
    games,
    source: sources.join(" + "),
    partial: games.length > 0 && sources.length === 1,
  };
}
