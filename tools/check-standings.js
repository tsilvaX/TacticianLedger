import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
import snap from "../snapshot.json" with { type: "json" };
import { matchHistory, sampleGames } from "../stats.js";
const origin = "http://127.0.0.1:" + (process.env.PORT || 3000);
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const p = await b.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 1380, height: 880 },
    reducedMotion: "reduce",
  });
  const errors = [],
    calls = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("https://**", (r) => r.abort());
  await p.route("**/api/**", (r) => {
    const url = new URL(r.request().url());
    calls.push(url.pathname);
    return r.fulfill({
      json: {
        source: "fixture",
        games: snap.players[url.searchParams.get("id")],
      },
    });
  });
  const click = (s) => p.locator(s).first().click();
  const ready = () => p.waitForSelector("#syncBar .refresh:enabled");
  async function download(view) {
    const pending = p.waitForEvent("download");
    await click("#saveStandings");
    const image = await pending;
    assert.equal(
      image.suggestedFilename(),
      "Tactician-Ledger-standings-" + view + ".png",
    );
    const data = await readFile(await image.path());
    assert.equal(data.readUInt32BE(16), 1200);
    assert(data.readUInt32BE(20) > 700);
  }
  await p.goto(origin);
  await ready();
  const requests = calls.length;
  const keep = await p.locator(".podiums").elementHandle();
  const chart = await p.locator(".trends").elementHandle();
  await download("overview");
  await click("#podiumSize");
  assert.equal(await p.locator(".pod-winner:visible").count(), 3);
  assert(!(await p.isVisible(".podiums")));
  await click(".pod-winner .pod-history");
  assert(await p.isVisible("dialog .pod-log"));
  await p.keyboard.press("Escape");
  await click("[data-view=form]");
  assert.equal(await p.locator(".sheet-cells button").count(), 60);
  assert.match(await p.innerText(".sheet-key"), /previous 20 games/);
  await download("form");
  await p.selectOption("#count", "50");
  await p.selectOption("#queue", "1100");
  const first = ".sheet-player:first-child ";
  const firstRow = first + ".sheet-cells [data-slot]";
  const firstName = await p.innerText(first + ".sheet-person b");
  const expected = sampleGames(
    snap.players[
      Object.keys(snap.players).find((id) => id.split("#")[0] === firstName)
    ],
    1100,
    50,
  );
  await p.locator(firstRow).last().focus();
  await p.keyboard.press("ArrowRight");
  assert.equal(await p.locator("button:focus").getAttribute("data-slot"), "20");
  assert.match(await p.innerText(".sheet-range"), /21–40/);
  await p.keyboard.press("Enter");
  assert(await p.isVisible("dialog .recap-actions"));
  await p.keyboard.press("Escape");
  await click('[data-page="1"]');
  assert.match(await p.innerText(".sheet-range"), /41–50/);
  assert.deepEqual(
    (await p.locator(firstRow).allInnerTexts()).map(Number),
    expected.slice(40).map((g) => g.placement),
  );
  for (let i = 0; i < 2; i++) await click('[data-page="-1"]');
  await click("[data-view=together]");
  const selected = Object.entries(snap.players).map(([id, games]) => ({
    id,
    games: sampleGames(games, 1100, 50),
  }));
  const shared = matchHistory(selected, true);
  assert.equal(
    await p.innerText(".sheet-controls strong"),
    shared.length + " shared lobbies",
  );
  const col = shared.findIndex((m) => m.entries.length >= 2);
  const slot = `[data-slot="${col}"]`;
  await p.locator(slot).first().hover();
  assert.equal(
    await p.locator(".sheet-entry").count(),
    shared[col].entries.length,
  );
  assert.deepEqual(
    (await p.locator(".sheet-entry .place").allInnerTexts()).map(Number),
    shared[col].entries.map((e) => e.game.placement),
  );
  assert.equal(await p.locator(slot + ".ahead").count(), 1);
  await click(slot);
  assert.equal(
    await p.locator("dialog .game[open]").count(),
    shared[col].entries.length,
  );
  await p.keyboard.press("Escape");
  await download("together");
  assert.equal(calls.length, requests);
  assert(await keep.evaluate((n) => n.isConnected));
  assert(await chart.evaluate((n) => n.isConnected));
  await click("[data-copy-board]");
  const url = await p.evaluate(() => navigator.clipboard.readText());
  assert.equal(url, origin + "/?board=together&queue=ranked&games=50");
  await p.goto(url);
  await ready();
  assert(await p.isVisible(".pod-winners"));
  assert(await p.isVisible("[data-view=together][aria-pressed=true]"));
  await click("[data-view=form]");
  await p.goBack();
  await p.waitForSelector("[data-view=together][aria-pressed=true]");
  console.log(
    "Leaderboard filters, scorecards, shared matches, keyboard paging, public link and Back passed",
  );
  for (const width of [320, 360, 390, 620, 730, 785, 875, 980, 1200, 1380]) {
    await p.setViewportSize({ width, height: 820 });
    await p.waitForTimeout(110);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    const errors = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".pod-winner,.sheet-line,.sheet-actions,.sheet-cells,.sheet-match,.sheet-player,.leader-heading,.sheet-controls",
        ),
      ]
        .filter((n) => n.scrollWidth > n.clientWidth + 1)
        .map((n) => n.className),
    );
    assert.deepEqual(errors, [], String(width));
    assert(
      (await p.locator(".sheet-cells").first().locator(":scope > *").count()) >=
        8,
    );
  }
  await p.setViewportSize({ width: 390, height: 820 });
  await p.waitForTimeout(130);
  await click('[data-page="1"]');
  assert.match(await p.innerText(".sheet-range"), /^11–/);
  await p.selectOption("#count", "5");
  await p.selectOption("#queue", "1090");
  for (const mode of [
    "form",
    "together",
    "overview",
    "together",
    "form",
    "overview",
  ])
    await click("[data-view=" + mode + "]");
  await click("#podiumSize");
  assert(await p.isVisible(".podiums"));
  await click(".pod-links button:last-child");
  assert.equal(
    await p
      .locator(".pod-links button:last-child")
      .getAttribute("aria-pressed"),
    "true",
  );
  let added = 0;
  await p.route("**/api/sync?*", (r) => {
    const id = new URL(r.request().url()).searchParams.get("id");
    const games = snap.players[id];
    const append = games.length
      ? Array.from({ length: added }, (_, i) => ({
          ...games[0],
          mid: "NA1_" + (7000000000 + i),
          placement: Object.keys(snap.players).indexOf(id) + 1,
          time: 1900000000000 + i * 4000000,
          endedAt: 1900002000000 + i * 4000000,
        })).reverse()
      : [];
    return r.fulfill({
      json: { source: "fixture", games: [...append, ...games] },
    });
  });
  await p.goto(origin + "/?board=together&games=50");
  await ready();
  const selectedCell = ".sheet-cells [aria-pressed=true]";
  added = 1;
  await click(".refresh");
  await ready();
  assert.equal(await p.getAttribute(selectedCell, "data-slot"), "0");
  assert.equal(await p.locator(".sheet-entry").count(), 3);
  await p.locator('[data-slot="2"]').first().focus();
  assert.equal(await p.getAttribute(selectedCell, "data-slot"), "2");
  const prior = await p.getAttribute(selectedCell, "aria-label");
  added++;
  await click(".refresh");
  await ready();
  assert.equal(await p.getAttribute(selectedCell, "data-slot"), "3");
  assert.equal(await p.getAttribute(selectedCell, "aria-label"), prior);
  console.log(
    "New lobbies appear immediately while inspected games stay selected after refresh",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Compact state, rapid switching, mobile paging and responsive sizes passed",
  );
} finally {
  await b.close();
}
