import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const key = process.env.RIOT_API_KEY || process.env.API_KEY;
const files = {
  "/": "index.html",
  "/app.js": "app.js",
  "/stats.js": "stats.js",
  "/style.css": "style.css",
  "/king.svg": "king.svg",
  "/icons.js": "node_modules/lucide/dist/umd/lucide.min.js",
};
for (const name of ["dm-sans", "bricolage-grotesque"])
  files["/" + name + ".woff2"] =
    "node_modules/@fontsource-variable/" +
    name +
    "/files/" +
    name +
    "-latin-wght-normal.woff2";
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
createServer(async (req, res) => {
  const { pathname, searchParams: q } = new URL(req.url, "http://localhost");
  const json = (o) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(o));
  };
  try {
    if (pathname === "/status") return json({ ready: !!key });
    if (pathname === "/sync") {
      if (!key)
        return json({
          error: "Set RIOT_API_KEY in .env and restart the server.",
        });
      if (req.headers["x-ledger"] !== "sync") return res.writeHead(403).end();
      const region = q.get("region"),
        id = q.get("id") || "";
      if (
        !["americas", "europe", "asia", "sea"].includes(region) ||
        !/^[^#/]{1,30}#[\w\p{L}]{1,10}$/u.test(id) ||
        id.split("#").includes("..")
      )
        throw Error("Enter a valid Riot ID.");
      const { puuid } = await riot(
        region,
        "riot/account/v1/accounts/by-riot-id/" +
          id.split("#").map(encodeURIComponent).join("/"),
      );
      const root = "tft/match/v1/matches/";
      const ids = await riot(
        region,
        root + "by-puuid/" + encodeURIComponent(puuid) + "/ids?count=20",
      );
      const games = [];
      for (const mid of ids) {
        const { info } = await riot(
          region,
          root + encodeURIComponent(mid),
          86400000,
        );
        const p = info.participants.find((p) => p.puuid === puuid);
        if (p && [1090, 1100].includes(info.queue_id))
          games.push({
            mid,
            time: info.game_datetime,
            queue: info.queue_id,
            ...pick(p),
          });
      }
      return json({ games });
    }
    if (!Object.hasOwn(files, pathname)) return res.writeHead(404).end();
    res.setHeader(
      "Content-Type",
      {
        js: "text/javascript",
        css: "text/css",
        woff2: "font/woff2",
        svg: "image/svg+xml",
      }[pathname.split(".").pop()] || "text/html",
    );
    res.end(await readFile(files[pathname]));
  } catch (e) {
    json({ error: e.message });
  }
}).listen(process.env.PORT || 3000, process.env.HOST || "127.0.0.1");
function pick(p) {
  return Object.fromEntries(
    [
      "placement",
      "gold_left",
      "level",
      "players_eliminated",
      "total_damage_to_players",
      "units",
      "traits",
      "time_eliminated",
    ].map((k) => [k, p[k]]),
  );
}
