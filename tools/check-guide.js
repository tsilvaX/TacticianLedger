// Run against npm start. Use the bundled stats and keep the test offline.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { chromium } from "playwright-core";
import { artifactMatches } from "../guide-core.js";

const seed = JSON.parse(gunzipSync(readFileSync("guide-seed.json.gz")));
const { catalog } = seed;
const origin = "http://127.0.0.1:" + (process.env.PORT || 3000);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
  });
  const errors = [],
    calls = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin)
      return route.fulfill({ path: "king.svg", contentType: "image/svg+xml" });
    if (url.pathname !== "/api/guide") return route.continue();
    const key = url.searchParams.get("unit") || "catalog";
    calls.push(key);
    await new Promise((resolve) => setTimeout(resolve, 80));
    return route.fulfill({ json: { ...seed[key], checked: Date.now() } });
  });
  const click = (s) => page.locator(s).first().click();
  const height = (s) => page.locator(s).evaluate((el) => el.offsetHeight);
  const visible = ".entry:not([hidden]) .open";
  const slugs = () =>
    page
      .locator(visible)
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.comp));
  const ready = () =>
    page.waitForFunction(
      () =>
        document.querySelector("#ranking button") &&
        document.querySelector("#status:not(.busy)"),
    );
  await page.goto(origin + "/anvil");
  await ready();
  const badges = await page
    .locator("#priorities [data-recommend]")
    .evaluateAll((buttons) =>
      buttons.map((button) => {
        const badge = button.querySelector(".tier");
        const box = button.getBoundingClientRect();
        const mark = badge.getBoundingClientRect();
        return {
          item: button.dataset.recommend,
          tier: badge.textContent,
          bottomLeft: mark.left <= box.left && mark.bottom >= box.bottom,
          underline: getComputedStyle(button).borderBottomWidth,
        };
      }),
    );
  assert.ok(badges.length);
  for (const badge of badges) {
    assert.equal(badge.tier, catalog.items[badge.item].tier);
    assert.ok(badge.bottomLeft);
    assert.equal(badge.underline, "0px");
  }
  const keys = ["DA_Artifact_Manazane", "DA_Artifact_GoldCollector"];
  const expected = catalog.comps.filter(
    (c) => artifactMatches(catalog, c, keys).length,
  );
  const before = calls.length;
  await page.fill("#artifactQuery", "manazane");
  await page.press("#artifactQuery", "Enter");
  await click("[data-artifact=" + keys[1] + "]");
  assert.deepEqual((await slugs()).sort(), expected.map((c) => c.slug).sort());
  assert.equal(calls.length, before);
  await page.fill("#query", "jazz jinx");
  const result = (await slugs())[0];
  assert.ok(result);
  await page.press("#query", "Enter");
  await ready();
  assert.equal(await page.locator("#holder").inputValue(), "DA_Yuumi19");
  assert.equal(await page.locator("#ranking button").count(), 2);
  assert.equal(await page.locator("#tiers [aria-pressed=true]").count(), 2);
  await click("#resetArtifacts");
  await page.fill("#query", "");
  await click("#regular");
  const n = Number(await page.innerText("#totalTrios"));
  assert.ok(n > 25);
  const actual = await page.evaluate(async () => {
    const box = document.querySelector("#builds");
    for (let i = 0; i < 100; i++) {
      const old = box.childElementCount;
      box.scrollTop = box.scrollHeight;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      if (box.childElementCount === old) break;
    }
    return box.querySelectorAll(".build").length;
  });
  assert.equal(actual, n);
  await page.selectOption("#sort", "games");
  assert.equal(await page.locator("#builds").evaluate((el) => el.scrollTop), 0);
  console.log(
    "Verified artifact matches and scrolled through",
    actual,
    "real trios",
  );
  const start = await height("#formation");
  const grip = await page.locator("#boardGrip").boundingBox();
  const x = grip.x + grip.width / 2,
    y = grip.y + grip.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 80, { steps: 4 });
  await page.mouse.up();
  const resized = await height("#formation");
  assert.ok(start - resized >= 75);
  await page.reload();
  await ready();
  assert.equal(await height("#formation"), resized);
  await page.press("#boardGrip", "Enter");
  assert.equal(await height("#formation"), start);
  for (const id of ["filterGrip", "trioGrip"]) {
    await page.press("#" + id, "Home");
    await page.press("#" + id, "End");
    await page.press("#" + id, "Enter");
  }
  const prior = calls.length;
  const last = await page.evaluate(() => {
    const options = [...document.querySelectorAll(".open")];
    for (const btn of options.slice(0, 16)) btn.click();
    return options[15].dataset.comp;
  });
  await page.waitForTimeout(450);
  await ready();
  assert.equal(new URL(page.url()).searchParams.get("comp"), last);
  assert.equal(
    await page.textContent("#headline h2"),
    catalog.comps.find((c) => c.slug === last).title,
  );
  assert.ok(
    calls.length - prior < 12,
    "Transient boards triggered excess stats requests",
  );
  console.log(
    "Verified rapid switches, drag, keyboard sizing, saved heights and reset",
  );
  for (const width of [1440, 1280, 1101, 970, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
  await click("#compactComp");
  await click("[data-artifact=" + keys[0] + "]");
  assert.ok((await slugs()).length > 0);
  await click(visible);
  assert.equal(await page.locator("#finderDialog").isVisible(), false);
  assert.equal(await page.locator("#ranking button").count(), 1);
  assert.deepEqual(errors, []);
  console.log("Verified compact finder and responsive layout");
} finally {
  await browser.close();
}
