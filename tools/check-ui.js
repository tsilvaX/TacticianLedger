// Run against a local server. The historical fixture never leaves this browser context.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { chromium } from "playwright-core";
import snap from "../snapshot.json" with { type: "json" };

const local = "http://127.0.0.1:" + (process.env.PORT || 3000) + "/";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const p = await b.newPage();
  const errors = [];
  p.on("pageerror", (error) => errors.push(error.message));
  const ready = () => p.waitForSelector("#syncBar .refresh:enabled");
  const click = (selector) => p.locator(selector).first().click();
  const game = snap.players["Thorns#ESP"][0];
  const id = "Archive#NA1";
  let total = 245,
    pages = [];
  await p.addInitScript(
    ({ game, id }) => {
      if (!localStorage.rosterVersion) {
        localStorage.rosterVersion = "1";
        localStorage.ledger = JSON.stringify([
          { id, region: "americas", games: [{ ...game, mid: "NA1_0" }] },
        ]);
      }
    },
    { game, id },
  );
  await p.route("**/api/sync?*", async (route) => {
    const page = Number(
      new URL(route.request().url()).searchParams.get("page") || 1,
    );
    pages.push(page);
    const last = total - 20 * (page - 1);
    const games = Array.from({ length: Math.min(last, 20) }, (_, i) => ({
      ...game,
      mid: "NA1_" + (last - i),
      time: game.time + (last - i) * 1000,
      placement: ((last - i) % 8) + 1,
    }));
    await route.fulfill({
      json: { source: "test", games, archive: { total, size: 20 } },
    });
  });
  await p.route("https://ddragon.leagueoflegends.com/**", (r) => r.abort());
  await p.goto(local);
  await ready();
  assert.equal(pages.length, 13);
  const size = async (n) => {
    await p.selectOption("#count", String(n));
    return p.locator(".player sub").innerText();
  };
  for (const n of [20, 50, 100, 200, 0]) {
    const label = await size(n);
    console.log(label);
    assert(label.includes((n || 246) + " games"));
  }
  pages = [];
  total = 271;
  await p.reload();
  await ready();
  assert.deepEqual(pages, [1, 2]);
  assert((await size(0)).includes("272 games"));
  pages = [];
  const previousPanel = await p.locator(".podiums").elementHandle();
  await click(".refresh");
  await ready();
  assert(
    await previousPanel.evaluate((el) => el.isConnected),
    "An unchanged refresh replaced the podiums",
  );
  assert.deepEqual(pages, [1]);
  assert((await size(0)).includes("272 games"));
  assert.deepEqual(errors, []);
  console.log(
    "Legacy roster migrated, all pages cached, refresh gap filled, reload deduplicated",
  );
  assert.equal(await p.locator(".podium").count(), 3);
  assert.equal(await p.locator(".podium2 h3").innerText(), "Most Flexible");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await click(".lineup-launch button");
  const control = p.locator("dialog .play-control");
  assert.equal(await control.getAttribute("aria-pressed"), "false");
  assert.equal(await p.locator("dialog .character").count(), 1);
  // The SVG fallback can mask a broken URL or transparent sprite in the atlas.
  await p.waitForSelector("dialog canvas.character");
  const painted = await p.evaluate(async () => {
    const { buildSheet } = await import("/residents.js");
    const { pose } = await import("/motion.js");
    const draw = await buildSheet();
    const frame = document.createElement("canvas");
    frame.width = 168;
    frame.height = 232;
    const ctx = frame.getContext("2d", { willReadFrequently: true });
    return [0, 1, 2, 3].map((index) => {
      draw(ctx, index, pose(0, index, true));
      // Sample the head, shirt and both boots, above the shadow.
      return [
        [84, 72],
        [84, 150],
        [59, 214],
        [109, 214],
      ].every(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3] > 240);
    });
  });
  assert.deepEqual(painted, [true, true, true, true]);
  await control.click();
  assert.equal(await control.getAttribute("aria-pressed"), "true");
  await control.click();
  assert.equal(await control.getAttribute("aria-pressed"), "false");
  await click(".lineup .member");
  assert.equal(await p.locator("dialog h2").innerText(), id);
  assert.equal(
    await p.locator(".resident").getAttribute("aria-pressed"),
    "false",
  );
  await click(".resident");
  assert.equal(
    await p.locator(".resident").getAttribute("aria-pressed"),
    "true",
  );
  await click(".lamp");
  assert.equal(await p.locator(".lamp").getAttribute("aria-pressed"), "false");
  await click(".collection summary");
  await click(".closet button:nth-child(2)");
  await p.waitForSelector(".resident canvas[data-look=away]");
  assert.equal(await p.locator(".lamp").getAttribute("aria-pressed"), "false");
  await click(".room-medal");
  assert.equal(await p.locator(".earned:visible").count(), 6);
  await click(".title-archive summary");
  assert((await p.locator(".earned:visible").count()) > 6);
  const title = await p.locator(".earned small").last().innerText();
  await p.locator(".earned").last().click();
  await click(".profile-tabs button");
  assert.equal(await p.locator(".room-medal span").innerText(), title);
  const close = () => p.getByLabel("Close", { exact: true }).click();
  await close();
  await click(".pod-history");
  await click(".history-nav button:nth-child(2)");
  assert.ok(await p.locator(".history-three").count());
  await close();
  await click("nav button:nth-child(4)");
  await p.selectOption(".feed select", "Results");
  await click(".activity-row");
  await p.waitForSelector("dialog .game[open]");
  const download = p.waitForEvent("download");
  await click("dialog .dark");
  assert.match((await download).suggestedFilename(), /\.png$/);
  await close();
  await click("nav button:nth-child(3)");
  await p.fill("#awardQuery", "Alt + F8");
  assert.equal(await p.locator(".titleCard:visible").count(), 1);
  await click(".race-open:visible");
  assert.match(await p.locator(".race-history").innerText(), /34 games/);
  await click(".race-history");
  const places = await p.locator("dialog .game .place").allInnerTexts();
  assert.equal(places.length, 12);
  assert(places.every((s) => s === "8"));
  await close();
  await p.fill("#awardQuery", "");
  await click(".segmented button:nth-child(3)");
  assert.equal(await p.locator(".records>.card").count(), 9);
  assert.deepEqual(errors, []);
  console.log(
    "Wardrobe, podium history, activity, recap download and records passed",
  );
  const q = await b.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 390, height: 844 },
  });
  q.on("pageerror", (error) => errors.push(error.message));
  let unitRequests = 0;
  const guide = JSON.parse(gunzipSync(readFileSync("guide-seed.json.gz")));
  await q.route("**/api/guide?unit=*", (route) => {
    const unit = new URL(route.request().url()).searchParams.get("unit");
    if (++unitRequests === 1) return route.fulfill({ status: 503 });
    return route.fulfill({ json: guide[unit] });
  });
  await q.route("https://**", (route) => route.abort());
  await q.route("**/api/sync?*", (route) => {
    const riotID = new URL(route.request().url()).searchParams.get("id");
    return route.fulfill({
      json: { games: snap.players[riotID], source: "fixture" },
    });
  });
  const open = async (url) => {
    await q.goto(url);
    await q.waitForSelector("#syncBar .refresh:enabled");
  };
  await open(local);
  const initialPodium = await q.locator(".podiums").elementHandle();
  const initialChart = await q.locator(".trends").elementHandle();
  const oldFilter = await q.locator("#count").elementHandle();
  await q.selectOption("#count", "50");
  await q.selectOption("#queue", "1100");
  assert(await initialPodium.evaluate((n) => n.isConnected));
  assert(await initialChart.evaluate((n) => n.isConnected));
  assert(await oldFilter.evaluate((n) => n.isConnected));
  const savedHistory = await q
    .locator("#receipts .receipt-list")
    .elementHandle();
  await q.locator("#receipts .game summary").first().click();
  const sortControl = q.locator('[data-order="avg"]');
  await sortControl.click();
  assert.match(await sortControl.getAttribute("aria-label"), /descending/);
  const avgs = await q.locator('[data-stat="Avg. place"]').allTextContents();
  assert.deepEqual(
    avgs,
    [...avgs].sort((a, b) => Number(b) - Number(a)),
  );
  assert(await savedHistory.evaluate((n) => n.isConnected));
  assert.equal(await q.locator("#receipts .game[open]").count(), 1);
  await sortControl.press("Enter");
  assert.match(await sortControl.getAttribute("aria-label"), /ascending/);
  await q.selectOption("#count", "20");
  await q.selectOption("#queue", "0");
  const glyphs = await q
    .locator('use[href^="#tl-icon-"]')
    .evaluateAll((nodes) => ({
      count: nodes.length,
      missing: nodes.filter(
        (n) => !document.getElementById(n.getAttribute("href").slice(1)),
      ).length,
    }));
  assert(glyphs.count > 30);
  assert.equal(glyphs.missing, 0);
  assert.equal(
    await q.evaluate(
      () =>
        performance
          .getEntriesByType("resource")
          .filter((e) => e.name.endsWith("/snapshot.json")).length,
    ),
    1,
  );
  console.log(
    "Range and sorting preserved podiums, controls, chart and expanded history",
  );
  await q.selectOption(".trends select", "0");
  const plot = q.locator(".chart [role=slider]");
  await plot.press("Home");
  assert.equal(await plot.getAttribute("aria-valuenow"), "1");
  await plot.press("ArrowRight");
  assert.equal(await plot.getAttribute("aria-valuenow"), "2");
  await plot.press("End");
  const last = await plot.getAttribute("aria-valuemax");
  assert.equal(await plot.getAttribute("aria-valuenow"), last);
  await plot.click({ position: { x: 58, y: 65 } });
  assert.notEqual(await plot.getAttribute("aria-valuenow"), last);
  await q.locator(".lp-jumps button").first().click();
  const chartMatch = await q.locator(".lp-game").getAttribute("data-mid");
  await q.locator(".lp-game").click();
  assert.equal(
    await q.locator("dialog .bookmark").getAttribute("data-mid"),
    chartMatch,
  );
  await q.keyboard.press("Escape");
  for (const button of await q.locator(".legend button").all())
    await button.click();
  assert(await q.locator(".chart p").isVisible());
  await q.locator(".legend button").first().click();
  assert(await plot.isVisible());
  assert.equal(
    await q.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  console.log(
    "LP history keyboard, pointer, rank peak, match recap and series controls passed",
  );
  await q.locator(".row .places button").first().click();
  await q.waitForSelector("dialog .game[open]");
  const savedId = await q.locator("dialog .bookmark").getAttribute("data-mid");
  await q.locator("dialog .bookmark").click();
  await q.keyboard.press("Escape");
  await open(local);
  await q.locator(".jump-history").click();
  await q.locator("#receipts .saved-only").click();
  assert.equal(await q.locator(".slip .bookmark").count(), 1);
  assert.equal(
    await q.locator(".slip .bookmark").getAttribute("data-mid"),
    savedId,
  );
  const search = q.locator("#receipts input");
  await search.fill("nonsense");
  assert.equal(await q.locator(".slip").count(), 0);
  assert(await search.evaluate((el) => el === document.activeElement));
  await q.locator(".reset-history").click();
  await search.fill("jinx guinsoos");
  assert(await q.locator(".slip").count());
  await q.selectOption("#historyFilter", "Thorns#ESP");
  assert((await q.locator(".slip").first().innerText()).includes("Thorns"));
  await q.locator(".row.player .who").first().click();
  await q.locator(".profile-tabs button:last-child").click();
  assert.equal(await q.locator("dialog .game").count(), 12);
  await q.locator("dialog [data-shift='1']").click();
  assert.equal(await q.locator("dialog .game").count(), 8);
  await q.getByRole("button", { name: "Boards", exact: true }).click();
  const firstRow = q.locator(".board-games").first();
  const n = parseInt(await firstRow.innerText());
  await firstRow.click();
  assert.equal(await q.locator("dialog .game").count(), Math.min(12, n));
  await q.locator(".history-focus").click();
  assert.equal(await q.locator("dialog .game").count(), 12);
  assert(
    await q
      .locator("dialog")
      .evaluate((el) => el.scrollWidth === el.clientWidth),
  );
  await q.keyboard.press("Escape");
  console.log(
    "Saved match persistence, recent results, search, paging and profile board links passed",
  );
  await q.locator(".player [data-stat]").first().click();
  const targetName = await q.locator("dialog h2").innerText();
  await q.locator(".profile-share").click();
  const statsLink = await q.evaluate(() => navigator.clipboard.readText());
  assert.match(statsLink, /player=\w+&tab=stats/);
  await open(statsLink);
  await q.waitForSelector("dialog .place-chart");
  assert.equal(await q.locator("dialog h2").innerText(), targetName);
  const bar = q.locator(".place-chart button:enabled").first();
  const place = (await bar.locator("b").innerText()).slice(1);
  const times = Number(await bar.locator("span").innerText());
  await bar.click();
  assert.equal(await q.locator("dialog .game").count(), Math.min(times, 12));
  assert(
    (await q.locator("dialog .game summary .place").allInnerTexts()).every(
      (p) => p === place,
    ),
  );
  await q.keyboard.press("Escape");
  await q.locator("nav button").nth(1).click();
  await q.locator(".pair-list button[aria-pressed=false]").first().click();
  const duel = q.locator(".duel h2 span");
  const lead = await duel.allInnerTexts();
  assert.equal(lead.length, 2);
  await q.locator(".switch").click();
  assert.deepEqual(await duel.allInnerTexts(), lead.reverse());
  for (const [index, key] of ["both", "split", "neither"].entries()) {
    const button = q.locator(".together-meter button").nth(index);
    const count = Number(await button.locator("strong").innerText());
    if (!count) continue;
    await button.click();
    assert.equal(await q.locator("#receipts .result-filter").inputValue(), key);
    assert(
      (await q.locator("#receipts .pager").innerText()).endsWith("of " + count),
    );
    const places = (
      await q.locator(".slip").first().locator(".place").allInnerTexts()
    ).map(Number);
    assert.equal(places.filter((n) => n <= 4).length, 2 - index);
  }
  assert.equal(
    await q.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  const pairUrl = q.url();
  await q.locator("nav button").nth(2).click();
  await q.locator(".segmented button").nth(2).click();
  await q.goBack();
  await q.waitForSelector(".duel");
  assert.equal(q.url(), pairUrl);
  await q.goForward();
  await q.waitForSelector(".records");
  await q.locator("nav button").first().click();
  console.log(
    "Placement distribution, pair selection, swapping and shared outcomes passed",
  );
  await q.locator(".comp-teaser").click();
  assert.match(q.url(), /list=builds/);
  await q.selectOption("#count", "0");
  await q.selectOption("#compScope", "shared");
  await q.selectOption("#compSort", "top");
  await q.fill("#find", "yuumi jinx");
  assert((await q.locator(".comp-person:visible").count()) >= 2);
  const selectedComp = await q
    .locator(".comp-summary[aria-expanded=true] b")
    .innerText();
  const compCount = Number(
    await q.locator(".comp-person strong").first().innerText(),
  );
  assert.equal(
    await q.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  const png = q.waitForEvent("download");
  await q.locator(".comp-export:visible").click();
  assert.match((await png).suggestedFilename(), /comp-.*\.png$/);
  await q.locator(".copy-build:visible").click();
  const publicComp = await q.evaluate(() => navigator.clipboard.readText());
  assert.match(publicComp, /list=builds&build=/);
  assert.ok(!publicComp.includes("yuumi+jinx"));
  await q.locator(".comp-player:visible").first().click();
  assert(
    (await q.locator("dialog .pager").innerText()).endsWith("of " + compCount),
  );
  assert(
    (await q.locator(".history-focus").innerText()).includes(selectedComp),
  );
  await q.keyboard.press("Escape");
  await q.fill("#find", "nonsense");
  await q.locator(".comp-clear").click();
  await q.selectOption("#compScope", "guides");
  await q.locator(".comp-summary[aria-expanded=false]").first().click();
  assert.equal(await q.locator(".comp-detail:visible").count(), 1);
  await q.getByRole("button", { name: "Item stats", exact: true }).click();
  assert.match(q.url(), /list=items/);
  await q.locator(".kit-more").click();
  assert.equal(await q.locator(".comp-entry").count(), 40);
  await q.fill("#find", "jinx guinsoo");
  const fieldY = (await q.locator("#find").boundingBox()).y;
  assert(fieldY >= 0, "Focusing a scrolled-out item search clipped the field");
  await q.locator('[data-kit="three"]').click();
  assert.equal((await q.locator("#find").boundingBox()).y, fieldY);
  const count = await q.locator(".comp-person strong").first().innerText();
  const keys = await q
    .locator(".comp-summary .gear")
    .first()
    .locator("img")
    .evaluateAll((ns) => ns.map((n) => n.alt).sort());
  assert.equal(keys.length, 3);
  assert.equal(unitRequests, 0);
  const reference = q.locator(".compare-unit").first();
  await reference.click();
  await q.waitForSelector(".item-reference[data-retry]");
  assert.equal(await reference.innerText(), "Retry MetaTFT");
  await reference.click();
  await q.waitForSelector(".reference-result");
  const refKey = await q
    .locator(".comp-entry")
    .first()
    .getAttribute("data-slug");
  const [holder, ...gear] = refKey.split("|");
  const [, games, sum, top, wins] = guide[holder].trios.find(
    ([k]) => [...k].sort().join("|") === gear.join("|"),
  );
  const labels = await q.locator(".reference-result strong").allTextContents();
  assert.deepEqual(labels, [
    games.toLocaleString("en-US"),
    (sum / games).toFixed(2),
    ((100 * top) / games).toFixed(1) + "%",
    wins?.toLocaleString("en-US") ?? "—",
  ]);
  await reference.click();
  assert.equal(await q.locator(".reference-result").isVisible(), false);
  await reference.click();
  await q.waitForSelector(".reference-result");
  assert.equal(unitRequests, 2);
  await q.locator(".copy-build:visible").click();
  const publicTrio = await q.evaluate(() => navigator.clipboard.readText());
  assert.ok(publicTrio.includes("build=" + refKey.replaceAll("|", ".")));
  assert.match(publicTrio, /compare=1/);
  const trioCard = q.waitForEvent("download");
  await q.locator(".comp-export:visible").click();
  const trioFile = await trioCard;
  assert.match(trioFile.suggestedFilename(), /trio-Jinx-.*\.png$/);
  const bytes = readFileSync(await trioFile.path());
  assert.equal(bytes.readUInt32BE(16), 1200);
  assert.equal(
    bytes.readUInt32BE(20),
    593 + 140 * (await q.locator(".comp-person").count()),
  );
  assert.equal(
    await q.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await q.locator("[data-kit-player]").first().click();
  assert(
    (await q.locator("dialog .pager").innerText()).endsWith("of " + count),
  );
  assert.deepEqual(
    await q
      .locator("dialog .game[open] .found-gear .gear img")
      .evaluateAll((ns) => ns.map((n) => n.alt).sort()),
    keys,
  );
  await q.keyboard.press("Escape");
  await q.fill("#find", "");
  for (const kind of ["artifacts", "radiants"]) {
    await q.selectOption("#itemKind", kind);
    assert(await q.locator(".kit-label").count());
    assert.equal(
      await q.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
  }
  await q.selectOption("#compMin", "10");
  await q.fill("#find", "nonsense");
  await q.locator(".comp-clear").click();
  assert.equal(await q.locator("#itemKind").inputValue(), "");
  assert.equal(await q.locator("#compMin").inputValue(), "1");
  await q.getByRole("button", { name: "Comp stats", exact: true }).click();
  assert.equal(await q.locator("#compScope").inputValue(), "guides");
  console.log(
    "Exact item trio history, player samples, item types, and independent filters passed",
  );
  await q.goBack();
  console.log(
    "Squad comp stats, individual match evidence, filter reset and PNG passed",
  );
  await q.locator(".last-session").click();
  await q.waitForSelector(".session-cast canvas");
  assert.equal(
    await q.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await q.locator(".archive-launch").click();
  const librarySize = await q.locator(".past-games button").count();
  assert(librarySize > 1);
  await q.selectOption(".archive-tools select", "long");
  assert((await q.locator(".past-games button").count()) < librarySize);
  await q.locator(".choose-crew button").first().click();
  assert.equal(
    await q.locator(".choose-crew button[aria-pressed=true]").count(),
    1,
  );
  assert(
    await q
      .locator("dialog")
      .evaluate((el) => el.scrollWidth === el.clientWidth),
  );
  await q.locator(".past-games button").last().click();
  await q.locator(".session-game").first().click();
  await q.keyboard.press("ArrowRight");
  assert((await q.locator(".round-nav").innerText()).includes("Game 2 /"));
  await q.keyboard.press("ArrowLeft");
  assert((await q.locator(".round-nav").innerText()).includes("Game 1 /"));
  await q.keyboard.press("Escape");
  console.log(
    "Session archive filters, opening a past session and keyboard round replay passed",
  );
  const number = await q.locator(".session-game").count();
  assert(number > 0);
  await q.locator(".session-share .session-nav").click();
  const sessionLink = await q.evaluate(() => navigator.clipboard.readText());
  assert.match(sessionLink, /\?session=NA1_\d+$/);
  await open(sessionLink);
  assert.equal(await q.locator(".session-game").count(), number);
  const card = q.waitForEvent("download");
  await q.locator(".session-share .dark").click();
  assert.match((await card).suggestedFilename(), /session-NA1_\d+\.png$/);
  await q.locator(".score-run button").first().click();
  assert((await q.locator("dialog .game[open]").count()) >= 2);
  await q.locator(".recap-actions button:not(.dark,.bookmark)").click();
  const matchLink = await q.evaluate(() => navigator.clipboard.readText());
  assert.match(matchLink, /\?match=NA1_\d+$/);
  await open(matchLink);
  await q.waitForSelector("dialog .game[open]");
  assert.deepEqual(errors, []);
  console.log("Mobile sessions, PNG and both shared links passed");
  await open(publicComp);
  assert.equal(await q.locator(".comp-entry").count(), 1);
  assert.equal(await q.locator(".comp-summary b").innerText(), selectedComp);
  await open(publicTrio);
  await q.waitForSelector(".reference-result");
  assert.equal(
    await q.locator(".comp-entry").getAttribute("data-slug"),
    refKey,
  );
  assert.equal(
    await q.locator('[data-kit="three"]').getAttribute("aria-pressed"),
    "true",
  );
  await q.locator("nav button").first().click();
  await q.goBack();
  await q.waitForSelector(".reference-result");
  assert.equal(q.url(), publicTrio);
  await q.locator(".compare-unit").click();
  assert.ok(!q.url().includes("compare="));
  await q.locator("#buildFocus button").click();
  assert.ok(!q.url().includes("build="));
  await q.locator('[data-kit="one"]').click();
  await q.fill("#find", "jinx guinsoo");
  await q.selectOption("#compScope", "Thorns#ESP");
  await q.locator(".copy-build").first().click();
  const single = await q.evaluate(() => navigator.clipboard.readText());
  assert.ok(single.includes("for=thorns") && !single.includes("ESP"));
  await open(single);
  assert.equal(await q.locator("#compScope").inputValue(), "Thorns#ESP");
  await q.locator(".related-kits").click();
  const filtered = await q
    .locator(".comp-entry")
    .evaluateAll((ns) => ns.map((n) => n.dataset.slug.split("|")));
  assert.ok(filtered.length > 1);
  assert.ok(
    filtered.every(
      ([id, ...keys]) =>
        id === "DA_Jinx19" &&
        keys.length === 3 &&
        keys.includes("DA_GuinsoosRageblade"),
    ),
  );
  assert.equal(
    await q.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await open(publicTrio.replace("DA_Jinx19", "__proto__"));
  assert.equal(await q.locator(".comp-entry").count(), 0);
  assert.match(await q.locator(".history-empty").innerText(), /invalid/);
  await q.locator(".comp-clear").click();
  assert.ok(await q.locator(".comp-entry").count());
  assert.deepEqual(errors, []);
  console.log(
    "Comp and item links, comparison state, exact related trios and item PNG passed",
  );
  const previousLookups = unitRequests;
  await open(local + "?match=NA1_5708316419");
  const review = q.locator('dialog .review-toggle[data-owner="Thorns#ESP"]');
  await review.waitFor();
  assert.equal(unitRequests, previousLookups);
  await q.route(
    "**/api/guide?unit=DA_Jinx19",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await review.click();
  const jinx = q.locator('dialog .review-kit:has-text("Jinx")');
  await jinx.locator(".review-ref button").waitFor();
  await q.waitForSelector("dialog .review-date");
  assert.equal(await q.locator("dialog .review-kit").count(), 2);
  assert.match(await jinx.innerText(), /Squad/);
  await jinx.locator(".review-ref button").click();
  await jinx.locator(".review-date").waitFor();
  const href = await jinx.locator("a.review-title").getAttribute("href");
  const buildKey = new URL(href, local).searchParams
    .get("build")
    .replaceAll(".", "|");
  const [reviewHolder, ...reviewGear] = buildKey.split("|");
  assert.equal(reviewHolder, "DA_Jinx19");
  const trio = guide[reviewHolder].trios.find(
    ([ids]) => [...ids].sort().join("|") === reviewGear.join("|"),
  );
  assert.equal(
    await jinx.locator(".review-ref b").first().innerText(),
    trio[1].toLocaleString("en-US"),
  );
  assert.equal(unitRequests, previousLookups + 2);
  await review.click();
  assert.equal(await q.locator("dialog .review-box").count(), 0);
  await review.click();
  await q.waitForFunction(
    () => document.querySelectorAll("dialog .review-date").length === 2,
  );
  assert.equal(unitRequests, previousLookups + 2);
  assert(
    await q
      .locator("dialog .review-box")
      .evaluate((n) => n.scrollWidth <= n.clientWidth),
  );
  await open(new URL(href, local).href);
  await q.waitForSelector(".reference-result");
  assert.equal(
    await q.locator(".comp-entry").getAttribute("data-slug"),
    buildKey,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Board review, partial failure, retry, cache and exact Item stats link passed",
  );
} finally {
  await b.close();
}
