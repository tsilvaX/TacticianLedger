import test from "node:test";
import assert from "node:assert/strict";
import {
  windowGames,
  dailyRun,
  ladder,
  lpHistory,
  lpToday,
  records,
  social,
  chronicle,
  roomProgress,
  rivalry,
} from "./league.js";
import { combine } from "./archive.js";
import { mergeGames } from "./stats.js";
import { chessMatches } from "./public-games.js";
import refresh from "./api/refresh.js";

const now = new Date(2026, 11, 30, 12).getTime();
const rating = (score) => ({ score, label: String(score) });
const run = (id, placements) => ({
  id,
  games: placements.map((placement, i) => ({
    mid: "NA1_" + (placements.length - i),
    time: now - (i + 1) * 1800000,
    endedAt: now - i * 1800000 - 60000,
    queue: 1100,
    set: 19,
    level: 8,
    gold_left: 0,
    placement,
    units: [{ character_id: "DA_Draven19", tier: 2, items: 2 }],
    traits: [],
  })),
});

test("week starts on Monday, patch families include hotfixes and queue runs first", () => {
  const games = run("A", [1, 2, 3, 4]).games;
  games[0].patch = "19.2b";
  games[1].queue = 1090;
  games[1].patch = "19.2";
  games[2].patch = "19.20";
  games[2].endedAt = new Date(2026, 11, 28, 0).getTime();
  games[3].endedAt = games[2].endedAt - 1;
  assert.equal(windowGames(games, 0, "today", now).length, 2);
  assert.equal(windowGames(games, 1100, "week", now).length, 2);
  assert.equal(windowGames(games, 0, "patch", now, "19.2").length, 2);
  assert.equal(windowGames(games, 1100, 2, now)[1].placement, 3);
});

test("ranked boundaries cross divisions, ignore normals and keep LP gaps unknown", () => {
  const p = run("A", [1, 4, 6, 2]);
  p.games[1].queue = 1090;
  p.games[0].before = rating(1990);
  p.games[2].before = rating(2010);
  p.rating = rating(2040);
  p.ratingMid = p.games[0].mid;
  assert.deepEqual(
    ladder(p).map((x) => x.delta),
    [null, -20, 50],
  );
  assert.equal(lpToday(p, now), null);
  p.games[3].before = rating(1970);
  assert.equal(lpToday(p, now), 70);
  p.ratingMid = "unrelated";
  assert.equal(ladder(p).at(-1).delta, null);
});

test("shared archive keeps newer rank, match-bound readings and named items", () => {
  const p = run("A", [1, 7]);
  p.games[0].units[0].itemNames = ["DA_AdaptiveHelm"];
  const saved = combine(
    { games: [] },
    { ...p, rating: rating(2040), ratingMid: p.games[0].mid, archiveTotal: 21 },
  );
  const stale = combine(saved, {
    games: p.games.slice(1),
    rating: rating(1970),
    ratingMid: p.games[1].mid,
    archiveTotal: 20,
  });
  assert.equal(stale.rating.score, 2040);
  assert.equal(stale.after[p.games[0].mid].score, 2040);
  assert.equal(stale.games.length, 2);
  assert.equal(stale.archiveTotal, 21);
  const summary = run("A", [1, 7]);
  assert.deepEqual(
    mergeGames(stale.games, summary.games)[0].units[0].itemNames,
    ["DA_AdaptiveHelm"],
  );
});

test("adjacent starts correct stale public ratings without combining two games or counting a normal", () => {
  const p = run("A", [2, 7, 6, 4, 1]);
  p.games[3].queue = 1090;
  p.games[3].before = rating(40);
  [2116, 2151, 2172, 40, 2121].forEach(
    (s, i) => (p.games[i].before = rating(s)),
  );
  p.rating = rating(2152);
  p.ratingMid = p.games[0].mid;
  p.after = {
    [p.games[4].mid]: rating(2121),
    [p.games[2].mid]: rating(2116),
    [p.games[1].mid]: rating(2116),
  };
  const rows = ladder(p);
  assert.deepEqual(
    rows.map((r) => r.delta),
    [51, -21, -35, 36],
  );
  assert.deepEqual(
    rows.map((r) => r.inferred),
    [true, true, false, false],
  );
  assert.equal(lpToday(p, now), 31);
  assert.equal(lpHistory([p], 0, new Set(), now).gain.delta, 51);
  assert.ok(
    chronicle([p]).events.some((e) => e.text === "won the lobby · +51 LP"),
  );
  assert.equal(p.after[p.games[4].mid].score, 2121);
});

test("contradictory profile results stay unmeasured and division protection can still report zero", () => {
  const p = run("A", [1, 2, 8]);
  p.games[0].before = rating(2100);
  p.games[1].before = rating(2120);
  p.games[2].before = rating(2120);
  p.ratingMid = p.games[0].mid;
  p.rating = rating(2100);
  assert.deepEqual(
    ladder(p).map((r) => r.delta),
    [0, null, null],
  );
  assert.equal(lpToday(p, now), null);
  p.after = { [p.games[1].mid]: rating(2140) };
  assert.equal(ladder(p)[1].delta, 20);
  delete p.games[1].before;
  assert.equal(ladder(p)[0].delta, null);
});

