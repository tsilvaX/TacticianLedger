# Tactician Ledger

Set 19 TFT stats for a small NA squad. Run on Node 24 with `npm ci` and `npm start`. Open http://127.0.0.1:3000. Run `npm test` for scoring, migration and data checks. With the local server running, `node tools/check-ui.js` checks history migration, paging and bedroom controls against an isolated fixture. Set `CHROMIUM_PATH` if your Chromium executable is outside `/usr/bin/chromium`. `npm run build` creates static assets in dist. Vercel also serves api/sync.js and api/refresh.js.

## Emblems

Open `/emblems` to build a horizontal Set 19 team. Press / to search, then Enter to add an emblem. For The Trait Tree, add all three. Repeat a pick to count duplicates. Remove copies in the top row. Lock a carry or main tank, exclude contested units and mark this lobby’s Collab champions. Select a trait to see who activates it. Numbers next to K/DA are stars. Select a recommended item to see the recipe.

Level 8 starts from ranged four-cost carries and four-cost tanks. You can also lock a melee carry. Level 9 tests each available one-unit addition and keeps the original eight and their emblems. Level 7 builds around a pair of three-cost reroll targets with at most one four-cost flex. The planner tries eligible pairs, adds and swaps units for active emblems, trait breadth, Jazz, frontline and carry synergy, then matches each emblem to a distinct non-native holder. It uses champion recommendations and role fit. Individual target builds reserve a slot for any emblem. The results are heuristic and have no measured placement. Summons, unique traits and special transformations are outside the count.

Drag a unit or select two hexes to swap. Hover or focus a unit to highlight its traits, emblem and item row. The current plan is kept in this browser tab while you switch tools. Reset clears it. **Copy team code** exports just the roster for TFT’s Team Planner. **Copy link** rebuilds the current plan and custom positioning using the latest data. An asset update can change which team wins the search.

**Replace** previews a one-unit swap with the current emblem holders, changes in active trait breakpoints and the gold difference for one copy. Select a hex first to start on that champion. Filter by champion or trait, keep emblems active, or sort by copies in Pivot with **Owned first**. Arrow keys and Enter select a match. Each suggestion keeps its own edits and Undo history while you compare them. A copied link includes the selected lineup and its positions. Your inventory and gold stay in this tab.

**Buy list** pins that exact team in Pivot, including the chosen ninth unit. The diamond marks a generated team with no Academy tier. Core targets the carry, tank and secondary. Plan follows the stars in Emblems. The prior pinned comp becomes the backup. Use the Emblems link to return to the board. Run `node tools/check-planner.js` with the local server to exercise both directions.

The browser solves in a worker from the local snapshot and checks `/api/emblems` for updated TFT Academy unit, item and trait assets. It reads the displayed patch from the item page. The planner never reads published comps. Regenerate the fallback with `npm run data:emblems`. Run `node tools/check-emblems.js` with the local server running to test the planner, fallback and mobile layouts.

## Pivot

Open `/pivot` from the dashboard to plan a roll-down. Enter copies on your board and bench with a click (+1), Shift-click (+3), or right-click (−1). Press / to search for a unit and Enter to add it. Use **Contested** to flag opponents’ units. The app reads TFT Academy boards from the existing guide catalog with a timestamped fallback. All planning after loading runs locally. The plan survives reloads in the same tab.

**Most held** sorts by matching board slots, matching core slots, fewer disputed purchases, Academy tier and publication order. **Least gold** sorts by remaining unit cost. **Hide contested** excludes comps with outstanding purchases of flagged units. Pick a comp to pin it. Pick a backup to see the minimum missing copies shared by both lists. Switch between them with ⇄. Anvil opens the selected comp in a separate tab.

**Field** budgets one copy per slot. **Core** upgrades the carry, holders with at least two guide items and units with published alternatives up to two stars where recommended. **Guide** follows the board’s exact stars. Change one unit’s star menu or choose **Later** to omit its cost until you need it. Repeated slots contribute separately. Zero-cost objects and optional level additions are excluded. The budget assumes standard two-gold rolls and covers purchases only. Allow for leveling and interest before entering spendable gold. Buy buttons and **Roll −2** debit that amount. Inventory edits do not move gold. Undo reverses actions in this page session. Unit availability, shop odds and automatic combines are outside the calculation.

