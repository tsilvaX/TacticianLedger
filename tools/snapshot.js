import { publicHistory } from "../public-games.js";
import { squad } from "../stats.js";
import { writeFile } from "node:fs/promises";
const entries = await Promise.all(
  squad.map(async (id) => {
    const { games, source, partial } = await publicHistory(id);
    console.log(
      id,
      source,
      games.length,
      games.length ? new Date(games[0].time) : "Unranked",
    );
    if (partial) throw Error("Incomplete public data for " + id);
    return [id, games, source];
  }),
);
if (entries.filter(([, games]) => games.length).length < 3)
  throw Error("Incomplete snapshot");
await writeFile(
  "snapshot.json",
  JSON.stringify({
    asOf: new Date().toISOString(),
    players: Object.fromEntries(entries),
    sources: Object.fromEntries(entries.map(([id, , source]) => [id, source])),
  }) + "\n",
);
