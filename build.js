import { copyFile, mkdir } from "node:fs/promises";
import { files } from "./assets.js";
await mkdir("dist", { recursive: true });
for (const [path, file] of Object.entries(files))
  await copyFile(file, "dist" + (path === "/" ? "/index.html" : path));
