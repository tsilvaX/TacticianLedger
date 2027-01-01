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
    permissions: ["clipboard-read", "clipboard-write"],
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
  async function expectNoItem() {
    assert.equal(await page.textContent("#trioKey"), "No required item");
    assert.equal(await page.locator("[data-swaps]").count(), 0);
    assert.equal(await page.locator("#ranking .chosen").count(), 0);
    assert.equal(await page.locator("#regular").isVisible(), false);
  }
  async function expectItem(key) {
    assert.equal(await page.getAttribute("#trioKey img", "data-id"), key);
    const rows = page.locator("#builds .build");
    assert.ok((await rows.count()) > 0);
    assert.equal(
      await rows
        .locator(
          '.gear:first-child > .item:first-child img[data-id="' + key + '"]',
        )
        .count(),
      await rows.count(),
    );
  }
  await page.goto(origin + "/anvil");
  await ready();
  await expectNoItem();
  await click('[data-type="radiants"]');
  await expectNoItem();
  await click('[data-key="DA_GuinsoosRagebladeRadiant"]');
  await expectItem("DA_GuinsoosRagebladeRadiant");
  await click("#tiers [data-key][aria-pressed=false]");
  await click("#compareOffers");
  assert.equal(await page.locator("#comparisonRows button").count(), 2);
  assert.ok(await page.locator("#comparisonRows .compare-avg").count());
  await page.keyboard.press("Escape");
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
  await expectNoItem();
  assert.equal(await page.locator("#ranking button").count(), 2);
  assert.equal(await page.locator("#tiers [aria-pressed=true]").count(), 2);
  await click("#resetArtifacts");
  await page.fill("#query", "");
  const standardCount = await page.innerText("#totalTrios");
  await click("#compareOffers");
  assert.equal(await page.locator("#comparisonRows button").count(), 2);
  await page.selectOption("#compareOrder", "keep");
  await page.selectOption("#compareMin", "50");
  await page.keyboard.press("Escape");
  await expectNoItem();
  assert.equal(await page.inputValue("#min"), "100");
  await page.selectOption("#scope", "DA_Jinx19");
  await page.keyboard.press("c");
  await page.waitForSelector("#offerCompare[open]");
  const manazane = "[data-compare-key=" + keys[0] + "]";
  assert.equal(await page.getAttribute(manazane, "data-holder"), "DA_Jinx19");
  await page.selectOption("#compareUnit", "");
  assert.equal(await page.getAttribute(manazane, "data-holder"), "DA_Yuumi19");
  const preview = await page.innerText(manazane + " .compare-avg");
  await click(manazane);
  assert.equal(
    await page.locator("#builds .build > b").first().innerText(),
    preview,
  );
  assert.equal(await page.inputValue("#scope"), "");
  await expectItem(keys[0]);
  console.log(
    "Verified artifact and radiant comparisons, auto holders, cancel and drill-down",
  );
  await click("[data-inspect=" + keys[0] + "]");
  await expectItem(keys[0]);
  const partner = page
    .locator("#builds .build")
    .first()
    .locator(".gear")
    .first()
    .locator("[data-keep]")
    .first();
  const equipped = await partner.getAttribute("data-keep");
  await partner.click();
  await click("#compareOffers");
  assert(await page.isDisabled("#compareUnit"));
  assert(await page.isDisabled("#gridMode"));
  assert.equal(await page.inputValue("#compareUnit"), "DA_Yuumi19");
  await page.keyboard.press("Escape");
  assert.equal(
    await page.locator(".held img").getAttribute("data-id"),
    equipped,
  );
  assert(await page.locator("#builds .build").count());
  assert(
    await page
      .locator("#builds .build")
      .evaluateAll(
        (rows, key) =>
          rows.every((r) =>
            Array.from(
              r.querySelectorAll(".gear:first-child [data-keep]"),
            ).some((b) => b.dataset.keep === key),
          ),
        equipped,
      ),
  );
  await click("#base [data-lock]");
  const picker = page.locator("#lockQuery");
  const topY = (await picker.boundingBox()).y;
  await picker.fill("Deathcap");
  assert.equal((await picker.boundingBox()).y, topY);
  await picker.press("Enter");
  assert.equal(await page.locator("#lockDialog").isVisible(), false);
  assert.equal(await page.locator(".held [data-unlock]").count(), 2);
  await page.selectOption("#holder", "DA_Jinx19");
  assert.equal(await page.locator(".held [data-unlock]").count(), 0);
  await page.selectOption("#holder", "DA_Yuumi19");
  await expectItem(keys[0]);
  console.log("Verified item locks and changing holders");
  await ready();
  const checksBefore = calls.length;
  await click("[data-swaps]");
  await page.waitForSelector("#swapDialog[open]");
  const rows = page.locator("#swapRows .swap-line");
  const unit = catalog.comps
    .find((c) => c.slug === result)
    .board.find((p) => p.id === "DA_Yuumi19");
  assert.equal(await rows.count(), new Set(unit.gear).size + 1);
  for (const row of await rows.all()) {
    const ids = await row
      .locator(".gear img")
      .evaluateAll((ns) => ns.map((n) => n.dataset.id).sort());
    const sample = seed.DA_Yuumi19.trios.find(
      ([parts]) => [...parts].sort().join() === ids.join(),
    );
    if (!sample) {
      assert.equal(await row.locator(".swap-missing").count(), 1);
      assert.equal(await row.locator("[data-swap]").count(), 0);
    } else {
      const [, n, sum, top] = sample;
      assert.deepEqual(await row.locator("[data-stat]").allTextContents(), [
        (sum / n).toFixed(2),
        ((100 * top) / n).toFixed(1) + "%",
        n.toLocaleString("en-US"),
      ]);
    }
  }
  await page.keyboard.press("Escape");
  await expectItem(keys[0]);
  assert.equal(await page.locator(".held [data-unlock]").count(), 0);
  await page.keyboard.press("s");
  await page.waitForSelector("#swapDialog[open]");
  await page.setViewportSize({ width: 320, height: 700 });
  assert(
    await page
      .locator("#swapDialog")
      .evaluate((n) => n.scrollWidth === n.clientWidth),
  );
  await page.setViewportSize({ width: 1366, height: 768 });
  const swap = page.locator(".swap-line:has([data-swap])").first();
  const trio = await swap
    .locator(".gear img")
    .evaluateAll((ns) => ns.map((n) => n.dataset.id).sort());
  await swap.locator("button").click();
  assert.equal(await page.locator(".held [data-unlock]").count(), 2);
  assert.equal(await page.locator("#builds .build").count(), 1);
  assert.deepEqual(
    await page
      .locator("#builds .build .gear:first-child img")
      .evaluateAll((ns) => ns.map((n) => n.dataset.id).sort()),
    trio,
  );
  await click("[data-unlock]");
  await click("[data-unlock]");
  assert.equal(calls.length, checksBefore);
  console.log(
    "Verified published swap counts, missing trios, mobile sizing and locking a pair without a request",
  );
  await click("#regular");
  assert.equal(await page.innerText("#totalTrios"), standardCount);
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
  await expectNoItem();
  await click("[data-key=DA_Artifact_LichBane]");
  await click("[data-key=DA_Artifact_Manazane]");
  await expectItem(keys[0]);
  await click("[data-key=DA_Artifact_Manazane]");
  await expectNoItem();
  await click("[data-inspect=DA_Artifact_LichBane]");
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
  await expectNoItem();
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
  await expectNoItem();
  assert.deepEqual(errors, []);
  console.log("Verified compact finder and responsive layout");
  await click("[data-share-offer]");
  const sharedLink = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(new URL(sharedLink).searchParams.get("offers"), keys[0]);
  const slug = new URL(sharedLink).searchParams.get("comp");
  await page.goto(sharedLink);
  await ready();
  assert.equal(await page.locator("#tiers [aria-pressed=true]").count(), 1);
  await expectNoItem();
  assert.equal(new URL(page.url()).searchParams.get("comp"), slug);
  await page.goto(origin + "/anvil?comp=retired-test-guide&offers=" + keys[0]);
  await ready();
  assert(await page.locator("#guide-notice").isVisible());
  assert.equal(await page.locator("#tiers [aria-pressed=true]").count(), 0);
  await click("#guide-notice button");
  assert(!(await page.locator("#guide-notice").isVisible()));
  assert.notEqual(
    new URL(page.url()).searchParams.get("comp"),
    "retired-test-guide",
  );
  assert.deepEqual(errors, []);
  console.log("Verified shared offers and retired guide warnings");
  const opts = [
    "DA_Artifact_Manazane",
    "DA_Artifact_GamblersBlade",
    "DA_Artifact_NavoriFlickerblade",
    "DA_Artifact_Fishbones",
  ];
  await page.goto(
    origin + "/anvil?comp=set-19-ionic-spazz&offers=" + opts.join(","),
  );
  await ready();
  const checked = calls.length;
  await page.keyboard.press("m");
  await page.waitForSelector("#holderGrid .grid-cell");
  assert.equal(
    await page.locator("#holderGrid .grid-cell").count(),
    4 * (await page.locator("#priorities .unit").count()),
  );
  const gridTarget =
    "#holderGrid [data-holder=DA_Yuumi19][data-compare-key=DA_Artifact_Manazane]";
  await page.selectOption("#compareMin", "50");
  await page.selectOption("#compareOrder", "keep");
  const expectedAvg = await page.innerText(gridTarget + " strong");
  await click("#singleMode");
  const [singleGames, singleSum] = seed.DA_Yuumi19.singles[opts[0]];
  assert.equal(
    await page.innerText(gridTarget + " strong"),
    (singleSum / singleGames).toFixed(2),
  );
  assert.equal(await page.locator(".grid-pair").count(), 0);
  assert(!(await page.isVisible("#compareOrder")));
  assert(!(await page.isVisible("#compareAll")));
  await click("#shareGrid");
  const itemLink = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(new URL(itemLink).searchParams.get("view"), "items");
  await click("#gridMode");
  assert.equal(await page.innerText(gridTarget + " strong"), expectedAvg);
  assert(await page.isVisible("#compareOrder"));
  await page.focus(gridTarget);
  await page.keyboard.press("ArrowUp");
  assert.equal(
    await page.evaluate(() => document.activeElement.dataset.holder),
    "DA_Jinx19",
  );
  await page.keyboard.press("ArrowDown");
  assert(
    await page
      .locator(gridTarget)
      .evaluate((n) => n === document.activeElement),
  );
  await click("#shareGrid");
  const gridLink = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(new URL(gridLink).searchParams.get("view"), "units");
  assert.equal(calls.length, checked);
  await page.keyboard.press("Escape");
  await expectNoItem();
  await page.goto(gridLink);
  await ready();
  assert.equal(await page.inputValue("#compareMin"), "50");
  assert.equal(await page.inputValue("#compareOrder"), "keep");
  assert.equal(await page.innerText(gridTarget + " strong"), expectedAvg);
  for (const width of [320, 390, 735, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    assert(
      await page
        .locator("#offerCompare")
        .evaluate((n) => n.scrollWidth === n.clientWidth),
    );
  }
  await click(gridTarget);
  await expectItem(opts[0]);
  assert.equal(await page.inputValue("#holder"), "DA_Yuumi19");
  assert.equal(
    await page.locator("#builds .build > b").first().innerText(),
    expectedAvg,
  );
  await page.goto(itemLink);
  await ready();
  assert.equal(
    await page.innerText(gridTarget + " strong"),
    (singleSum / singleGames).toFixed(2),
  );
  await click(gridTarget);
  await expectItem(opts[0]);
  assert.equal(await page.inputValue("#holder"), "DA_Yuumi19");
  assert.deepEqual(errors, []);
  console.log(
    "Verified grid navigation, link filters, no extra requests, screen widths and exact trio",
  );
} finally {
  await browser.close();
}
