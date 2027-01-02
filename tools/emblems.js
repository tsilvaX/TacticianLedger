import { writeFile } from "node:fs/promises";
import { loadTree } from "../tree-source.js";
const data = await loadTree();
await writeFile("tree-data.json", JSON.stringify(data) + "\n");
console.log(
  data.patch,
  data.units.length + " units",
  Object.keys(data.emblems).length + " emblems",
);
