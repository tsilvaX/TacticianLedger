import { publicGames } from "../public-games.js";
import { squad } from "../stats.js";
import { writeFile } from "node:fs/promises";
const entries = await Promise.all(
  squad.map(async (id) => {
    try {
      const games = await publicGames(id);
      console.log(id, games.length, new Date(games[0].time));
      return [id, games];
    } catch (e) {
      console.log(id, e.message);
      return [id, []];
    }
  }),
);
if (entries.filter(([, games]) => games.length).length < 3)
  throw Error("Incomplete snapshot");
await writeFile(
  "snapshot.json",
  JSON.stringify({
    asOf: new Date().toISOString(),
    players: Object.fromEntries(entries),
  }) + "\n",
);