test("rank history keeps gaps, uses actual boundaries, and recomputes peaks for visible players", () => {
  const a = run("A", [3, 8, 1, 7, 4, 2]);
  const b = run("B", [1, 2]);
  a.games[0].before = rating(1980);
  a.games[1].before = rating(2010);
  a.games[1].endedAt = a.games[0].time + 60000;
  a.games[2].before = rating(1990);
  a.games[5].before = rating(1910);
  a.after = { [a.games[0].mid]: rating(1995) };
  b.games[1].queue = 1090;
  b.games[0].before = rating(2100);
  b.rating = rating(2150);
  b.ratingMid = b.games[0].mid;
  const all = lpHistory([a, b], 0, new Set(), now);
  assert.equal(all.visible.length, 6);
  assert.equal(all.peak.point.rating.score, 2150);
  assert.equal(all.gain.delta, 50);
  assert.equal(all.loss.delta, -30);
  assert.equal(all.series[0].change, 85);
  const one = lpHistory([a, b], 1, new Set(["B"]), now);
  assert.equal(one.series.length, 2);
  assert.equal(one.peak.point.rating.score, 2010);
  assert.equal(one.peak.row.game.placement, 1);
  assert.equal(one.gain.delta, 20);
  assert.equal(one.loss.points.at(-1).time, a.games[0].time);
  assert.equal(one.visible[0].delta, null);
  assert.equal(one.visible[1].gap, true);
  assert.equal(one.visible[2].gap, false);
  assert.equal(one.visible[3].gap, false);
  a.after = {};
  const partial = lpHistory([a], 1, new Set(), now).series[0];
  assert.deepEqual(
    [partial.measured, partial.total, partial.change],
    [2, 6, 70],
  );
  b.rating = null;
  assert.equal(lpHistory([b], 1, new Set(), now).series[0].change, null);
  assert.equal(lpHistory([a], 1, new Set(["A"]), now).visible.length, 0);
  assert.equal(lpHistory([b], 1, new Set(), now + 86400000).series.length, 0);
});

test("contest evidence requires 2+ items on both final boards and stores no opposing profile", () => {
  const unit = {
    character_id: "DA_Draven19",
    tier: 2,
    items: ["DA_AdaptiveHelm", "DA_Bloodthirster"],
  };
  const match = {
    season: "set19",
    shard: "na1",
    queueId: 1100,
    matchId: 1,
    gameCreatedAt: now,
    gameLength: 1800,
    participants: [
      { gameName: "A", tagLine: "1", level: 8, placement: 3, units: [unit] },
      { gameName: "Private", tagLine: "2", units: [{ ...unit }] },
    ],
  };
  const read = () => chessMatches({ matches: [match] }, "A#1")[0];
  assert.deepEqual(read().contested, ["DA_Draven19"]);
  assert.equal(JSON.stringify(read()).includes("Private"), false);
  match.participants[1].units[0].items = ["DA_Bloodthirster"];
  assert.deepEqual(read().contested, []);
});

test("LP losses split into sessions and shared records require matching lobbies", () => {
  const x = run("A", [4, 2, 7, 1]),
    y = run("B", [8, 3, 4, 4]);
  x.games[3].mid = "solo";
  y.games[3].time -= 7200000;
  y.games[3].endedAt -= 7200000;
  y.lp = new Map(y.games.map((g, i) => [g.mid, [-60, 12, 10, -15][i]]));
  assert.equal(dailyRun(y).length, 2);
  const d = rivalry(x, y);
  assert.deepEqual([d.n, d.wins, d.losses], [3, 2, 1]);
  assert.deepEqual(d.matches[0].contested, ["DA_Draven19"]);
  const data = social([x, y]);
  assert.equal(data.profiles[0].solo, 1);
  assert.equal(data.profiles[1].donated, 38);
  const award = (name) => records(data).find((t) => t.title === name);
  assert.equal(award("Bailout Merchant").player.id, "B");
  assert.equal(award("Worst duo").other.id, "B");
});

test("one title transfer per shared lobby and no future rank in earlier standings", () => {
  const a = run("A", [8, 2, 1, 4]),
    b = run("B", [1, 3, 7, 2]);
  a.rating = rating(2020);
  a.ratingMid = a.games[0].mid;
  const { events, timeline } = chronicle([a, b]);
  assert.equal(timeline.length, 4);
  assert.equal(timeline[1].podiums[0].length, 0);
  assert.equal(timeline[0].podiums[0][0].id, "A");
  const changes = events.filter(
    (e) => e.kind === "Titles" && e.text.includes("LP Landlord"),
  );
  assert.equal(changes.length, 1);
  assert.equal(changes[0].player.id, "B");
  assert.equal(changes[0].match.entries.length, 2);
});

test("room keeps earned looks after a losing streak and stays empty for a new player", () => {
  const x = run("A", [5, 7, 8, 1, 2, 3, 4]),
    y = run("B", [8, 6, 4, 2, 3, 7, 1]);
  const p = roomProgress(x, [x, y]);
  assert.equal(p.rival.ahead, 4);
  assert.equal(p.best, 4);
  assert.equal(p.messy, true);
  assert.ok(p.looks.every((l) => l.unlocked));
  const empty = roomProgress(run("C", []), [x, y]);
  assert.equal(empty.rival, undefined);
  assert.equal(empty.looks.filter((l) => l.unlocked).length, 1);
});

test("scheduled refresh rejects requests without a valid secret", async () => {
  let status;
  await refresh(
    { method: "GET", headers: {} },
    {
      setHeader() {},
      status(code) {
        status = code;
        return this;
      },
      end() {},
    },
  );
  assert.equal(status, 401);
});
