import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { setTimeout as wait } from "node:timers/promises";
import { loadAcademy, loadUnit } from "../guide-source.js";

export function packageGuide(catalog, stats) {
  const bundle = { catalog };
  for (const row of stats) {
    if (row.patch !== catalog.patch || !catalog.units[row.unit])
      throw Error("Incompatible data for " + row.unit);
    bundle[row.unit] = row;
  }
  writeFileSync(
    "guide-seed.json.gz",
    gzipSync(JSON.stringify(bundle), { level: 9 }),
  );
}

if (import.meta.main) {
  const catalog = await loadAcademy();
  const queue = [
    ...new Set(catalog.comps.flatMap((c) => c.board.map((p) => p.id))),
  ].filter((id) => catalog.units[id].cost > 0);
  const stats = [];
  async function worker() {
    while (queue.length) {
      const id = queue.shift();
      stats.push(await loadUnit(id));
      await wait(450);
    }
  }
  await Promise.all([worker(), worker()]);
  packageGuide(catalog, stats);
  console.log(
    catalog.patch,
    catalog.comps.length,
    "guides,",
    stats.length,
    "unit snapshots",
  );
}
