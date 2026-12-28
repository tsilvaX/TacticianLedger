# Tactician Ledger

Set 19 TFT stats for a small NA squad. Run on Node 24 with `npm ci` and `npm start`. Open http://127.0.0.1:3000. Run `npm test` for scoring, migration and data checks. `npm run build` creates static assets in dist. Vercel also serves api/sync.js.

## Matches

The default squad is in stats.js. The initial OP.GG snapshot contains public ranked and normal results for those IDs, up to 20 per person. Empty profiles keep their slot but get no rank or titles. Results are cached in local storage. On page load, the default squad refreshes if the last check is over ten minutes old. Manage squad supports manual sync, local Riot Match V1 JSON imports and a separate simulated demo. Sync will keep a newer local result if public data is behind. Public profiles may lag behind actual games. OP.GG summaries lack reliable damage and knockout counts. Missing counters don't earn awards.

The server can optionally use RIOT_API_KEY (or API_KEY) from a private .env or Vercel production Secret. Hosted Riot access is limited to the configured Americas squad. The public NA fallback reads only the match summaries on [OP.GG](https://op.gg/tft/), without account identifiers or any third-party credentials. No key is needed for this path. Squad links include only Riot IDs and regions. Local additions, imports, removals and pins stay in that browser.

Regenerate the bundled public data with `npm run data:matches`. Review the diff before committing. Run `npm run data:catalog` to refresh the Set 19 build references from [TFT Academy](https://tftacademy.com/tierlist/comps) and champion metadata from [Riot Data Dragon](https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/tft-champion.json). Both commands need network access. The game patch and the Data Dragon asset version use different numbering.

## Titles

Players with three or more filtered games can earn every applicable shared title. Click a player to see requirements, pin a title, inspect frequent picks and view individual final boards. Awards has the exclusive and shared lists plus a searchable build index.

* Build matches estimate final board similarity with a 60% reference-unit minimum, carry/core checks and extra weight for itemized core units. The last board is evidence of the comp, not a record of actual shop rolls.
* Reroll boards have two low-cost three-stars, a low-cost three-star with two or more items, or an invested carry on a matched reroll guide. Unit-specific reroll titles require hitting that low-cost three-star in two games. Carry and trait frequency counts each game once.
* Exclusive titles rank by cumulative result within the selected sample. Ties use the latest qualifying game, then Riot ID. No qualifying score leaves an award vacant. Each browser recalculates from the selected roster, queue and sample. Only common match IDs count in rivalries.
