import { sharedHistory } from "../archive.js";
import { publicHistory, chessPage } from "../public-games.js";
import { squad, mergeGames } from "../stats.js";
const key = process.env.RIOT_API_KEY || process.env.API_KEY;

const cache = new Map();
let next = 0;
async function riot(region, path, ttl = 300000) {
  const url = "https://" + region + ".api.riotgames.com/" + path;
  if (cache.get(url)?.until > Date.now()) return cache.get(url).value;
  if (next > Date.now() + 60000)
    throw Error("Sync busy. Try again in a minute.");
  const delay = Math.max(0, next - Date.now());
  next = Date.now() + delay + 1300;
  const value = (async () => {
    await new Promise((resolve) => setTimeout(resolve, delay));
    const r = await fetch(url, {
      cache: "no-store",
      headers: { "X-Riot-Token": key },
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok)
      throw Error(
        {
          404: "Check Riot ID and region.",
          403: "Riot rejected the key. Check expiry.",
          429: "Riot rate limit. Try again later.",
        }[r.status] || "Riot request failed " + r.status,
      );
    return r.json();
  })();
  if (cache.size >= 600) cache.delete(cache.keys().next().value);
  cache.set(url, { value, until: Date.now() + ttl });
  try {
    return await value;
  } catch (e) {
    cache.delete(url);
    throw e;
  }
}

async function riotGames(id, region) {
  const { puuid } = await riot(
    region,
    "riot/account/v1/accounts/by-riot-id/" +
      id.split("#").map(encodeURIComponent).join("/"),
  );
  const root = "tft/match/v1/matches/";
  const ids = await riot(
    region,
    root + "by-puuid/" + encodeURIComponent(puuid) + "/ids?count=20",
    0,
  );
  const games = [];
  for (const mid of ids) {
    const { info } = await riot(
      region,
      root + encodeURIComponent(mid),
      86400000,
    );
    const p = info.participants.find((p) => p.puuid === puuid);
    if (
      p &&
      Number(info.tft_set_number) === 19 &&
      [1090, 1100].includes(info.queue_id)
    )
      games.push({
        mid,
        set: 19,
        time: info.game_datetime,
        endedAt: info.game_datetime + info.game_length * 1000,
        patch: info.game_version?.match(/\b19\.\d+/)?.[0],
        queue: info.queue_id,
        ...pick(p),
      });
  }

  return games;
}
function pick(p) {
  const result = Object.fromEntries(
    [
      "placement",
      "gold_left",
      "level",
      "players_eliminated",
      "total_damage_to_players",
      "units",
      "traits",
    ].map((k) => [k, p[k]]),
  );
  result.units = p.units.map(({ character_id, tier, itemNames = [] }) => ({
    character_id,
    tier,
    itemNames,
    items: itemNames.length,
  }));
  result.traits = p.traits.map(({ name, num_units }) => ({ name, num_units }));
  return result;
}

export async function sync(q) {
  const region = q.get("region"),
    id = q.get("id")?.trim();
  if (!id) return { riot: !!key };
  if (
    !["americas", "europe", "asia", "sea"].includes(region) ||
    !/^[:\p{L}\p{N} _.'-]{1,30}#[\p{L}\p{N}_]{1,10}$/u.test(id) ||
    id.split("#").includes("..")
  )
    return { error: "Check Riot ID and region." };
  const known = squad.find((s) => s.toLowerCase() === id.toLowerCase());
  if (q.has("page")) {
    const page = Number(q.get("page"));
    if (region !== "americas" || !Number.isSafeInteger(page) || page < 2)
      return { error: "Invalid history page." };
    try {
      return await chessPage(known ?? id, page);
    } catch {
      return { error: "Older games unavailable." };
    }
  }
  const result = await readLive(known ?? id, region, known);
  return known && region === "americas" ? sharedHistory(known, result) : result;
}
async function readLive(id, region, known) {
  let riotHistory = [];
  // Never expose a general-purpose Riot proxy in a public deployment.
  if (key && (!process.env.VERCEL || (known && region === "americas"))) {
    try {
      const games = await riotGames(id, region);
      if (games.length && region !== "americas")
        return { source: "Riot", games };
      riotHistory = games;
    } catch (e) {
      console.warn("Riot sync unavailable", e.message);
      if (region !== "americas")
        return { error: "Riot sync failed. Check region and key." };
    }
  }
  if (region !== "americas")
    return {
      error: "Public sync supports NA. Import Riot JSON for other servers.",
    };
  try {
    const data = await publicHistory(known ?? id);
    if (riotHistory.length) data.games = mergeGames(data.games, riotHistory);
    return data;
  } catch (e) {
    if (riotHistory.length) return { source: "Riot", games: riotHistory };
    return {
      error:
        e.message === "No public NA profile"
          ? "No public NA games yet."
          : "Set 19 profile unavailable. Saved matches kept.",
    };
  }
}
export default async function handler(req, res) {
  const q = new URL(req.url, "https://localhost").searchParams;
  if (req.method !== "GET") return res.status(405).end();
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  res.setHeader("Vercel-CDN-Cache-Control", "no-store");
  const data = await sync(q);
  res.status(200).json(data);
}
