import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { files } from "./assets.js";
import { sync } from "./api/sync.js";
createServer(async (req, res) => {
  const { pathname, searchParams: q } = new URL(req.url, "http://localhost");
  const json = (o) => {
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(o));
  };
  try {
    if (pathname === "/api/sync") return json(await sync(q));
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
    res.end(await readFile(files[pathname]));
  } catch (e) {
    json({ error: e.message });
  }
}).listen(process.env.PORT || 3000, process.env.HOST || "127.0.0.1");
