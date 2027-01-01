import { pose } from "./motion.js";
import { resident } from "./residents.js";
import { assignTitles, board, titleRace } from "./titles.js";
import {
  publicMatches,
  rankedRating,
  metaMatches,
  publicHistory,
  chessMatches,
} from "./public-games.js";
import snapshot from "./snapshot.json" with { type: "json" };
import { catalog } from "./catalog.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  stats,
  awards,
  versus,
  demo,
  squad,
  seedRoster,
  samePlayerUpdate,
  migratePins,
  matchHistory,
  mergeGames,
  restoreGear,
  archivePages,
  sampleGames,
  standings,
  receipt,
} from "./stats.js";
const player = (places) =>
  stats({
    games: places.map((placement, mid) => ({
      placement,
      mid,
      units: [],
      gold_left: 0,
      players_eliminated: 0,
      level: 8,
      total_damage_to_players: 0,
    })),
  });
test("streak, average, top four and eighths", () => {
  const p = player([1, 4, 5, 8]);
  assert.deepEqual(
    [p.avg, p.best, p.values[9], p.values[3]],
    [4.5, 2, 0.5, 0.25],
  );
});
test("shared matches only", () =>
  assert.deepEqual(versus(player([1, 2, 3]), player([4, 1])), [1, 1]));
test("multiple shared titles, one holder per exclusive, no awards for empty categories", () => {
  const players = ["B", "A"].map((id) => ({ ...player([1, 1, 4]), id }));
  const groups = assignTitles(players, awards);
  assert.equal(
    groups.shared.find((t) => t.name === "Main Character").holders.length,
    2,
  );
  assert.ok(players.every((p) => p.titles.length >= 2));
  assert.equal(
    groups.exclusive.find((t) => t.name === "LP Landlord").holders[0].id,
    "A",
  );
  assert.equal(
    groups.exclusive.find((t) => t.name === "Alt + F8").holders.length,
    0,
  );
  players[0].games[0].time = 500;
  assert.equal(
    assignTitles(players, awards).exclusive.find(
      (t) => t.name === "LP Landlord",
    ).holders[0].id,
    "B",
  );
  assert.equal(
    players[1].titles.filter((t) => t.name === "LP Landlord").length,
    0,
  );
});
test("sample lobbies have unique placements", () =>
  demo()[0].games.forEach((_, i) =>
    assert.equal(
      new Set(demo().map((p) => p.games[i].placement)).size,
      squad.length,
    ),
  ));
