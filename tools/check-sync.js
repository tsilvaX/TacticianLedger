// Local browser only. Exercise independent player failures without live API calls.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import snap from "../snapshot.json" with { type: "json" };
const base = "http://127.0.0.1:" + (process.env.PORT || 3000);
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const loc = (s) => p.locator(s).first(),
    click = (s) => loc(s).click();
  await p.route("https://**", (r) => r.abort());
  let release;
  const held = new Promise((r) => (release = r));
  let failed = true;

  await p.route("**/api/sync?*", async (r) => {
    const id = new URL(r.request().url()).searchParams.get("id");
    const games = snap.players[id];
    if (id.startsWith("oink")) await held;
    if (id.startsWith("Thorns"))
      return r.fulfill({
        json: {
          source: "fixture",
          games: [
            {
              ...games[0],
              mid: "NA1_87654321",
              time: games[0].time + 3700000,
              endedAt: games[0].endedAt + 3700000,
              placement: 1,
            },
          ],
        },
      });
    if (id.startsWith("Home") && failed) return r.fulfill({ status: 503 });
    return r.fulfill({ json: { source: "fixture", games } });
  });
  await p.goto(base, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() =>
    document.querySelector("#syncBar")?.textContent.includes("3 of 4"),
  );
  await click("header button.dark");

  assert.match(
    await loc(".sync-player").innerText(),
    new RegExp(snap.players["Thorns#ESP"].length + 1 + " games"),
  );
  await p.fill("form input", "Unsubmitted#NA1");
  release();
  await p.waitForSelector("#syncBar .refresh:enabled");
  assert.match(await loc(".check-issues").innerText(), /1 player/);

  assert(await loc("dialog").evaluate((e) => e.scrollWidth === e.clientWidth));
  failed = false;
  await click("button[aria-label='Retry HomelessSlayer94#142']");
  await p.waitForFunction(
    () =>
      !document.querySelector(".check-note.issue") &&
      !document.querySelector(".check-note.pending"),
  );
  assert.equal(await loc("form input").inputValue(), "Unsubmitted#NA1");
  assert.equal(await p.locator(".check-issues").count(), 0);
  console.log("Partial refresh, individual retry and in-progress input passed");
  let unlock;
  const waiting = new Promise((resolve) => (unlock = resolve));
  await p.route("**/snapshot.json", async (r) => {
    await waiting;
    return r.fulfill({ json: snap });
  });
  await p.route("**/api/sync?*", (r) => r.fulfill({ status: 503 }));
  await p.reload({ waitUntil: "commit" });
  await p.waitForSelector("#syncBar .refresh:enabled");
  assert(await loc(".player").isVisible());
  await click(".check-issues");
  assert.match(
    await loc(".sync-player").innerText(),
    new RegExp(snap.players["Thorns#ESP"].length + 1 + " games"),
  );
  unlock();
  await p.waitForLoadState("load");
  assert.equal(await p.locator(".check-note.issue").count(), 4);
  await p.keyboard.press("Escape");
  assert.deepEqual(errors, []);
  console.log(
    "Saved history usable while snapshot stalls and all live requests fail",
  );
} finally {
  await b.close();
}
