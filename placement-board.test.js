import test from "node:test";
import assert from "node:assert/strict";
import { placementBoard, boardPages, newestRow } from "./placement-board.js";
import { stats, demo, standings } from "./stats.js";
import { windowGames, ladder } from "./league.js";
import { dashboardPath, decodeRoute } from "./routes.js";
import snap from "./snapshot.json" with { type: "json" };

test("initial selection uses the newest finish even when a different player leads the board", () => {
  const rows = [
    { slots: [{ time: 15, endedAt: 17 }, null] },
    { slots: [{ time: 12, endedAt: 20 }, { time: 10 }] },
    { slots: [{ time: 18 }, { time: 11 }] },
  ];
  assert.equal(newestRow(rows, 0), 1);
  assert.equal(newestRow(rows, 1), 2);
  assert.equal(newestRow(rows, 2), -1);
});

test("shared columns follow match IDs even across absences, duplicate finishes and different orders", () => {
  const game = (mid, time, placement) => ({ mid, time, placement });
  const a = {
    id: "A",
    games: [game("solo", 4, 1), game("one", 3, 6), game("three", 1, 2)],
  };
  const b = {
    id: "B",
    games: [game("one", 3, 3), game("two", 2, 5), game("three", 1, 2)],
  };
  const c = { id: "C", games: [game("two", 2, 4)] };
  const model = placementBoard([c, a, b], [], 0, 5, true);
  assert.deepEqual([...model.byId.keys()], ["one", "two", "three"]);
  assert.equal(model.total, 3);
  assert.deepEqual(
    model.rows.map((r) => [r.index, r.player.id, r.leads, r.recent.n]),
    [
      [2, "B", 1, 3],
      [0, "C", 1, 1],
      [1, "A", 0, 2],
    ],
  );
  assert.deepEqual(
    model.rows.find((r) => r.player === a).slots.map((g) => g?.placement),
    [6, undefined, 2],
  );
  assert.equal(placementBoard([a], [], 0, 5, true).total, 0);
});

test("form keeps full samples separate, previous period needs all games and LP needs all ranked boundaries", () => {
  const crew = demo();
  const [p] = crew;
  const games = p.games.slice(0, 5);
  const lp = new Map(games.map((g) => [g.mid, 10]));
  const player = { ...p, games, lp, index: 0 };
  const row = () => placementBoard([player], crew, 0, 5, false).rows[0];
  assert.equal(row().previous.n, 5);
  assert.equal(row().lp, 30);
  lp.delete(games[1].mid);
  assert.equal(row().lp, null);
  p.games = p.games.slice(0, 9);
  assert.equal(row().previous, null);
  assert.equal(row().recent.n, 5);
});

test("shared standings never count an absent player or award a second lead", () => {
  const crew = Object.entries(snap.players).map(([id, games], index) => ({
    id,
    games,
    index,
  }));
  for (const queue of [0, 1100, 1090])
    for (const count of [5, 20, 50, 100, 200, 0, "patch"]) {
      const players = crew
        .map((p) =>
          stats({
            ...p,
            games: windowGames(p.games, queue, count),
            lp: new Map(ladder(p).map((r) => [r.game.mid, r.delta])),
          }),
        )
        .filter((p) => p.n);
      const shared = placementBoard(players, crew, queue, count, true);
      const form = placementBoard(players, crew, queue, count, false);
      const check = [...form.byId.values()].filter((m) => m.entries.length > 1);
      assert.equal(shared.total, check.length);
      for (const r of shared.rows) {
        const games = check.flatMap((m) =>
          m.entries.filter((e) => e.player === r.player).map((e) => e.game),
        );
        assert.deepEqual(games, r.slots.filter(Boolean));
        assert.equal(
          r.recent.top,
          games.filter((g) => g.placement <= 4).length,
        );
        assert.equal(r.recent.n, games.length);
        assert.equal(
          r.leads,
          check.filter(
            (m) =>
              m.entries[0].player === r.player &&
              m.entries[0].game.placement < m.entries[1].game.placement,
          ).length,
        );
      }
    }
});

test("placement pages cover the full window once and stay anchored on resize", () => {
  for (const width of [0, 240, 336, 500, 702, 1280])
    for (const n of [1, 5, 20, 58, 100, 200, 250]) {
      let i = 0;
      while (i < n) {
        const page = boardPages(n, width, i);
        assert.equal(page.start, i);
        assert(page.end > i && page.end <= n && page.end - page.start <= 20);
        const resized = boardPages(n, width + 225, page.end - 1);
        assert(resized.start <= page.end - 1 && resized.end >= page.end);
        i = page.end;
      }
      assert.equal(i, n);
    }
});
test("ties on top-four rate display the factor used for ranking", () => {
  const [a, b] = demo();
  for (const g of a.games) g.placement = 2;
  for (const g of b.games) g.placement = 3;
  let podium = standings([a, b])[1];
  assert.deepEqual(
    podium.map((p) => p.tiebreak),
    ["2.00 avg", "3.00 avg"],
  );
  a.games.pop();
  podium = standings([a, b])[1];
  assert.deepEqual(
    podium.map((p) => p.tiebreak),
    ["20 games", "19 games"],
  );
});
test("links restore the leaderboard view and window without affecting other routes", () => {
  for (const standingsView of ["form", "together"]) {
    const route = decodeRoute(
      dashboardPath({ standingsView, count: 50, queue: 1100 }).slice(1),
    );
    assert.equal(route.standingsView, standingsView);
    assert.equal(route.count, 50);
    assert.equal(route.queue, 1100);
    assert.equal(dashboardPath({ page: 3, standingsView }), "/?view=activity");
  }
  assert.equal(decodeRoute("?board=__proto__").standingsView, "overview");
  assert.equal(
    decodeRoute("?board=form&match=NA1_1234").standingsView,
    "overview",
  );
});
