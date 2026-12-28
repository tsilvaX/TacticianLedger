# Tactician Ledger

The default Americas squad uses the four Riot IDs in stats.js. On first use, previous local squads are backed up in preSquadLedger before migration. Saved matches stay with their original player. Removed squad members are not re-added on reload.

The leaderboard shows **Demo stats** until you import or sync standard games. Demo placements are simulated for the four names. The live view includes only players with matches in the selected queue. Use Manage squad → Sync squad to refresh everyone sequentially. Keep the dialog open during sync.

Click a row to compare players or pin an earned title in this browser. Titles use the selected sample, including ties. Shared match receipts include only selected players with matching game IDs. The copy button copies the result and Riot IDs to your clipboard.

Use Node 24. Run `npm ci`, then `npm start` and open http://127.0.0.1:3000. Run `npm test` for the scoring tests.

## Real games

Create a local .env containing RIOT_API_KEY with your [Riot TFT developer key](https://developer.riotgames.com/). API_KEY is accepted for compatibility with TFT-Tracker. Restart after changing the key. Never commit it. Development keys expire and must be renewed.

Manage squad → enter Name#TAG and select the routing region → Add & sync. The server looks up Riot Account V1 and fetches TFT Match V1 details for the last 20 IDs per player. Only normal and ranked games (1090, 1100) are kept. Queue filters apply before the game limit. Other modes can reduce the sample. Sync each player to refresh. Account and ID lists cache for five minutes, match details for a day in memory. Requests are paced so first sync can take around 30 seconds.

Without a key use the demo or import raw Riot Match V1 JSON files with your PUUID and Riot ID. Imports merge by match ID. Live sync replaces that player's history. Squad and snapshots live in browser local storage. A copied squad link contains names, tags and regions in the URL fragment. Recipients must sync or import their own snapshots. Share only with trusted friends.

The server binds to loopback by default. Keep it private. Before public hosting add authentication, per-user rate limits and review Riot production access and policies. No Riot credentials are sent to the browser.
