import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import snap from "../snapshot.json" with { type: "json" };
import { dailyRounds, utcDay } from "../five.js";
import { scoutRows, spotlight } from "../scouting.js";
const origin = "http://127.0.0.1:" + (process.env.PORT || 3000);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  let calls = 0;
  await p.route("https://**", (r) => r.abort());
  await p.route("**/api/**", (r) => {
    calls++;
    const id = new URL(r.request().url()).searchParams.get("id");
    return r.fulfill({ json: { games: snap.players[id], source: "fixture" } });
  });
  const click = (s) => p.locator(s).first().click();
  const ready = () =>
    p.waitForSelector("#syncBar .refresh:enabled", { state: "attached" });
  const sizes = async (selector) => {
    for (const width of [320, 360, 390, 510, 620, 700, 764, 875, 1080, 1370]) {
      await p.setViewportSize({ width, height: 810 });
      const clipped = await p.evaluate(
        (s) =>
          [document.documentElement, ...document.querySelectorAll(s)]
            .filter((n) => n.scrollWidth > n.clientWidth + 2)
            .map(
              (n) =>
                n.tagName +
                "." +
                n.className +
                " " +
                n.scrollWidth +
                "/" +
                n.clientWidth,
            ),
        selector,
      );
      assert.deepEqual(
        clipped,
        [],
        width + " " + selector + " " + clipped.join(", "),
      );
    }
  };
  const date = utcDay(),
    rounds = dailyRounds(snap, date);
  await p.goto(origin + "/?daily=" + date);
  await ready();
  await p.waitForSelector("[data-pick]");
  assert.equal(await p.locator(".five-board .place").count(), 0);
  await sizes(
    "dialog,.five,.five-picks,.five-board,.five-units,.lineup-launch",
  );
  await p.keyboard.press(String(rounds[0].answer + 1));
  await p.waitForSelector(".five-reveal .hit");
  await p.keyboard.press("Escape");
  await p.waitForSelector("dialog", { state: "hidden" });
  assert.equal(new URL(p.url()).search, "");
  await p.reload();
  await ready();
  const syncCalls = calls;
  await click("#playFive");
  await p.waitForSelector(".five-board");
  assert.equal(await p.locator(".five-board").count(), 2);
  await sizes("dialog,.five,.five-board,.five-units");
  for (let i = 1; i < 5; i++) {
    const round = rounds[i];
    await p.keyboard.press(String(round.answer + 1));
    assert.equal(await p.locator(".five-picks .hit").count(), 1);
    assert.deepEqual(
      (await p.locator(".five-board .place").allTextContents()).map(Number),
      round.sides.map((e) => e.game.placement),
    );
    await p.keyboard.press("1");
    await p.keyboard.press("Enter");
  }
  await p.waitForSelector(".five-total");
  assert.match(await p.innerText(".five-total"), /5\s*\/\s*5/);
  await click(".five-rounds summary");
  await sizes("dialog,.five,.five-rounds summary");
  await click("[data-share-five]");
  await p.waitForSelector("[data-share-five]:has-text('Copied')");
  const text = await p.evaluate(() => navigator.clipboard.readText());
  assert(text.endsWith(origin + "/?daily=" + date));
  assert(!text.includes("NA1_") && text.includes("🟩🟩🟩🟩🟩"));
  assert.equal(await p.locator("[data-five-date]").count(), 7);
  await click("[data-five-date]");
  await p.waitForSelector(".five-board");
  assert(!(await p.innerText(".five-note")).includes(date));
  await p.keyboard.press("Escape");
  await click("#playFive");
  await p.waitForSelector(".five-total");
  await click("[data-practice=duel]");
  assert.equal(await p.locator(".five-board").count(), 2);
  await click("[data-pick]");
  await click("[data-practice=player]");
  assert.equal(await p.locator(".five-board").count(), 1);
  await click("[data-daily]");
  assert(await p.isVisible(".five-total"));
  await p.keyboard.press("Escape");
  console.log(
    "Daily questions, saved answers, share grid, keyboard, review and practice passed",
  );
  await click(".scout-teaser");
  const rows = scoutRows(
    Object.entries(snap.players).map(([id, games]) => ({
      id,
      games: games.slice(0, 20),
    })),
  );
  assert.equal(
    await p
      .locator("[data-scout-unit][aria-expanded=true]")
      .getAttribute("data-scout-unit"),
    spotlight(rows).id,
  );
  await sizes(
    "#scout,.scout-row,.scout-detail,.scout-owner,.scout-links,.award-tabs",
  );
  await p.fill("#scoutFind", "Jinx");
  assert.equal(await p.locator(".scout-entry").count(), 1);
  await click("[data-scout-unit]");
  await click("[data-copy-unit]");
  await p.waitForSelector("[data-copy-unit]:has-text('Copied')");
  const scout = await p.evaluate(() => navigator.clipboard.readText());
  assert.equal(scout, origin + "/?view=awards&list=scout&unit=DA_Jinx19");
  await click("[data-status=contested]");
  assert.equal(
    await p.innerText("dialog .found-gear>span:nth-child(2)"),
    "Jinx",
  );
  assert.match(await p.innerText("dialog .history-focus"), /Contested/);
  await p.keyboard.press("Escape");
  await click("[data-item]");
  await p.waitForSelector(".comp-detail:not([hidden])");
  assert(p.url().includes("list=items&build=DA_Jinx19."));
  await p.goBack();
  await p.waitForSelector(".scout-detail");
  await p.selectOption("#scoutMode", "friends");
  await click("[data-scout-unit]");
  await click("[data-meeting]");
  assert((await p.locator("dialog .game").count()) >= 2);
  await p.keyboard.press("Escape");
  await p.selectOption("#scoutScope", "Thorns#ESP");
  assert.equal(await p.inputValue("#scoutMode"), "all");
  await p.fill("#scoutFind", "no such champion");
  await click("[data-clear]");
  assert.equal(await p.inputValue("#scoutFind"), "");
  await click("[data-show-more]");
  assert.equal(await p.locator(".scout-entry").count(), 32);
  await p.selectOption("#count", "0");
  await p.selectOption("#scoutMode", "compare");
  for (const mode of [
    "avg",
    "pressure",
    "top",
    "contested",
    "games",
    "change",
  ]) {
    await p.selectOption("#scoutSort", mode);
    await click("[data-scout-unit]");
    assert.equal(await p.locator(".scout-detail").count(), 1);
  }
  assert.equal(calls, syncCalls);
  assert.deepEqual(errors, []);
  console.log(
    "Scouting reports, exact matches, item stats, squad contests, filters and responsive layout passed without further requests",
  );
} finally {
  await browser.close();
}
