import { publicHistory, chessPage } from "../public-games.js";
import { squad, archivePages, mergeGames } from "../stats.js";
import { writeFile } from "node:fs/promises";
import old from "../snapshot.json" with { type: "json" };
const entries = await Promise.all(
  squad.map(async (id) => {
    const { games, source, partial, rating, ratingMid, archive } =
      await publicHistory(id);
    if (partial) throw Error("Incomplete public data for " + id);
    const history = [];
    for (const page of archivePages(archive)) {
      history.push((await chessPage(id, page)).games);
    }
    const all = mergeGames(old.players[id] ?? [], ...history, games);
    console.log(id, all.length, rating?.label ?? "Unranked", all[0]?.mid);
    return [
      id,
      all,
      source,
      rating ?? old.ratings?.[id],
      archive?.total ?? old.archives?.[id],
      ratingMid ?? old.ratingMids?.[id],
    ];
  }),
);
await writeFile(
  "snapshot.json",
  JSON.stringify({
    asOf: new Date().toISOString(),
    players: Object.fromEntries(entries),
    sources: Object.fromEntries(entries.map(([id, , source]) => [id, source])),
    ratings: Object.fromEntries(
      entries.map(([id, , , rating]) => [id, rating]),
    ),
    ratingMids: Object.fromEntries(
      entries.map(([id, , , , , mid]) => [id, mid]),
    ),
    archives: Object.fromEntries(
      entries.map(([id, , , , total]) => [id, total]),
    ),
  }) + "\n",
);
