// Run against npm start. Keep inputs and remote outages reproducible.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import data from "../tree-data.json" with { type: "json" };
const origin = "http://127.0.0.1:" + (process.env.PORT || 3000);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 1380, height: 920 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(15000);
  let online = false;
  await p.route("https://**", (r) => r.abort());
  await p.route("**/api/emblems", (r) =>
    online
      ? r.fulfill({ json: { ...data, checked: data.checked + 10 } })
      : r.abort(),
  );
  const click = (sel) => p.locator(sel).first().click();
  const ready = () => p.waitForSelector('main[aria-busy="false"] .piece');
  const grid = () =>
    p
      .locator(".piece")
      .evaluateAll((els) => els.map((x) => [x.dataset.id, x.dataset.cell]));
  const clipboard = async (button) => {
    await click("#" + button);
    await p.waitForSelector("#" + button + " :text('Copied')");
    return p.evaluate(() => navigator.clipboard.readText());
  };
  await p.goto(origin + "/emblems");
  await ready();
  assert.match(await p.innerText("#about"), /Saved/);
  assert.equal((await grid()).length, 8);
  assert.equal(await p.locator("#roster button").count(), 0);
  await p.keyboard.press("/");
  await p.keyboard.type("jazz");
  await p.keyboard.press("Enter");
  await p.fill("#find", "");
  await p.evaluate(() => {
    for (const name of ["Choreographer", "IonicSpark", "Jazz"])
      document.querySelector('[data-add="DA_' + name + '19"]').click();
  });
  await click('[data-remove="3"]');
  await ready();
  assert.equal(await p.locator(".holder").count(), 3);
  assert.equal(await p.locator("#lines button").count(), 3);
  await click('[data-line="1"]');
  await click('[data-show="DA_Jazz19"]');
  assert.match(await p.innerText("#members"), /Jazz.*emblem/);
  assert((await p.locator(".piece.dim").count()) > 0);
  await click(".build:nth-child(2) .gear:not(.special)");
  assert.equal(await p.locator("#item-info > span").count(), 2);
  const original = await grid();
  const carry = p.locator(".main-carry");
  const open = p.locator(".empty").first();
  const spot = await open.getAttribute("data-cell");
  await carry.hover();
  assert.equal(await p.locator(".build.related").count(), 1);
  await carry.dragTo(open);
  assert.equal(await carry.getAttribute("data-cell"), spot);
  await click("#restore");
  assert.deepEqual(await grid(), original);
  await click("#mirror");
  assert.notDeepEqual(await grid(), original);
  await click(".piece");
  await click(".empty");
  const custom = await grid();
  await click('[data-addition="1"]');
  const nine = await grid();
  assert.equal(nine.length, 9);
  assert.deepEqual(
    nine.filter((row) => custom.some(([id]) => id === row[0])),
    custom,
  );
  assert.match(await clipboard("code"), /^02[0-9A-F]{27}000TFTSet19$/);
  await p.route("**/api/guide*", (r) => r.abort());
  await click('.site-tabs a[href="/pivot"]');
  await p.waitForURL(origin + "/pivot");
  await click('.site-tabs a[href="/emblems"]');
  await ready();
  assert.deepEqual(await grid(), nine);
  const url = await clipboard("share");
  assert(url.startsWith(origin + "/emblems?"));
  online = true;
  await p.goto(url);
  await ready();
  assert.deepEqual(await grid(), nine);
  assert.doesNotMatch(await p.innerText("#about"), /Saved/);
  await click('[data-level="8"]');
  assert.deepEqual(await grid(), custom);
  await click("#restore");
  assert.deepEqual(await grid(), original);
  await p.selectOption("#carry", "DA_Jinx19");
  await p.selectOption("#tank", "DA_Shyvana19");
  await ready();
  assert.match(await p.innerText("#title"), /Jinx.*Shyvana/);
  await click('[data-pool="avoid"]');
  assert(await p.isDisabled('[data-unit="DA_Jinx19"]'));
  const excluded = (await grid())
    .map(([id]) => id)
    .find((id) => id !== "DA_Jinx19" && id !== "DA_Shyvana19");
  await click('[data-unit="' + excluded + '"]');
  await click("#pool form button");
  await ready();
  assert(!(await grid()).some(([id]) => id === excluded));
  await click('[data-pool="collab"]');
  await click('[data-unit="DA_Jinx19"]');
  await p.keyboard.press("Escape");
  await ready();
  assert.equal(await p.locator('[data-trait="DA_Collab19"]').count(), 1);
  await click('[data-level="7"]');
  await ready();
  assert.equal((await grid()).length, 7);
  assert.equal(await p.locator(".reroll").count(), 2);
  for (const width of [
    320, 360, 390, 740, 741, 820, 881, 1024, 1064, 1201, 1450, 1680,
  ]) {
    await p.setViewportSize({ width, height: 810 });
    const over = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          "html,.site-bar,.panel,.head,#picks,#emblems button,#lines button,.build,.holder,.constraints,.switch,.legend",
        ),
      ]
        .filter((x) => x.scrollWidth > x.clientWidth + 1)
        .map((x) => x.innerText.slice(0, 32)),
    );
    assert.deepEqual(over, [], "overflow at " + width + ": " + over);
  }
  await click("#reset");
  await ready();
  assert.equal((await grid()).length, 8);
  assert.equal(await p.locator(".holder").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Emblems fallback, fast edits, highlights, item recipes, positions, import codes, share links, level switches, locks, Collab, exclusions and responsive layouts passed",
  );
} finally {
  await browser.close();
}
