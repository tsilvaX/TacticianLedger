# Tactician Ledger

Set 19 TFT stats for a small NA squad. Run on Node 24 with `npm ci` and `npm start`. Open http://127.0.0.1:3000. Run `npm test` for scoring, migration and data checks. With the local server running, `node tools/check-ui.js` checks history migration, paging and bedroom controls against an isolated fixture. Set `CHROMIUM_PATH` if your Chromium executable is outside `/usr/bin/chromium`. `npm run build` creates static assets in dist. Vercel also serves api/sync.js.

## Matches

The default squad is in stats.js. The app immediately displays the bundled snapshot or the browser's saved matches. Every visit and reload checks the squad for new results, skipping manual imports. Refresh checks on demand. The sync endpoint and browser bypass caches for current histories. The browser archives every available Set 19 ranked and normal game, newest first. Choose 5, 10, 20, 50, 100, 200 or all games. The game limit applies after the queue filter. Short histories use the actual number of games. Empty profiles keep their slot and receive no rank or titles.

NA public sync checks [MetaTFT](https://www.metatft.com/), [LoLCHESS](https://lolchess.gg/) and [OP.GG](https://op.gg/tft/) in parallel and merges by Riot match ID. The initial snapshot includes all available LoLCHESS pages for the default roster. The browser fetches older pages on first sync for new players and fills gaps after a long absence. The archive and the completed history count are stored together in IndexedDB, with localStorage as a fallback. All games means the records the trackers or imports have supplied. Clearing browser storage removes local history. Trackers can lag or omit games. A delayed or failed response leaves newer saved games intact. The UI shows the latest game time separately from the refresh status. Only data from the requested player is kept. Unreported gold, damage and knockouts are not treated as zero.

The leaderboard shows solo and shared lobbies. Filter by player or shared games, then expand a player's row for the final units, costs and stars. Head to head shows the selected pair's shared games. Manage squad supports local Riot Match V1 JSON imports and a separate demo.

The server can optionally use RIOT_API_KEY (or API_KEY) from a private .env or Vercel production Secret. Hosted Riot access is limited to the configured Americas squad. Public NA sync needs no key. Squad links include only Riot IDs and regions. Local additions, imports, removals and pins stay in that browser.

Regenerate the bundled public data with `npm run data:matches`. Review the diff before committing. Run `npm run data:catalog` to refresh the Set 19 build references from [TFT Academy](https://tftacademy.com/tierlist/comps) and champion metadata from [Riot Data Dragon](https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/tft-champion.json). Both commands need network access. The game patch and the Data Dragon asset version use different numbering.

## Podiums and rooms

LP Royalty uses the current ranked ladder score from MetaTFT. Top 4 Tenants ranks by top-four rate and shows the number of top fours over games played. Most Flexible counts distinct recognized builds. Both recent podiums use up to 20 ranked and normal games combined, independently of the table filters. Equal scores favor more games in that window, then a better average placement and finally Riot ID.

Click a player to visit their room. The framed title, monitor and unit shelf use the current table filters. Pin any earned title to put it on the wall. The leaderboard shows three titles, the profile features at most six, and the expandable archive keeps every other earned title available. The four original chibi rigs stay attached to their Riot IDs. The renamed account oink oink#6874 keeps its saved history and pinned title. The WebP sheet holds the illustrated faces. Casual clothes are drawn with SVG in outfits.js. The rigs use the same coordinates for canvas and SVG. No photographs ship with the app.

Lineup shows the full squad, including unranked players. Click a character to visit their room. The characters blink and breathe while standing still. Pause or resume from the home banner, the lineup, or by tapping the character in a room. Reduced motion starts the characters in a still pose.

## Titles

Players with three or more filtered games can earn every applicable shared title. Click a player to see requirements, pin a title, inspect frequent picks and view individual final boards. Awards has the exclusive and shared lists plus a searchable build index.

* Build matches estimate final board similarity with a 60% reference-unit minimum, carry/core checks and extra weight for itemized core units. The last board is evidence of the comp, not a record of actual shop rolls.
* Reroll boards have two low-cost three-stars, a low-cost three-star with two or more items, or an invested carry on a matched reroll guide. Unit-specific reroll titles require hitting that low-cost three-star in two games. Carry and trait frequency counts each game once.
* Exclusive titles rank by cumulative result within the selected sample. Ties use the latest qualifying game, then Riot ID. No qualifying score leaves an award vacant. Each browser recalculates from the selected roster, queue and sample. Only common match IDs count in rivalries.
