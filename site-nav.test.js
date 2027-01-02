import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { pageHtml, pages } from "./site-nav.js";
import { decodeRoute } from "./routes.js";

test("each document ships all eight links and valid icons before JS or data loads", () => {
  const expected = [
    "/",
    "/?view=rivals",
    "/?view=awards",
    "/?view=activity",
    "/?view=sessions",
    "/anvil",
    "/pivot",
    "/emblems",
  ];
  for (const [file, path] of Object.entries(pages)) {
    const html = pageHtml(readFileSync(file, "utf8"), file);
    const nav = html.match(/<nav class="site-tabs"[^>]*>(.*?)<\/nav>/s)[1];
    const links = [...nav.matchAll(/<a href="([^"]+)"([^>]*)>/g)];
    assert.deepEqual(
      links.map(([, href]) => href),
      expected,
    );
    assert.deepEqual(
      links
        .filter(([, , attrs]) => attrs.includes('aria-current="page"'))
        .map(([, href]) => href),
      [path],
    );
    for (const [, href, attrs] of links.slice(0, 5))
      assert.equal(
        decodeRoute(new URL(href, "https://example.org").search).page,
        Number(attrs.match(/data-view="(\d+)"/)[1]),
      );
    for (const [, id] of nav.matchAll(/<use href="#([^"]+)"/g))
      assert(html.includes(`id="${id}"`));
    assert(html.includes('href="/site-nav.css"'));
  }
});
