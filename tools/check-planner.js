// Run against npm start. Cross-check the editor and the shopping list without remote services.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import data from "../tree-data.json" with { type: "json" };
import { teamCode } from "../tree-core.js";

const origin = "http://127.0.0.1:" + (process.env.PORT || 3000);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 1380, height: 810 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(18000);
  await p.route("https://**", (r) =>
    r.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"/>',
    }),
  );
  await p.route("**/api/**", (r) => r.abort());
  const click = (s) => p.locator(s).first().click();
  const ready = () => p.waitForSelector('main[aria-busy="false"] .piece');
  const grid = () =>
    p
      .locator(".piece")
      .evaluateAll((els) => els.map((x) => [x.dataset.id, x.dataset.cell]));
  const pivot = () =>
    p.evaluate(() => JSON.parse(sessionStorage.getItem("pivot.19")));
  const widths = async (list) => {
    for (const width of list) {
      await p.setViewportSize({ width, height: 810 });
      const over = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            "html, .site-bar, .panel, .legend, .head, #subs[open], #outgoing, .sub-filters, #sub-results, [data-in], .edit-line, #shopping, .buy, #selected, .section-head, #mobile",
          ),
        ]
          .filter((x) => x.scrollWidth > x.clientWidth + 1)
          .map((x) => x.id || x.className),
      );
      assert.deepEqual(over, [], "overflow at " + width + ": " + over);
    }
  };
  await p.goto(origin + "/pivot");
  await p.waitForSelector(".line");
  await click('[data-id="DA_Aurora19"]');
  await click('[data-id="DA_Qiyana19"]');
  await click('[data-mode="contested"]');
  await click('[data-id="DA_Graves19"]');
  await p.fill("#gold", "50");
  await click(".line");
  const original = await pivot();
  await p.goto(
    origin + "/emblems?e=DA_Jazz19&e=DA_IonicSpark19&e=DA_Arcanist19",
  );
  await ready();
  await click("#mirror");
  const before = await grid();
  assert.match(await p.innerText("#move-note"), /1\/8 held/);
  const outgoing = "DA_Evelynn19",
    incoming = "DA_Graves19";
  await click('[data-id="' + outgoing + '"]');
  await click("#replace");
  assert.equal(await p.innerText("#sub-title"), "Replace Evelynn");
  await p.selectOption("#sub-sort", "owned");
  assert.equal(
    await p.locator("[data-in]").first().getAttribute("data-in"),
    "DA_Qiyana19",
  );
  assert.match(await p.innerText('[data-in="' + incoming + '"]'), /Contested/);
  await widths([320, 360, 390, 620, 621, 760, 880, 881, 1100, 1366]);
  const box = await p.locator("#subs").boundingBox();
  await p.fill("#sub-search", "does not exist");
  assert.equal(await p.locator("[data-in]:not([hidden])").count(), 0);
  assert.deepEqual(await p.locator("#subs").boundingBox(), box);
  await click("#protect");
  await p.fill("#sub-search", "Graves");
  assert.equal(await p.locator("[data-in]:not([hidden])").count(), 1);
  await p.press("#sub-search", "ArrowDown");
  assert.equal(
    await p.evaluate(() => document.activeElement.dataset.in),
    incoming,
  );
  await p.keyboard.press("ArrowUp");
  assert.equal(await p.evaluate(() => document.activeElement.id), "sub-search");
  await p.press("#sub-search", "Enter");
  assert.equal(await p.locator("#subs").isVisible(), false);
  const after = before.map(([id, cell]) => [
    id === outgoing ? incoming : id,
    cell,
  ]);
  assert.deepEqual(await grid(), after);
  await click('[data-line="1"]');
  await click('[data-line="0"]');
  assert.deepEqual(await grid(), after);
  const url = p.url();
  assert(!/owned|contested|gold/.test(url));
  const exact = new URL(url).searchParams.get("team").split(".");
  await click("#code");
  await p.waitForSelector("#code :text('Copied')");
  assert.equal(
    await p.evaluate(() => navigator.clipboard.readText()),
    teamCode(data, exact),
  );
  await click("#undo-edit");
  assert.deepEqual(await grid(), before);
  await p.goto(url);
  await ready();
  assert.deepEqual(await grid(), after);
  await click("#buy-plan");
  await p.waitForSelector("#selected b");
  assert.equal(p.url(), origin + "/pivot");
  assert.equal((await pivot()).backup, original.slug);
  assert.equal(await p.inputValue("#gold"), "50");
  assert.match(await p.innerText("#selected"), /1\/8 held · 1 contested/);
  assert.match(await p.innerText("#cash"), /7 copies · 22g/);
  await click("#undo");
  assert.deepEqual(await pivot(), original);
  assert.equal(await p.locator(".generated").count(), 0);
  await p.goto(url);
  await ready();
  await click('[data-level="9"]');
  await ready();
  const nine = await grid();
  assert.equal(nine.length, 9);
  await click("#replace");
  await click('[data-out="8"]');
  await click("[data-in]");
  const edit = await grid();
  assert.equal(edit.length, 9);
  assert.notDeepEqual(edit, nine);
  await widths([320, 390, 800, 1024, 1366]);
  await click("#buy-plan");
  await p.waitForSelector("#selected b");
  assert.match(await p.innerText("#selected"), /Lv. 9/);
  assert.equal(await p.locator("#shopping .buy").count(), 9);
  await click('[data-goal="guide"]');
  assert.equal(await p.innerText('[data-goal="guide"]'), "Plan ★");
  await click('#shopping [data-buy="' + incoming + '"]');
  assert.equal(await p.inputValue("#gold"), "46");
  await click("#undo");
  assert.equal(await p.inputValue("#gold"), "50");
  await click("#reset");
  assert.equal(await p.locator(".generated").count(), 0);
  await click("#undo");
  await p.reload();
  await p.waitForSelector("#selected b");
  assert.match(await p.innerText("#selected"), /Lv. 9/);
  await widths([320, 375, 390, 740, 1030, 1270]);
  await click("#open-anvil");
  await ready();
  assert.deepEqual(await grid(), edit);
  await click('[data-level="7"]');
  await ready();
  await widths([320, 390]);
  await click("#buy-plan");
  await p.waitForSelector("#selected b");
  assert.equal(await p.getAttribute("main", "data-page"), "2");
  assert.equal(await p.locator("#shopping .buy").count(), 7);
  assert.match(await p.locator("#shopping .copies").first().innerText(), /\/9/);
  const last = await pivot();
  await p.goto(origin + "/pivot?buy=level%3D8%26team%3Dinvalid");
  await p.waitForSelector("#selected b", { state: "attached" });
  assert.match(await p.innerText("#notice"), /Couldn’t import/);
  assert.deepEqual(await pivot(), last);
  assert.deepEqual(errors, []);
  console.log(
    "Planner transfers, bench filters, replacements, keyboard, exports, undo, backup, purchases, level 7/8/9, invalid links and responsive layouts passed",
  );
} finally {
  await browser.close();
}
