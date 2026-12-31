import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dashboard, iconSheet } from "./icon-sheet.js";
import { files } from "./assets.js";
import { awards } from "./stats.js";
import { exclusiveAwards } from "./titles.js";

test("dashboard embeds a single small icon set and no library script", () => {
  const html = dashboard(readFileSync(files["/"], "utf-8"));
  assert.equal(html.split(iconSheet).length, 2);
  assert.ok(Buffer.byteLength(iconSheet) < 32768);
  assert.ok(!html.includes("icons.js"));
  assert.ok(!files["/icons.js"]);
});
test("all fixed buttons, stat and exclusive title icons resolve in the sprite", () => {
  const required = new Set([
    ...awards.map((r) => r[2]),
    ...exclusiveAwards([]).map((t) => t.icon),
  ]);
  for (const path of Object.keys(files).filter(
    (k) => k.endsWith(".js") && !k.startsWith("/guide"),
  )) {
    for (const [, name] of readFileSync(files[path], "utf-8").matchAll(
      /\bicon\(\s*["']([\w-]+)["']/g,
    ))
      required.add(name);
  }
  for (const name of required)
    assert.ok(iconSheet.includes(`id="tl-icon-${name}"`), name);
});
