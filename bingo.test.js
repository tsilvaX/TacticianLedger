import test from "node:test";
import assert from "node:assert/strict";
import snapshot from "./snapshot.json" with { type: "json" };
import {
  sessionCard,
  progress,
  bingoSummary,
  bingoRecords,
  lines,
} from "./bingo.js";
import { sessions, sessionThrough, sessionArchive } from "./sessions.js";
import { dashboardPath, decodeRoute } from "./routes.js";

const groups = sessions(
  Object.entries(snapshot.players).map(([id, games]) => ({ id, games })),
);
const tile = (state, id) => state.tiles.find((t) => t.id === id);
const who = (id, placement, extra = {}) => ({
  player: { id },
  game: { placement, units: [], ...extra },
});
const round = (...entries) => ({ entries });
const card = (...rounds) => sessionCard({ id: "NA1_555", rounds });
test("the original match fixes the layout and rewind reveals only earned evidence", () => {
  const g = groups.find((s) => s.rounds.length > 3);
  const full = sessionCard(g);
  const first = sessionCard(sessionThrough(g, 1));
  assert.deepEqual(progress(full, 1), progress(first));
  assert.equal(new Set(full.tiles.map((t) => t.id)).size, 16);
  assert.equal(progress(full, 0).filled, 0);
  const reverse = {
    ...g,
    rounds: g.rounds.map((r) => ({ ...r, entries: [...r.entries].reverse() })),
  };
  const alt = sessionCard(reverse);
  assert.deepEqual(
    alt.tiles.map((t) => t.id),
    full.tiles.map((t) => t.id),
  );
  assert.equal(progress(alt).filled, progress(full).filled);
  for (let end = 1; end <= g.rounds.length; end++) {
    const state = progress(full, end);
    assert(state.tiles.every((t) => t.hits.every((h) => h.index < end)));
    assert.equal(
      state.added.length,
      state.filled - progress(full, end - 1).filled,
    );
    assert(state.completed.every((l) => l.game <= end));
    const cut = sessionThrough(g, end);
    assert(cut.scores.every((p) => p.places.length === end && p.games <= end));
  }
});

test("null gold, stars, contest details and absence never count as reported evidence", () => {
  const a = who("a", 4, { gold_left: null, contested: ["DA_Jinx19"] });
  const b = who("b", 7, { gold_left: undefined });
  const state = progress(card(round(a, b)));
  assert.deepEqual(
    state.tiles.filter((t) => t.people.length).map((t) => t.id),
    ["fourth"],
  );
  const unit = { character_id: "TFT19_Jinx", items: 3, tier: 3 };
  const game = who("a", 2, {
    units: [unit, { ...unit, tier: 3 }],
    contested: ["DA_Jinx19"],
    gold_left: 0,
  });
  const scored = progress(card(round(game, who("b", 5, { gold_left: 20 }))));
  assert.equal(tile(scored, "gold").people[0].id, "b");
  assert.equal(tile(scored, "broke").people[0].id, "a");
  assert.equal(tile(scored, "stars").hits.length, 1);
  assert.equal(tile(scored, "crowded").hits[0].detail, "Jinx · #2");
});
test("a three-way finish awards shared tiles once per first contributor and checks the player's own previous game", () => {
  const model = card(
    round(who("a", 8), who("b", 7), who("c", 6)),
    round(who("d", 2), who("b", 3)),
    round(who("c", 6), who("a", 1), who("b", 2)),
  );
  const end = progress(model);
  assert.equal(tile(end, "close").hits.length, 4);
  assert.deepEqual(
    tile(end, "close").people.map((p) => p.id),
    ["a", "b", "c"],
  );
  assert.deepEqual(
    tile(end, "top").people.map((p) => p.id),
    ["d", "b"],
  );
  assert.equal(tile(end, "repeat").hits[0].people[0].player.id, "c");
  assert.equal(tile(end, "run").hits[0].people[0].player.id, "b");
  assert.equal(tile(end, "recover").hits[1].detail, "G1 #8 → G3 #1");
  assert.equal(end.credits.get("a"), 5);
});
test("ten lines, near misses and first-bingo round are scored without double counting intersections", () => {
  const state = {
    total: 2,
    tiles: Array.from({ length: 16 }, (_, i) => ({
      hits: [{ index: i === 0 ? 1 : 0, people: [] }],
    })),
  };
  const partial = progress(state, 1);
  assert.equal(lines.length, 10);
  assert.equal(partial.completed.length, 7);
  assert.equal(partial.near.length, 1);
  assert.equal(partial.near[0].away, 3);
  assert.equal(progress(state).completed.length, 10);
  assert.equal(progress(state).completed.filter((l) => l.game === 2).length, 3);
});
test("record leaders, player credits and archive filters reconcile to recorded sessions", () => {
  const report = bingoRecords(groups);
  const wins = sessionArchive(groups, [], "bingo").sessions;
  assert.equal(wins.length, report.wins);
  assert(wins.every(({ group }) => bingoSummary(group).lines));
  const near = sessionArchive(groups, [], "near").sessions;
  assert(
    near.every(
      ({ group }) => bingoSummary(group).near && !bingoSummary(group).lines,
    ),
  );
  assert.equal(
    report.fastest.first,
    Math.min(...wins.map(({ group }) => bingoSummary(group).first)),
  );
  assert.equal(
    report.fullest.filled,
    Math.max(...groups.map((g) => bingoSummary(g).filled)),
  );
  for (const row of report.standings) {
    const points = groups.map(
      (g) => progress(sessionCard(g)).credits.get(row.player.id) ?? 0,
    );
    assert.equal(
      row.total,
      points.reduce((sum, n) => sum + n, 0),
    );
    assert.equal(row.best.tiles, Math.max(...points));
    assert.equal(row.best.tiles, points[row.best.index]);
  }
});
test("rewind links can only reference public match ids inside bingo mode", () => {
  const route = {
    page: 4,
    sessionId: "NA1_124",
    bingo: true,
    through: "NA1_456",
  };
  const path = dashboardPath(route);
  assert.equal(path, "/?session=NA1_124&bingo=1&through=NA1_456");
  const restored = decodeRoute(path.slice(1));
  assert.equal(restored.through, route.through);
  assert.equal(restored.bingo, true);
  assert.equal(decodeRoute("?through=NA1_123&session=latest").through, null);
  assert.equal(
    decodeRoute("?session=latest&bingo=1&through=import").through,
    null,
  );
  assert.equal(
    dashboardPath({ ...route, sessionId: "private", through: "secret" }),
    "/?session=latest&bingo=1",
  );
  assert.equal(dashboardPath({ ...route, page: 0 }), "/");
});
