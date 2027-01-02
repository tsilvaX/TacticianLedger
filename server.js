import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { files } from "./assets.js";
import { dashboard } from "./icon-sheet.js";
import { sync } from "./api/sync.js";
import { treeResponse } from "./api/emblems.js";
import { guideResponse } from "./api/guide.js";
import { gunzipSync } from "node:zlib";
let seed;
createServer(async (req, res) => {
  const { pathname, searchParams: q } = new URL(req.url, "http://localhost");
  const json = (o) => {
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(o));
  };
  try {
    if (pathname === "/api/sync") return json(await sync(q));
    if (pathname === "/api/guide") {
      const { status, body } = await guideResponse(q);
      res.statusCode = status;
      return json(body);
    }
    if (pathname === "/api/emblems") {
      try {
        return json(await treeResponse());
      } catch {
        res.statusCode = 503;
        return json({ error: "Unavailable" });
      }
    }
    if (pathname === "/emblems") return res.end(await readFile("emblems.html"));
    if (pathname === "/pivot") return res.end(await readFile("pivot.html"));
    if (pathname === "/anvil") return res.end(await readFile("guide.html"));
    const id = pathname.match(/^\/guide-data\/(\w+)\.json$/)?.[1];
    if (id) {
      seed ??= JSON.parse(gunzipSync(await readFile("guide-seed.json.gz")));
      return Object.hasOwn(seed, id)
        ? json(seed[id])
        : res.writeHead(404).end();
    }
    if (!Object.hasOwn(files, pathname)) return res.writeHead(404).end();
    res.setHeader(
      "Content-Type",
      {
        js: "text/javascript",
        json: "application/json",
        css: "text/css",
        woff2: "font/woff2",
        webp: "image/webp",
        svg: "image/svg+xml",
      }[pathname.split(".").pop()] || "text/html",
    );
    if (pathname === "/")
      return res.end(dashboard(await readFile(files[pathname], "utf8")));
    res.end(await readFile(files[pathname]));
  } catch (e) {
    json({ error: e.message });
  }
}).listen(process.env.PORT || 3000, process.env.HOST || "127.0.0.1");