test("roster migration preserves games and doesn't transfer Mini's games", () => {
  const existing = [
    { id: "Mini Wo0t#ESP1", games: [1] },
    { id: "thorns#esp", games: [2] },
    { id: "Other#NA1", games: [] },
  ];
  const roster = seedRoster(existing, false);
  assert.deepEqual(
    roster.map((p) => p.id),
    [...squad, "Other#NA1"],
  );
  assert.deepEqual(roster[0].games, [2]);
  assert.deepEqual(seedRoster(roster.slice(1), true), roster.slice(1));
  assert.deepEqual(
    demo().map((p) => p.id),
    squad,
  );
});
test("match receipts filter solo games and sort players by placement", () => {
  const players = [
    {
      id: "A#TAG",
      games: [
        { mid: 1, time: 10, placement: 7, gold_left: 35 },
        { mid: 2, time: 15, placement: 1 },
        { mid: 3, time: 20, placement: 5 },
      ],
    },
    {
      id: "B#TAG",
      games: [
        { mid: 1, time: 10, placement: 2 },
        { mid: 3, time: 20, placement: 4, players_eliminated: 1 },
      ],
    },
  ];
  assert.deepEqual(
    matchHistory(players).map((g) => g.mid),
    [3, 2, 1],
  );
  const games = matchHistory(players, true);
  assert.deepEqual(
    games.map((g) => g.mid),
    [3, 1],
  );
  assert.equal(receipt(games[0]), "B took A’s top 4.");
  assert.equal(receipt(games[1]), "A saved 35g for next game.");
});
test("conditional titles use all selected games as the denominator", () => {
  const p = player([1, 4, 5, 7]);
  Object.assign(p.games[2], {
    gold_left: 30,
    total_damage_to_players: 60,
    units: [{ tier: 3 }],
  });
  assert.deepEqual(stats(p).values.slice(10), [0.25, 0.5, 0.25, 0.25, 0.25]);
});
test("three players can share a reroll unit and Draven build", () => {
  const guide = catalog.comps.find((c) => c.slug === "set-19-draven-kaisa");
  const units = guide.units.map((character_id) => ({
    character_id,
    tier: guide.core.includes(character_id) ? 3 : 2,
    items: guide.core.includes(character_id) ? 3 : 0,
  }));
  const list = squad.map((id, i) =>
    stats({
      id,
      games: [1, 2, 3, 4, 5].map((placement, j) => ({
        placement,
        units: i === 3 || j > 2 ? [] : units,
        traits: [],
        gold_left: 0,
        level: 8,
      })),
    }),
  );
  const groups = assignTitles(list, awards);
  for (const name of [
    "Draven Reroll",
    "Draven Kai'Sa OTP",
    "Reroll Addict",
    "Draven Merchant",
  ])
    assert.equal(groups.shared.find((t) => t.name === name).holders.length, 3);
  assert.ok(groups.exclusive.every((t) => t.holders.length <= 1));
  assert.equal(board({ units: units.slice(0, 2) }).comp, null);
});
test("no participation titles for unplayed accounts or one-game samples", () => {
  const list = [
    { ...player([]), id: "empty" },
    { ...player([1]), id: "first" },
  ];
  assignTitles(list, awards);
  assert.ok(list.every((p) => p.titles.length === 0));
});
test("public provider filters sets, strips identifiers and ignores placeholder KOs", () => {
  const sample = {
    id: "NA1_111",
    queueId: 1100,
    set: 19,
    startedAt: 1,
    placement: 4,
    level: 8,
    goldLeft: 0,
    puuid: "hidden",
    damage: 0,
    playersEliminated: 0,
    units: [{ key: "DA_Draven19", star: 3, items: [] }],
    traits: [],
  };
  const data = JSON.stringify({
    matches: [sample, { ...sample, set: 18 }, { ...sample, queueId: 1230 }],
  });
  const html =
    "<script>self.__next_f.push(" + JSON.stringify([1, data]) + ")</script>";
  const games = publicMatches(html);
  assert.equal(games.length, 1);
  assert.ok(!JSON.stringify(games).includes("hidden"));
  assert.equal(stats({ games }).values[11], null);
});
test("OP.GG references resolve only direct item slots in the unfiltered match list", () => {
  const ref = "$5d:1:props:data:matches:matches:0:units:0:items:0";
  const first = {
    id: "NA1_3",
    set: 19,
    queueId: 1230,
    units: [{ items: [{ key: "DA_Armor", owner: "hidden" }] }],
  };
  const match = {
    id: "NA1_4",
    placement: 3,
    set: 19,
    queueId: 1100,
    startedAt: 1,
    traits: [],
    units: [
      { key: "DA_Ekko19", star: 2, items: [ref, ref, { key: "DA_Helm" }] },
      {
        key: "DA_Yuumi19",
        star: 1,
        items: [ref.replace("items", "private"), ref + "9", "$unknown"],
      },
    ],
  };
  const html =
    "<script>self.__next_f.push(" +
    JSON.stringify([1, JSON.stringify({ matches: [first, match] })]) +
    ")</script>";
  const [result] = publicMatches(html);
  assert.deepEqual(result.units[0].itemNames, [
    "DA_Armor",
    "DA_Armor",
    "DA_Helm",
  ]);
  assert.equal(result.units[1].items, 3);
  assert.equal(result.units[1].itemNames, undefined);
  assert.ok(!JSON.stringify(result).includes("hidden"));
});
test("partial updates retain known trios without inventing gear on a second copy", () => {
  const unit = {
    character_id: "DA_Jinx19",
    tier: 2,
    items: 3,
    itemNames: ["A", "B", "B"],
  };
  const partial = { ...unit, itemNames: ["B", "B"] };
  const merge = (a, b) =>
    mergeGames([{ mid: "1", units: a }], [{ mid: "1", units: b }])[0].units;
  assert.deepEqual(merge([unit], [partial]), [unit]);
  for (const other of [
    { ...unit, itemNames: ["A", "A"] },
    { ...unit, items: 0, itemNames: [] },
    { ...unit, itemNames: ["C", "A", "B"] },
  ])
    assert.deepEqual(merge([unit], [other]), [other]);
  const blank = { ...unit, itemNames: undefined };
  assert.deepEqual(merge([unit, blank], [blank]), [blank]);
  assert.deepEqual(merge([unit], [blank, partial]), [blank, partial]);
});
test("a better archived board restores old missing names without replacing newer readings", () => {
  const unit = {
    character_id: "DA_Jinx19",
    tier: 2,
    items: 3,
    itemNames: ["A", "B", "B"],
  };
  const seed = { mid: "1", placement: 4, units: [unit], time: 5 };
  const saved = {
    ...seed,
    time: 6,
    before: { score: 20 },
    units: [{ ...unit, items: 1, itemNames: ["B"] }],
  };
  assert.deepEqual(restoreGear(saved, seed), { ...saved, units: seed.units });
  for (const changed of [
    { mid: "2" },
    { placement: 1 },
    { units: [{ ...unit, tier: 3 }] },
    { units: [{ ...unit, itemNames: ["C", "A", "A"] }] },
  ])
    assert.equal(restoreGear(saved, { ...seed, ...changed }), saved);
  assert.equal(restoreGear(seed, saved), seed);
});
test("verified snapshot contains only Set 19 standard games", () => {
  for (const games of Object.values(snapshot.players)) {
    assert.equal(new Set(games.map((g) => g.mid)).size, games.length);
    for (const game of games) {
      assert.ok([1090, 1100].includes(game.queue) && game.set === 19);
      assert.ok(!("puuid" in game));
    }
  }
});
const sampleMeta = {
  summoner: {
    riot_id: "Player#NA1",
    summoner_region: "na1",
    is_profile_hidden: false,
  },
  matches: [
    {
      riot_match_id: "NA1_22",
      match_timestamp: 2000000,
      game_duration: 1000,
      queue_id: 1100,
      placement: 6,
      tft_set: "TFTSet19",
      summary: {
        level: 7,
        player_ids: ["private"],
        total_damage_to_players: 0,
        units: [
          { character_id: "DA_Draven19", tier: 3, itemNames: ["one", "two"] },
        ],
      },
    },
  ],
};
test("MetaTFT checks identity, privacy, queue, set and normalized game times", () => {
  const id = "Player#NA1",
    m = sampleMeta.matches[0];
  const games = metaMatches(
    {
      ...sampleMeta,
      matches: [m, { ...m, queue_id: 1160 }, { ...m, tft_set: "TFTSet18" }],
    },
    id,
  );
  assert.equal(games.length, 1);
  assert.equal(games[0].time, 1000000);
  assert.equal(games[0].units[0].items, 2);
  assert.ok(!JSON.stringify(games).includes("private"));
  assert.throws(() => metaMatches(sampleMeta, "Someone#Else"));
  assert.throws(() =>
    metaMatches(
      {
        ...sampleMeta,
        summoner: { ...sampleMeta.summoner, is_profile_hidden: true },
      },
      id,
    ),
  );
  assert.deepEqual(metaMatches({ ...sampleMeta, matches: [] }, id), []);
  const p = stats({ games });
  for (const i of [1, 2, 5, 10]) assert.equal(p.values[i], null);
});
test("LoLCHESS adds only the requested participant and fills missing fields for the same game", () => {
  const p = {
    gameName: "Player",
    tagLine: "NA1",
    placement: 6,
    level: 7,
    goldLeft: 12,
    puuid: "private",
    traits: [{ name: "DA_Frontman19", style: 1, num_units: 4 }],
    units: [{ character_id: "DA_Draven19", tier: 3, items: ["one", "two"] }],
  };
  const d = {
    matches: [
      {
        season: "set19",
        shard: "na1",
        queueId: 1100,
        matchId: 22,
        gameCreatedAt: 2000000,
        gameLength: 1000,
        participants: [{ ...p, tagLine: "NA2", placement: 2 }, p],
      },
    ],
  };
  const games = chessMatches(d, "player#na1");
  assert.equal(games[0].placement, 6);
  assert.ok(!JSON.stringify(games).includes("private"));
  assert.throws(() => chessMatches(d, "player#na3"));
  const merged = mergeGames(games, metaMatches(sampleMeta, "Player#NA1"));
  assert.equal(merged.length, 1);
  assert.equal(merged[0].gold_left, 12);
  assert.deepEqual(merged[0].traits, [{ name: "Frontman", count: 4 }]);
});
test("a short or stale history retains all older games without duplicating IDs", () => {
  const saved = Array.from({ length: 20 }, (_, i) => ({
    mid: String(i + 1),
    time: i + 1,
  }));
  const updated = mergeGames(saved, [
    saved[0],
    { mid: "new", time: 30 },
    saved[19],
  ]);
  assert.deepEqual(
    updated.map((g) => g.mid),
    [
      "new",
      ...saved
        .slice()
        .reverse()
        .map((g) => g.mid),
    ],
  );
  assert.deepEqual(mergeGames(updated, saved.slice(0, 2)), updated);
});
test("uncached public reads survive a provider outage and fail visibly if all are down", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.cache, "no-store");
    if (url.includes("metatft")) return Response.json(sampleMeta);
    return new Response(null, { status: 503 });
  });
  const result = await publicHistory("Player#NA1");
  assert.equal(result.games[0].mid, "NA1_22");
  assert.equal(result.partial, true);
  assert.equal(fetch.mock.callCount(), 3);
  fetch.mock.mockImplementation(
    async () => new Response(null, { status: 503 }),
  );
  await assert.rejects(publicHistory("Player#NA1"));
});
test("filter by queue before selecting the latest N or the full archive", () => {
  const games = mergeGames(
    Array.from({ length: 245 }, (_, time) => ({
      mid: "NA1_" + time,
      time,
      queue: time % 2 ? 1090 : 1100,
    })),
  );
  for (const count of [20, 50, 100, 200, 0]) {
    const selected = sampleGames(games, 0, count);
    assert.equal(selected.length, count || 245);
    assert.equal(selected[0].time, 244);
  }
  const ranked = sampleGames(games, 1100, 100);
  assert.equal(ranked.length, 100);
  assert.equal(ranked.at(-1).time, 46);
  assert.equal(sampleGames(games, 1100, 0).length, 123);
});
test("backfill only requests the missing pages, including long absences", () => {
  assert.deepEqual(archivePages({ size: 20, total: 66 }), [2, 3, 4]);
  assert.deepEqual(archivePages({ size: 20, total: 66 }, 46), []);
  assert.deepEqual(archivePages({ size: 20, total: 66 }, 45), [2]);
  assert.deepEqual(
    archivePages({ size: 20, total: 301 }, 70),
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  );
  assert.deepEqual(archivePages(undefined), []);
});
test("ranked tier and LP only come from an actual ladder entry", () => {
  assert.equal(rankedRating(undefined), null);
  assert.equal(
    rankedRating({
      num_games: 0,
      rating_text: "GOLD I 0 LP",
      rating_numeric: 1500,
    }),
    null,
  );
  assert.deepEqual(
    rankedRating({
      num_games: 3,
      rating_text: "EMERALD IV 43 LP",
      rating_numeric: 2043,
    }),
    { label: "Emerald IV · 43 LP", score: 2043 },
  );
  assert.equal(
    rankedRating({
      num_games: 5,
      rating_text: "MASTER 123 LP",
      rating_numeric: 2923,
    }).label,
    "Master · 123 LP",
  );
});
test("podiums use current ladder score and last 20 only, and skip unplayed accounts", () => {
  const roster = demo();
  const [x, y, z] = roster;
  roster[3].games = [];
  delete roster[3].rating;
  for (const [i, p] of roster.slice(0, 3).entries()) {
    for (const g of p.games) g.placement = [6, 3, 7][i];
  }
  const list = standings(roster);
  assert.equal(list[0][0].id, x.id);
  assert.equal(list[1][0].id, y.id);
  assert.equal(list[1][0].label, "20/20 top 4");
  assert.equal(list[2][0].label, stats(x).builds.length + " comps");
  assert.ok(list.every((group) => group.every((p) => p.id !== roster[3].id)));
  z.games.push(...Array(80).fill({ ...z.games[0], placement: 1 }));
  assert.deepEqual(standings(roster), list);
  z.rating.score += 2000;
  assert.equal(standings(roster)[0][0].id, z.id);
});
test("a returning roster migrates the rename and pins without resetting the squad", () => {
  const old = "kotoris kitten#6874",
    id = "oink oink#6874";
  const p = { id: old, games: [{ mid: "A", time: 100 }] };
  assert.equal(seedRoster([p], true)[0].id, id);
  assert.equal(seedRoster([p], false)[2].id, id);
  assert.equal(resident(old).index, resident(id).index);
  assert.deepEqual(migratePins({ [old]: "unit:pin" }), { [id]: "unit:pin" });
  const combined = seedRoster(
    [p, { id, games: [{ mid: "B", time: 200 }, ...p.games] }],
    true,
  );
  assert.equal(combined.length, 1);
  assert.deepEqual(
    combined[0].games.map((g) => g.mid),
    ["B", "A"],
  );
  assert.deepEqual(seedRoster([], true), []);
  assert.equal(new Set(squad.map((id) => resident(id).index)).size, 4);
  assert.deepEqual(Object.keys(snapshot.players), squad);
});
test("idle motion keeps each player grounded, with small independent movements", () => {
  const starts = new Set();
  for (const index of [0, 1, 2, 3]) {
    const rest = pose(0, index, true);
    assert.deepEqual(pose(7500, index, true), rest);
    const positions = new Set();
    starts.add(pose(0, index)[2][1]);
    let last = pose(0, index);
    for (let t = 0; t < 15000; t += 50) {
      const frame = pose(t, index);
      assert.deepEqual(frame[0], rest[0]);
      assert.equal(frame.length, 3);
      frame.forEach(([x, y, angle], layer) => {
        const [cx, cy, tilt] = rest[layer];
        assert.ok(Math.hypot(x - cx, y - cy) < 2.2);
        assert.ok(Math.abs(angle - tilt) < 2);
        assert.ok(Math.hypot(x - last[layer][0], y - last[layer][1]) < 0.2);
      });
      positions.add(frame[2][1]);
      last = frame;
    }
    assert.ok(positions.size > 50);
  }
  assert.equal(starts.size, 4);
});
test("steady refresh preserves the current model but corrections and LP changes invalidate it", () => {
  const p = {
    id: "Tester#123",
    region: "americas",
    games: [
      { mid: "NA1_98", placement: 2 },
      { mid: "NA1_9", units: [{ tier: 2 }] },
    ],
    after: { NA1_98: { score: 1250 } },
    synced: "yesterday",
    archiveTotal: 2,
  };
  const now = structuredClone(p);
  now.synced = "now";
  assert(samePlayerUpdate(p, now));
  for (const delta of [
    { archiveTotal: 3 },
    { after: { NA1_98: { score: 1251 } } },
    { rating: { score: 1212 } },
    { source: "Import" },
    { region: "asia" },
    { ratingMid: "NA1_24" },
  ])
    assert(!samePlayerUpdate(p, { ...now, ...delta }));
  now.games[1].units[0].tier = 3;
  assert(!samePlayerUpdate(p, now));
  assert(!samePlayerUpdate(undefined, now));
});
test("exclusive standings reconcile qualifying matches, eligibility and tiebreaks", () => {
  const player = (id, places) =>
    stats({
      id,
      games: places.map((placement, i) => ({
        time: 100 - i,
        mid: id + i,
        placement,
        level: 7,
        units: [],
        traits: [],
        gold_left: null,
      })),
    });
  const people = [
    player("B", [1, 8, 7]),
    player("A", [1, 8, 5]),
    player("Z", [8, 5, 5]),
    player("Starter", [8, 8]),
  ];
  const { exclusive } = assignTitles(people, awards);
  const i = exclusive.findIndex((t) => t.name === "Alt + F8");
  const race = titleRace(people, i);
  assert.deepEqual(
    race.map((r) => r.player.id),
    ["Z", "A", "B", "Starter"],
  );
  assert.equal(race.at(-1).eligible, false);
  assert.equal(exclusive[i].holders[0], race[0].player);
  assert.deepEqual(
    race[0].hits.map((g) => g.mid),
    ["Z0"],
  );
  const gold = exclusive.findIndex((t) => t.name === "Generational Wealth");
  assert(!exclusive[gold].holders.length);
  assert(titleRace(people, gold).every((r) => r.value === null && !r.eligible));
});