Run `node tools/check-progress.js` with the dev server running to exercise both player history and Pivot, including mobile screens, changing matches and restored plans.

## Anvil

Open `/anvil` for the standalone Set 19 item guide. The dashboard links to it without starting a second history sync. Pin a comp, choose Artifacts or Radiant, then click up to four items or press / and paste comma-separated names. Selecting a board unit locks the comparison. The trio panel can inspect another holder independently. Press 1–4 to inspect an offer and Escape to clear. Standard builds removes the required item. Fewest swaps compares exact item counts with the Academy board.

With two to four artifacts or radiants selected, press **C** or click **Compare**. Each row shows the first published MetaTFT trio under the selected sort and filters, its swaps from the guide, average placement, top-four rate and game count. These results cover the champion across comps. Auto holder follows the offer recommendations. Choose a champion to compare every item on the same unit. Locks still apply. Click a row or press 1–4 to apply the filters and see all trios for that item. Escape closes the comparison without changing your original filters.

Press **M** with one to four offers to compare the comp’s **Key units** side by side. Each cell gives the two partners in the first qualifying trio, average placement, top-four rate and number of games. **Guide** marks a comp build or alternative. **Academy** marks an item recommendation for that champion. Switch to **Single items** to compare all published results with one copy on each champion. This separate sample can be available even when no exact trio qualifies. Use the arrow keys to move between cells and Enter or a click to open that champion’s trios. Clear item locks to compare different champions.

Select the link icon beside the Academy guide to copy the current comp, offer type, comparison holder and options. The link icon inside a grid also shares its columns, view and comparison filters. Opening a link leaves the main trio panel unfiltered until someone picks an item. An unavailable comp shows a warning and drops the previous offers. Dashboard builds open Anvil directly if they were on Academy's tier list at the last catalog refresh. Retired builds remain available as historical estimates.

For an artifact-first search, use **Artifact finder** on the left, or **Find comps & artifacts** on mobile. Select up to four artifacts. The comp list shows the union of matching comps in Academy tier order. A match needs an explicit final or alternative build, or an Academy recommendation on the named carry or a unit with three guide items. Item tiers are global. Open a result to compare the selected offer and inspect that holder’s trios.

In Item trios, click a crafted item in the guide build or a published trio to lock it. **Lock items** opens the full list. Choose up to two items, including two copies of one item. All displayed trios must include those items and any selected special item. A lock keeps the trio champion fixed when comparing offers. Click × on a lock to remove it. Changing the comp or holder clears the locks.

After choosing a required item, press **S** or click **Swaps** on a champion with a full three-item guide build. Compare the guide with each distinct one-slot substitution. The dialog checks the current champion’s already loaded MetaTFT results across all comps on the guide patch. It shows published counts even below the selected game minimum. **Lock pair** keeps the other two crafted items if the sample clears the minimum and the pair respects existing locks. Missing combinations stay blank. Escape returns to the previous filters.

Scroll the trios panel for more results within the current filters. Vertical dividers support dragging, arrow keys, Home and End. Double-click a divider or focus it and press Enter to reset. Heights persist per browser, with separate phone settings. With a local server running, `node tools/check-guide.js` tests the finder, rapid switching, trio scrolling and saved panel sizes using the bundled snapshot.

