import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import snapshot from "../snapshot.json" with { type: "json" };
import { sessions } from "../sessions.js";
import { bingoRecords, progress, sessionCard } from "../bingo.js";
const groups = sessions(
  Object.entries(snapshot.players).map(([id, games]) => ({ id, games })),
);
const origin = "http://127.0.0.1:" + (process.env.PORT || 3000);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
    reducedMotion: "reduce",
    viewport: { width: 1370, height: 810 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let calls = 0,
    add = false;
  const { fullest, fastest } = bingoRecords(groups);
  const group = fullest.group;
  const through = group.rounds[1];
  const added = through.entries
    .slice(0, 2)
    .map(({ player, game }) => ({
      id: player.id,
      game: {
        ...game,
        mid: "NA1_999980124",
        time: through.time - 30000,
        endedAt: through.time - 5000,
      },
    }));
  await page.route("https://**", (r) => r.abort());
  await page.route("**/api/**", (r) => {
    calls++;
    const id = new URL(r.request().url()).searchParams.get("id");
    const incoming = added.find((e) => e.id === id)?.game;
    const games = snapshot.players[id];
    return r.fulfill({
      json: {
        games: add && incoming ? [incoming, ...games] : games,
        source: "fixture",
      },
    });
  });
  const ready = () => page.waitForSelector("#syncBar .refresh:enabled");
  const click = (s) => page.locator(s).first().click();
  const text = (s) => page.locator(s).first().innerText();
  const count = (s) => page.locator(s).count();
  const expectProgress = (g, end) => {
    const state = progress(sessionCard(g), end);
    return Promise.all([
      count(".stamp").then((n) => assert.equal(n, 16)),
      count(".stamp.line,.stamp.marked").then((n) =>
        assert.equal(n, state.filled),
      ),
      count(".stamp.near").then((n) => assert.equal(n, state.near.length)),
      count("[data-line]").then((n) => assert.equal(n, state.completed.length)),
    ]);
  };
  await page.goto(origin);
  await ready();
  const baseline = calls;
  await click(".bingo-tease");
  assert.equal(page.url(), origin + "/?session=latest&bingo=1");
  await expectProgress(groups[0], groups[0].rounds.length);
  await click(".bingo-records summary");
  await click(".record-milestones [data-first]");
  assert.equal(
    await text(".bingo-rewind strong"),
    "Game " + fastest.first + " / " + fastest.group.rounds.length,
  );
  await page.selectOption(".session-actions select", String(fullest.index));
  await expectProgress(group, group.rounds.length);
  await click("[data-line]");
  assert.equal(await count(".stamp:not(.outside)"), 4);
  await click("[data-need]");
  assert.equal(await count(".stamp.outside"), 0);
  assert(await page.isVisible(".square-missing"));
  await click(".stamp.line");
  await click(".square-hits button");
  assert(await page.isVisible("dialog .round-nav"));
  await page.keyboard.press("Escape");
  await click("[data-replay]");
  await page.waitForFunction(
    () => document.querySelector(".bingo-controls input").value === "2",
  );
  await click("[data-replay]");
  await expectProgress(group, 2);
  assert.equal(
    await page.getAttribute("[data-replay]", "aria-label"),
    "Play session",
  );
  await page.focus(".bingo-controls input");
  await page.keyboard.press("ArrowRight");
  await expectProgress(group, 3);
  await page.keyboard.press("ArrowLeft");
  await expectProgress(group, 2);
  const download = page.waitForEvent("download");
  await click(".session-share .dark");
  assert.equal(
    (await download).suggestedFilename(),
    "Tactician-Ledger-bingo-" + group.id + "-G2.png",
  );
  await click(".session-share .session-nav");
  await page.waitForSelector(".session-share .session-nav:has-text('Copied')");
  const url = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(
    url,
    origin + "/?session=" + group.id + "&bingo=1&through=" + through.mid,
  );
  assert.equal(calls, baseline);
  await page.goto(url);
  await ready();
  await expectProgress(group, 2);
  await click(".session-switch button:first-child");
  assert(await page.isVisible(".session-hero"));
  await page.goBack();
  await page.waitForSelector(".bingo-controls");
  await expectProgress(group, 2);
  add = true;
  await click("#syncBar .refresh");
  await ready();
  assert.equal(
    await text(".bingo-rewind strong"),
    "Game 3 / " + (group.rounds.length + 1),
  );
  assert.equal(new URL(page.url()).searchParams.get("through"), through.mid);
  console.log(
    "Bingo, session rewind, late insert, replay, PNG and exact game links passed",
  );
  await click("[data-last]");
  await click(".bingo-records summary");
  await page.waitForSelector(".record-person");
  for (const width of [
    320, 345, 375, 390, 475, 612, 700, 701, 760, 849, 856, 940, 1040, 1141,
    1200, 1366, 1680,
  ]) {
    await page.setViewportSize({ width, height: 810 });
    const clipped = await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll(
          ".stamp,.session-actions,.bingo-layout,.bingo-person,.record-person,.bingo-controls,.bingo-records,.bingo-top,.bingo-grid,.stamp-tag,.bingo-rewind",
        ),
      ]
        .filter(
          (el) =>
            el.scrollWidth > el.clientWidth + 2 ||
            (el.scrollHeight > el.clientHeight + 2 && el.matches(".stamp")),
        )
        .map((el) => [
          el.className,
          el.scrollWidth,
          el.clientWidth,
          el.scrollHeight,
          el.clientHeight,
        ]),
    );
    assert.deepEqual(clipped, [], width + " " + JSON.stringify(clipped));
  }
  await click(".archive-launch");
  for (const mode of ["near", "bingo"]) {
    await page.selectOption(".archive-tools select", mode);
    assert((await count(".past-games button")) > 0);
  }
  await click(".past-games button");
  assert((await count("[data-line]")) > 0);
  assert.deepEqual(errors, []);
  console.log("Archive, season records, responsive widths 320–1680 passed");
} finally {
  await browser.close();
}
