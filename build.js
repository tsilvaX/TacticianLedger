import { gunzipSync } from "node:zlib";
import { readFile, writeFile } from "node:fs/promises";
import { copyFile, mkdir } from "node:fs/promises";
import { files } from "./assets.js";
import { pageHtml, pages } from "./site-nav.js";
await mkdir("dist", { recursive: true });
for (const [path, file] of Object.entries(files)) {
  if (pages[file])
    await writeFile(
      "dist/" + file,
      pageHtml(await readFile(file, "utf8"), file),
    );
  else await copyFile(file, "dist" + path);
}
const seed = JSON.parse(gunzipSync(await readFile("guide-seed.json.gz")));
await mkdir("dist/guide-data", { recursive: true });
for (const [id, data] of Object.entries(seed)) {
  if (!/^[\w]+$/.test(id)) throw Error("Invalid guide snapshot name");
  await writeFile("dist/guide-data/" + id + ".json", JSON.stringify(data));
}
