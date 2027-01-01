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
// Keep catalog IDs only, never an item object or other player information.
function gear(items) {
  if (!Array.isArray(items)) return { items: 0 };
  const itemNames = items
    .map((i) => (typeof i === "string" ? i : i?.key))
    .filter((id) => typeof id === "string" && /^[A-Za-z0-9_]{2,100}$/.test(id));
  return { items: items.length, ...(itemNames.length ? { itemNames } : {}) };
}
// OP.GG reuses item objects in its serialized match list. Only accept a
// direct index into that same list, before filtering or sorting any games.
function publicGear(items, matches) {
  if (!Array.isArray(items)) return gear(items);
  return gear(
    items.map((item) => {
      if (typeof item !== "string" || !item.startsWith("$")) return item;
      const ref =
        /^\$[0-9a-f]+:\d+:props:data:matches:matches:(\d+):units:(\d+):items:(\d+)$/.exec(
          item,
        );
      if (!ref) return null;
      return matches[+ref[1]]?.units?.[+ref[2]]?.items?.[+ref[3]];
    }),
  );
}
export function publicMatches(html) {
  const payload = Array.from(
    html.matchAll(
      /<script[^>]*>self\.__next_f\.push\((\[1,.*?\])\)<\/script>/gs,
    ),
    (m) => JSON.parse(m[1])[1],
  ).join("");
  const matches = matchList(payload);
  return matches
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
        ...publicGear(u.items, matches),
      })),
      traits: m.traits
        .filter((t) => t.style > 0)
        .map((t) => ({ name: t.name, count: t.count })),
    }))
    .sort((a, b) => b.time - a.time);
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
      before:
        m.queue_id === 1100
          ? rankedRating({
              num_games: 1,
              rating_numeric: m.summary.player_rating_numeric,
              rating_text: m.summary.player_rating,
            })
          : null,
      placement: m.placement,
      level: m.summary.level,
      gold_left: null,
      traits: [],
      units: m.summary.units.map((u) => ({
        character_id: u.character_id,
        tier: u.tier,
        ...gear(u.itemNames),
      })),
    }));
}
export function rankedRating(ranked) {
  if (!ranked?.num_games || !Number.isFinite(ranked.rating_numeric))
    return null;
  const parts = /^([A-Z]+)(?: (IV|III|II|I))? (\d+) LP$/.exec(
    ranked.rating_text,
  );
  if (!parts) return null;
  const tier = parts[1][0] + parts[1].slice(1).toLowerCase();
  return {
    score: ranked.rating_numeric,
    label: tier + (parts[2] ? " " + parts[2] : "") + " · " + parts[3] + " LP",
  };
}
async function metaGames(id) {
  const path = id.split("#").map(encodeURIComponent).join("/");
  const r = await fetch(
    "https://api.metatft.com/public/profile/lookup_by_riotid/NA1/" + path,
    { cache: "no-store", signal: AbortSignal.timeout(9000) },
  );
  if (!r.ok) throw Error("MetaTFT unavailable");
  const data = await r.json();
  const games = metaMatches(data, id);
  const rating = rankedRating(data.ranked);
  const latest = games.find((g) => g.queue === 1100);
  return { games, rating, ratingMid: rating && latest?.mid };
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
      // Only store the intersection, without any opponents' IDs or boards.
      contested: p.units
        .filter(
          (u) =>
            u.items?.length >= 2 &&
            m.participants.some(
              (other) =>
                other !== p &&
                other.units?.some(
                  (v) =>
                    v.character_id === u.character_id && v.items?.length >= 2,
                ),
            ),
        )
        .map((u) => u.character_id),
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
        ...gear(u.items),
      })),
    });
  }
  if (
    !games.length &&
    data.matches.some(
      (m) => m.season === "set19" && [1090, 1100].includes(m.queueId),
    )
  )
    throw Error("No matching player on page");
  return games;
}
export async function chessPage(id, page = 1) {
  const path = encodeURIComponent(id.replace("#", "-"));
  const r = await fetch(
    "https://tft.dakgg.io/api/v1/summoners/na1/" +
      path +
      "/matches?season=set19&page=" +
      page,
    { cache: "no-store", signal: AbortSignal.timeout(9000) },
  );
  if (!r.ok) throw Error("LoLCHESS unavailable");
  const data = await r.json();
  if (data.meta?.page !== page) throw Error("Incorrect history page");
  return {
    games: chessMatches(data, id),
    archive: { total: data.meta.totalCount, size: data.meta.perPage },
  };
}

export async function publicHistory(id) {
  const providers = {
    MetaTFT: metaGames,
    LoLCHESS: chessPage,
    "OP.GG": async (id) => ({ games: await publicGames(id) }),
  };
  const results = await Promise.allSettled(
    Object.values(providers).map((read) => read(id)),
  );
  const sources = Object.keys(providers).filter(
    (_, i) => results[i].status === "fulfilled",
  );
  if (!sources.length) throw results.at(-1).reason;
  const games = mergeGames(...results.map((r) => r.value?.games ?? []));
  return {
    games,
    rating: results[0].value?.rating,
    ratingMid: results[0].value?.ratingMid,
    archive: results[1].value?.archive,
    source: sources.join(" + "),
    partial: games.length > 0 && sources.length === 1,
  };
}