`/api/guide` checks [TFT Academy’s published comps](https://tftacademy.com/tierlist/comps), final board positions, alternatives, unit recommendations and [item tiers](https://tftacademy.com/tierlist/items). Only guides linked on the current tier list qualify. An explicit comp recommendation ranks first, then Academy matches for key units and other board units, then measured key-unit results. Within a group use tier and then lower average placement for samples of at least 100 games.

`/api/guide?unit=DA_Yuumi19` reads [MetaTFT’s unit data](https://www.metatft.com/units). Placement and top four come from the published placement counts for first through eighth for ranked Platinum+ games on the current patch over three days. These are unit-wide results across comps. Single-item rows use one copy of an item. Trio rows require a published combination and cannot be inferred from individual items. A missing sample stays blank. The default filter requires at least 100 games and craftable partners. Both filters can be relaxed.

The browser initially reads a per-champion snapshot or local cache, requests the selected comp’s key units and checks again every five minutes while visible. Server responses use a five-minute Vercel CDN cache and up to five minutes of stale-while-revalidate. A source failure keeps the timestamped fallback. Mismatched patches are never joined. The build splits `guide-seed.json.gz` into per-unit JSON files. Regenerate the fallback with `npm run data:guide` on Node 24. The build and tests run offline.

## Daily Five

Select **Daily Five** in the home banner or open `/?daily=today`. Guess who played a final board, then compare two anonymous boards from the same lobby. The daily uses five distinct matches from the bundled public Set 19 archive. Everyone on the same archive sees the same questions for that UTC date. Players with no eligible boards stay out of the choices. The order of the two boards is independent of the placements. A qualifying board has at least five recognized units.

Tap an answer or press its number, then press Enter to continue. Picks lock after the first answer. The result shows a review of each round and the last seven daily challenges. Completing a day counts toward the streak regardless of score. Progress, streak and personal best stay in this browser. **Copy result** copies a score grid and a date link with no player names, boards or answers. Links older than the playable week open today. Refreshing the bundled snapshot can change a day's questions. An incompatible answer key is ignored.

**Guess who** and **Board duels** are unscored practice modes for the daily streak. They draw up to five different lobbies from the current leaderboard selection, including live updates, and stay local. A short history yields fewer questions. No matching shared lobbies means no duels.

## Scouting

**Scout** next to Compare comps opens the champion with the most recorded contests in the current selection. **Awards → Scouting** opens the full table. A row counts one board per player and match when a champion held at least two items. Two copies on the same board still count once. Open and contested averages use only reported lobby data. Contested means another player had the same champion with at least two items. Missing reports stay in overall results and the Unknown column. Contest rate uses the known boards as its denominator. Change subtracts the open average from the contested average. Lower placement is better. These are observed outcomes, with no adjustment for comp, stage, patch or player skill.

Expand a champion to compare players and open matching games with the unit highlighted. Frequent items count at most once per qualifying board. Their links lead to Item stats, which also includes single-item holders. **Squad contests** finds two or more friends itemizing the same champion in the same selected match, even when the full lobby report is unavailable. Click the lobby to open its recap. A champion link carries the queue, game window and optional public player. Search terms, local player IDs and imports are excluded.

Run `node tools/check-five-scout.js` against the local server to exercise both features with deterministic fixtures, keyboard controls, clipboard sharing and narrow layouts.

## Navigation and sharing

All pages use the same eight navigation links. The build and local server include them in the initial HTML through `site-nav.js`. The dashboard handles ordinary clicks on its five views locally, preserving filters. Use `node tools/check-navigation.js` with a local server to check all destinations and responsive layouts.

On the dashboard, **Compact** folds the three podiums into a row of winners. This setting stays in the current browser. Expand the podiums to see all three places and the deciding statistic when scores tie. The podiums keep their own scoring windows.

Use **Form** for newest-first placement rows. Each row follows one player’s selected queue and game window. The average and top-four changes compare against the preceding equally sized sample when both are complete. A negative placement change is an improvement. Top-four changes use percentage points. LP totals require readings for every ranked game in that row.

**Together** aligns the same lobbies vertically. A lobby qualifies when it appears in two or more players’ selected histories. The gold outline marks the highest squad finish. Ahead counts those finishes over the shared games that player entered. A dash means no result in that player’s window. Hover or use the arrow keys to inspect a match. Click a placement or press Enter to open the recap.

The link button in Form and Together shares the view, queue and window. The image button beside the game filters saves a local PNG with the current leaderboard totals and up to 20 recent placements. Run `node tools/check-standings.js` with the local server running to check these controls and live updates.

Browser Back and Forward restore dashboard tabs, the queue and selected game range. Awards sections and the selected public rivalry can be bookmarked, for example `/?view=rivals&pair=kotori.thorns&queue=ranked&games=50`. Copy link in a public profile shares the active tab and game window. It excludes saved games, search terms and local imports. Public links use the recipient’s available data. A cached match recap opens immediately while a live check runs.

## Matches

The default squad is in stats.js. The app immediately displays the bundled snapshot or the browser's saved matches. Every visit and reload checks the squad for new results, skipping manual imports. An open, visible dashboard checks again every three minutes while dialogs are closed. Refresh checks on demand. The sync endpoint and browser bypass caches for current histories. The browser archives every available Set 19 ranked and normal game, newest first. Choose 5, 10, 20, 50, 100, 200 or all games, today, this week starting Monday, or the current catalog patch including hotfixes. Dates use local time. The game limit applies after the queue filter. Short histories use the actual number of games. Empty profiles keep their slot and receive no rank or titles.

NA public sync checks [MetaTFT](https://www.metatft.com/), [LoLCHESS](https://lolchess.gg/) and [OP.GG](https://op.gg/tft/) in parallel and merges by Riot match ID. The initial snapshot includes all available LoLCHESS pages for the default roster. The browser fetches older pages on first sync for new players and fills gaps after a long absence. The archive and the completed history count are stored together in IndexedDB, with localStorage as a fallback. All games means the records the trackers or imports have supplied. Clearing browser storage removes local history. Trackers can lag or omit games. A delayed or failed response leaves newer saved games intact. The UI shows the latest game time separately from the refresh status. Only the requested board and names of contested units are kept. Unreported gold, damage and knockouts are not treated as zero.

Expand a final board and select **Review trios** to compare each complete build with the squad’s entire recorded Set 19 history and MetaTFT’s three-day ranked Platinum+ sample across comps. Each row requires the same champion and all three items, including duplicate copies. The review loads champion stats on demand and shares requests with Item stats. A failed lookup can be retried independently. Select a public build’s title to open its full Item stats entry in a new tab.

### Shared archive

Manage squad shows the latest match and this tab's most recent check per player. A slow check can finish after the other players update. Choose Retry on an incomplete or failed check. Returning visitors can browse saved matches while the initial snapshot downloads. A stalled browser database falls back to local storage and shows a warning. When damaged rows are detected, the original roster is kept locally before the repaired roster is written. Run `node tools/check-sync.js` against the local server to simulate a slow player, a failed lookup, retry and an unavailable snapshot.

Connect a private Vercel Blob store via BLOB_READ_WRITE_TOKEN and configure a random CRON_SECRET in production. Only the four default NA profiles can populate the store. A successful sync merges provider data with the seed and saved history, with one object per player and conditional writes. Private storage holds the archive behind the server. The dashboard and the public match summaries returned by /api/sync remain public. No browser uploads are accepted. The daily Vercel cron targets /api/refresh at 08:20 UTC. Without storage the browser still keeps its own archive.

The Overview shows up to 20 placements per player within the selected window, newest first. Hover or focus a placement to spot friends in the same lobby. Choose a result for the full squad recap. Select a name for History with the latest board open, or use the door for the room.

**Sessions & friends** covers the full saved set across queues. A personal session ends after more than 90 minutes between a finish and the next game. Peak measures the largest cumulative ranked LP gain from the session start. Incomplete ranked readings suppress totals. Pick a session or friend to filter the history and recompute placement, wins, top four and LP. With squad counts a shared lobby once even when several friends played. Without squad means no match ID shared with the saved roster.

Use **Set checkpoint** to mark the most recent saved match for a player on this device. The overview shows new results from across all queues. Select the checkpoint inside History to open only newer games. Loading older archive pages does not move this boundary.

Open History to search for player names, items, units, traits, estimated builds, patches or match IDs. Search words and placement filters must match one board. Bookmarks are local to this browser, respect the selected queue and game limit, and stay separate from the demo. In a profile, click the game count in Boards for the exact matching games. History renders twelve games per page.

The leaderboard shows solo and shared lobbies. Filter by player or shared games, then expand a player's row for the final units, costs, stars and available items. Save a match recap as a PNG directly in your browser. Head to head shows the selected pair's shared games. Manage squad supports local Riot Match V1 JSON imports and a separate demo.

The server can optionally use RIOT_API_KEY (or API_KEY) from a private .env or Vercel production Secret. Hosted Riot access is limited to the configured Americas squad. Public NA sync needs no key. Squad links include only Riot IDs and regions. Local additions, imports, removals and pins stay in that browser.

Regenerate the bundled public data with `npm run data:matches`. Review the diff before committing. Run `npm run data:catalog` to refresh the Set 19 build references from [TFT Academy](https://tftacademy.com/tierlist/comps) and champion metadata from [Riot Data Dragon](https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/tft-champion.json). Both commands need network access. The game patch and the Data Dragon asset version use different numbering.

## Squad sessions

Sessions uses the full archive of shared lobbies. A game joins the most recent group where someone in that lobby played within the past 90 minutes. This works across midnight and player swaps. Unrelated pairs stay separate. Solo games are excluded. The session standings sort by average placement, then games played and wins. Each column of placements is one game. Dashes mark absences. A player's LP total requires readings for every ranked game they played in the session.

Browse in Sessions lists previous queue nights, with filters for longer sessions, wins, or at least three friends together. Selecting multiple players requires them to share a lobby in that session. The totals include every game in the matching sessions and weight placements by game count. Use the left and right arrow keys in a session recap to replay adjacent rounds.

The home page links to the latest session. Click a placement or highlight to open its final boards. `/?session=latest` follows the latest session, `/?session=NA1_…` opens the session that includes that match, and `/?match=NA1_…` opens the match. Links only contain the match ID and work from the recipient's available squad data. Link buttons are reserved for the public NA roster. PNG exports render on the device. Demo and imported games stay local.

### Squad bingo

Open **Squad bingo** on the dashboard or switch from Recap to **Bingo** in Sessions. Each shared session gets a 4×4 card. The first match ID determines the order of the same 16 goals. The app checks the squad’s recorded placements and final boards. It skips unreported gold or contest data. If earlier games arrive, the app recomputes the card from the updated history.

- Four squares across, down or diagonally make a line. Gold squares belong to completed lines. Select a line to isolate its four squares or a purple square to see what would finish a line.
- Each player who earns a square in its first qualifying game gets one credit. Shared achievements can give several friends a credit. Later matches count as evidence only. Streaks use that player’s own games in the session.
- Use Play, the arrows or the slider to revisit the night. Placements, average finish, credits and measured LP update through the displayed game. Select a square to inspect the rule and click a matching result for the recap. The arrow keys move between squares.
- Copy link opens the selected public session. A rewound link includes the match ID so a delayed result won’t shift the selection. Save PNG exports the displayed standings and card locally. `/?session=latest&bingo=1` opens the latest session.
- Set 19 bingo records covers all shared sessions and links to the first game that completed the fastest line, the fullest card and each player’s highest-credit session. Ties for most squares favor more lines, then the most recent session. Browse filters include completed cards with at least one line and cards one square from their first line.

Run `node tools/check-bingo.js` against the local server for interaction, export, sync and responsive layout checks.

## Activity and rivalries

**Awards → Item stats** groups recorded final boards by champion and item. Search for a champion and an item together, or filter by player, sample size, artifact or radiant. **Exact trios** requires all three items on the same champion. Copies count separately within the trio. A player's board contributes at most once to a given row, even when it has two copies of the champion. The table uses the current queue and game window. Unreported gear stays out of the results.

Expand a result to compare friends and select a name to see their matching games with the holder highlighted. The **Boards** tab in a profile opens that player's item stats. These results describe your squad. Anvil uses the broader MetaTFT sample. The bundled TFT Academy item list supplies item categories and missing Data Dragon labels when `npm run data:guide` refreshes the guide.

Use **View trios** on a single item to find full builds with that exact item on that champion. This keeps the player scope, queue and game window. **Copy link** opens one public comp, single item or exact trio with the same game range, optional public player and open MetaTFT comparison. It recalculates from the reader’s local squad. Private rows and demo players have no copy button. **Save PNG** captures the current results and includes the separate MetaTFT row if open and loaded. Neither action uploads an image.

**Compare with MetaTFT** fetches the selected champion on demand. The reference shows ranked Platinum+ games over three days across all comps, with its patch, timestamp and sample size. It stays separate from the squad's selected game range. A single-item reference requires exactly one copy, while the squad row counts a holder with at least one. An exact trio must match all three items including repeated copies. Unpublished samples stay blank. The browser reuses a champion response for five minutes.

Open **Compare comps** on the leaderboard or **Awards → Comp stats**. Each recognized final board in the selected queue and game window contributes once. Two players in one lobby contribute two boards. Unrecognized boards stay out of these totals. Choose a player, require two or more players on a comp, set a minimum sample, or browse all active guides. Expand a comp to see recent finishes, newest first. A finish opens its recap and a player's name opens the matching games. Save PNG creates a local scorecard. The guide link opens Anvil with no required item.

Search Awards by title, rule or holder. Standings on an exclusive title shows the contenders, score, tie resolution and qualifying games for the selected window. Open a player's game count to inspect those boards. Missing gold readings in bottom-four games disqualify that player from the gold title for that window.

Activity reconstructs title changes and streaks by replaying up to 70 matches per player, grouping shared matches before scoring the rolling last 20. The feed covers the latest 48 lobbies and podium history the last 30.

LP history uses observed ranks. A public profile can lag behind a result or already include a later game. When a saved profile reading is missing or conflicts with the next recorded ranked start, the tracker prefers that next start if the change agrees with the placement. Expanded matches mark this inference and show both ranks. Normal games are excluded. A missing ranked reading breaks the chain. Changes that contradict the result stay blank. Public match histories can have gaps.

Select or drag across LP history to inspect a ranked match. Arrow keys step through games, Home and End jump to the first and last, and Enter opens the recap. Select a player in the legend to hide or show them. Peak, Best and Worst jump to the highest observed rank, largest measured gain and largest measured loss among visible players. The change in the legend compares each player's first and last readings. The fraction counts games with both readings out of all ranked games in the selected period. Dashed segments indicate gaps.

On the leaderboard, select average placement for the distribution chart or either percentage to inspect the matching games. The profile Stats view compares the selected last N games with the preceding N in that queue when both are complete. It only sums LP with a known change for every ranked game. The streak is limited to the selected games.

Head to head lists pairs with shared lobbies in the selected window. Placement bars open the match. Choose Both top 4, Split or Both bot 4 for the games behind each total. The shared scores use the intersection of the two selected histories. The adjacent stats use each player's whole selection. A contest means both final boards held the same champion with at least two items each. Awards → Records uses the selected games and separates sessions at breaks over 90 minutes. Solo means no other selected squad member in the tracked lobby.

## Podiums and rooms

LP Royalty uses the current ranked ladder score from MetaTFT. Top 4 Tenants ranks by top-four rate and shows the number of top fours over games played. Most Flexible counts distinct recognized builds. Both recent podiums use up to 20 ranked and normal games combined, independently of the table filters. Equal scores favor more games in that window, then a better average placement and finally Riot ID.

Click a player to visit their room. The framed title, monitor and unit shelf use the current table filters. Pin any earned title to put it on the wall. The leaderboard shows three titles, the profile features at most six, and the expandable archive keeps every other earned title available. The four original chibi rigs stay attached to their Riot IDs. The renamed account oink oink#6874 keeps its saved history and pinned title. The WebP sheet holds the illustrated faces. Casual clothes are drawn with SVG in outfits.js. The rigs use the same coordinates for canvas and SVG. No photographs ship with the app.

The desk trophy appears after a win, the chair and desk trim follow rank, and three consecutive bottom fours leave a mess. The framed rival is the player outplaced most often across at least two wins. A first win unlocks the alternate colors. Four consecutive top fours unlock a gold pin. Wardrobe unlocks use full Set 19 history and the equipped look stays in the browser.

Lineup shows the full squad, including unranked players. Click a character to visit their room. The characters blink and breathe while standing still. Pause or resume from the home banner, the lineup, or by tapping the character in a room. Reduced motion starts the characters in a still pose.

## Titles

Players with three or more filtered games can earn every applicable shared title. Click a player to see requirements, pin a title, inspect frequent picks and view individual final boards. Awards has the exclusive and shared lists plus a searchable build index.

* Build matches estimate final board similarity with a 60% reference-unit minimum, carry/core checks and extra weight for itemized core units. The last board is evidence of the comp, not a record of actual shop rolls.
* Reroll boards have two low-cost three-stars, a low-cost three-star with two or more items, or an invested carry on a matched reroll guide. Unit-specific reroll titles require hitting that low-cost three-star in two games. Carry and trait frequency counts each game once.
* Exclusive titles rank by cumulative result within the selected sample. Ties use the latest qualifying game, then Riot ID. No qualifying score leaves an award vacant. Each browser recalculates from the selected roster, queue and sample. Only common match IDs count in rivalries.
