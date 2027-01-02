import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:" + (process.env.PORT || 3000);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage({ reducedMotion: "reduce" });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(14000);
  await p.route("https://**", (r) => r.abort());
  await p.route("**/api/**", (r) => r.abort());
  const paths = [
    "/",
    "/?view=rivals",
    "/?view=awards",
    "/?view=activity",
    "/?view=sessions",
    "/anvil",
    "/pivot",
    "/emblems",
  ];
  const problems = [];
  for (const path of ["/pivot", "/anvil", "/emblems", "/"]) {
    await p.goto(origin + path);
    await p.evaluate(() => document.fonts.ready);
    assert.deepEqual(
      await p
        .locator(".site-tabs a")
        .evaluateAll((links) => links.map((a) => a.getAttribute("href"))),
      paths,
    );
    assert.equal(
      await p.locator(".site-tabs [aria-current]").getAttribute("href"),
      path,
    );
    for (const width of [
      320, 360, 386, 390, 420, 491, 610, 611, 740, 780, 830, 900, 1010, 1011,
      1100, 1171, 1279, 1280, 1366, 1399, 1400, 1450, 1536, 1728,
    ]) {
      await p.setViewportSize({ width, height: 800 });
      const failures = await p.evaluate(() => {
        const items = document.querySelectorAll(
          ".site-brand, .site-tabs a, .site-actions > *",
        );
        const errors = [];
        for (const el of items) {
          const { left, right, top, bottom, width, height } =
            el.getBoundingClientRect();
          const hit = document.elementFromPoint(
            left + width / 2,
            top + height / 2,
          );
          if (
            !height ||
            !width ||
            left < 0 ||
            right > innerWidth + 0.1 ||
            bottom > innerHeight ||
            !el.contains(hit) ||
            el.scrollWidth > el.clientWidth + 1
          )
            errors.push(
              el.textContent.trim() +
                ": " +
                [left, right, el.scrollWidth, el.clientWidth].join(","),
            );
        }
        if (document.querySelector(".site-bar").scrollWidth > innerWidth)
          errors.push("overflow");
        return errors;
      });
      if (failures.length) problems.push({ path, width, failures });
    }
  }
  assert.deepEqual(problems, []);
  await p.setViewportSize({ width: 360, height: 720 });
  for (const href of paths.slice(1).concat(["/anvil", "/"])) {
    await p.locator('.site-tabs a[href="' + href + '"]').click();
    await p.waitForSelector('.site-tabs [aria-current][href="' + href + '"]');
    assert.equal(new URL(p.url()).pathname, new URL(href, origin).pathname);
    assert.equal(await p.locator(".site-tabs a").count(), 8);
  }
  await p.setViewportSize({ width: 740, height: 360 });
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  assert(
    await p
      .locator(".site-tabs")
      .evaluate((el) => el.getBoundingClientRect().top >= 0),
  );
  assert.deepEqual(errors, []);
  console.log(
    "8 destinations across all 4 pages, narrow and wide layouts, mobile round trip and offline navigation passed",
  );
} finally {
  await browser.close();
}
