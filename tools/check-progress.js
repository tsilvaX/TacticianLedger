// Run against a local server with the archived squad and Academy data.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import snap from "../snapshot.json" with { type: "json" };
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const { catalog } = JSON.parse(gunzipSync(readFileSync("guide-seed.json.gz")));
const origin = "http://127.0.0.1:" + (process.env.PORT || 3000);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1380, height: 900 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(10000);
  const click = (s) => p.locator(s).first().click();
  const ready = () => p.waitForSelector("#syncBar .refresh:enabled");
  const size = async (width) => {
    await p.setViewportSize({ width, height: 800 });
    const overflow = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          "html,header,nav,.row,dialog[open],.profile-history,section:not(.home),.site-bar,.search-row,.section-head,#pool,#shopping,.tray,#matches,.backup,.line-key,.budget,.pool-band,.faces,#mobile",
        ),
      ]
        .filter((x) => x.scrollWidth > x.clientWidth + 1)
        .map((x) => x.className || x.id || x.tagName),
    );
    assert.deepEqual(overflow, [], "overflow at " + width + ": " + overflow);
  };
  await p.route("https://**", (r) => r.abort());
  const id = "Thorns#ESP";
  let added = false;
  await p.route("**/api/sync?*", (r) => {
    const who = new URL(r.request().url()).searchParams.get("id");
    const games = snap.players[who];
    const extra =
      added && who === id
        ? [
            {
              ...games[0],
              mid: "NA1_9877654321",
              time: 1900000000000,
              endedAt: 1900000100000,
              placement: 3,
              before: snap.ratings[id],
            },
          ]
        : [];
    return r.fulfill({
      json: { source: "fixture", games: [...extra, ...games] },
    });
  });
  await p.goto(origin);
  await ready();
  const row = p.locator(".row.player").filter({ hasText: "Thorns" });
  const places = row.locator(".place");
  const values = () => places.allTextContents().then((t) => t.map(Number));
  assert.deepEqual(
    await values(),
    snap.players[id].slice(0, 20).map((g) => g.placement),
  );
  await row.locator("[data-lobby]").first().hover();
  assert((await p.locator(".same-lobby").count()) > 1);
  await places.nth(19).click();
  assert(await p.locator("dialog .game[open]").count());
  await p.keyboard.press("Escape");
  for (const width of [
    320, 390, 620, 699, 701, 740, 819, 840, 1001, 1051, 1130, 1311, 1471,
  ])
    await size(width);
  await row.locator(".who").click();
  assert.equal(await p.innerText(".profile-tabs .active"), "History");
  assert.equal(await p.locator("dialog .game[open]").count(), 1);
  assert((await p.locator("dialog .game[open] .unit").count()) > 0);
  await click(".run-list summary");
  await click('[data-group="friends"]');
  await size(320);
  await click('[data-run="vs/kotooriiii#4236"]');
  const other = new Set(snap.players["kotooriiii#4236"].map((g) => g.mid));
  assert((await p.locator("dialog .game").count()) > 0);
  assert(
    (
      await p
        .locator("dialog .game")
        .evaluateAll((rows) =>
          rows.map((d) => d.dataset.board.split("/").pop()),
        )
    ).every((mid) => other.has(mid)),
  );
  await click(".current-run");
  await click(".run-list summary");
  await click('[data-run^="run/"]');
  assert((await p.innerText(".current-run")).includes("All queues"));
  await click(".current-run");
  await click(".set-mark");
  assert(await p.isVisible(".clear-mark"));
  await p.keyboard.press("Escape");
  added = true;
  await p.reload();
  await ready();
  assert(
    (await row.locator(".checkpoint-badge").innerText()).includes("+1 game"),
  );
  await row.locator(".who").click();
  await click('[data-run="checkpoint"]');
  assert.equal(await p.locator("dialog .game").count(), 1);
  assert(
    (await p.getAttribute("dialog .game", "data-board")).endsWith(
      "/NA1_9877654321",
    ),
  );
  await click(".clear-mark");
  await p.keyboard.press("Escape");
  await size(1380);
  await row.locator(".visit-room").click();
  assert(await p.isVisible(".resident"));
  await p.keyboard.press("Escape");
  await p.selectOption("#count", "50");
  assert.equal(await places.count(), 20);
  await p.selectOption("#count", "5");
  assert.equal(await places.count(), 5);
  console.log(
    "20 placements, shared lobby hover, player history, sessions, friend filters, checkpoint reload and room passed",
  );
  let requests = 0;
  await p.route("**/api/guide", (r) => {
    requests++;
    // The simulated live response must stay fresh even when the seed ages.
    return r.fulfill({ json: { ...catalog, checked: Date.now() } });
  });
  await p.getByRole("link", { name: "Pivot", exact: true }).click();
  await p.waitForSelector(".line");
  await p.waitForFunction(() =>
    document.querySelector("#source").textContent.startsWith("Patch"),
  );
  assert.equal(await p.locator(".line").count(), catalog.comps.length);
  const unit = (id) => '[data-id="DA_' + id + '19"]';
  await click(unit("Jinx"));
  await p.keyboard.press("/");
  await p.keyboard.type("Yuumi");
  await p.keyboard.press("Enter");
  await p.locator("#find").fill("");
  for (const id of ["Shyvana", "Galio", "Annie"]) await click(unit(id));
  await click('[data-mode="contested"]');
  await click(unit("Lucian"));
  const jazz = '.line[data-slug="set-19-ionic-spazz"]';
  assert((await p.innerText("#selected")).includes("Jinx"));
  await click("#avoid");
  assert(!(await p.isVisible(jazz)));
  await click("#avoid");
  await click(jazz);
  await click('[data-goal="core"]');
  await p.fill("#gold", "50");
  assert.match(await p.innerText("#cash"), /4g short/);
  await p.selectOption('[data-target="DA_Smeech19"]', "0");
  assert.match(await p.innerText("#cash"), /8 rolls after buys/);
  await p.selectOption("#backup", "set-19-ahri-yuumi");
  await click('[aria-label="Buy Yuumi for both"]');
  assert.equal(await p.inputValue("#gold"), "46");
  await click("#roll");
  assert.equal(await p.inputValue("#gold"), "44");
  await click("#undo");
  assert.equal(await p.inputValue("#gold"), "46");
  await click("#swap");
  assert.match(await p.innerText("#selected"), /Ahri Yuumi/);
  await click("#swap");
  assert.match(
    await p.getAttribute("#open-anvil", "href"),
    /anvil\?comp=set-19-ionic-spazz/,
  );
  for (let i = 0; i < 10; i++) {
    await p.fill("#query", i % 2 ? "Jinx" : "Ahri Yuumi");
    assert.match(await p.innerText("#selected"), /Jazz Jinx/);
  }
  assert.equal(requests, 1);
  await p.fill("#query", "");
  await p.reload();
  await p.waitForSelector(".line");
  assert.equal(await p.inputValue("#gold"), "46");
  assert.equal(await p.inputValue('[data-target="DA_Smeech19"]'), "0");
  for (const width of [
    320, 360, 390, 740, 820, 850, 1100, 1130, 1241, 1380, 1720,
  ]) {
    await size(width);
    if (width < 1100)
      for (const n of [0, 1, 2]) {
        await click('#mobile [data-page="' + n + '"]');
        await size(width);
      }
  }
  await click("#reset");
  assert.equal(await p.inputValue("#gold"), "");
  assert.equal(await p.locator(".tray button").count(), 0);
  await click("#undo");
  assert.equal(await p.inputValue("#gold"), "46");
  await click("#source");
  assert.match(await p.innerText("#stamp"), /TFT Academy/);
  assert.deepEqual(errors, []);
  console.log(
    "Pivot inventory, contested marks, purchase budget, switching, versioned guides, saved plans, undo and responsive layouts passed",
  );
} finally {
  await browser.close();
}
