import test from "node:test";
import assert from "node:assert/strict";
import {
  breakdown,
  holdings,
  inScout,
  scoutRows,
  spotlight,
  scoutFilter,
} from "./scouting.js";
import { filters, matchFilter } from "./history.js";
import { squad } from "./stats.js";
import { dashboardPath, decodeRoute } from "./routes.js";

const jinx = "DA_Jinx19",
  braum = "DA_Braum19",
  gear = "DA_InfinityEdge";
const unit = (id = jinx, items = 2) => ({
  character_id: id,
  items,
  itemNames: [gear, gear].slice(0, items),
});
const game = (mid, placement, contested, units = [unit()]) => ({
  mid,
  time: 1000,
  placement,
  contested,
  units,
});
const a = {
  id: squad[0],
  games: [
    game("one", 8, [jinx], [unit(), unit(), unit(braum, 1)]),
    game("two", 3, []),
    game("three", 1, null),
  ],
};
const b = {
  id: squad[1],
  games: [
    game("one", 4, ["TFT19_Jinx"], [unit("TFT19_Jinx"), unit(braum)]),
    game("four", 2, [braum]),
  ],
};
test("scouting counts each two-item champion once per player, tracks missing reports separately and deduplicates gear", () => {
  const rows = scoutRows([a, b]);
  assert.equal(rows.length, 2);
  assert.equal(spotlight(rows).id, jinx);
  const row = rows[0];
  assert.equal(row.n, 5);
  assert.equal(row.top, 4);
  assert.equal(row.wins, 1);
  assert.equal(row.known, 4);
  assert.equal(row.unknown, 1);
  assert.equal(row.open.avg, 2.5);
  assert.equal(row.contested.avg, 6);
  assert.equal(row.pressure, 0.5);
  assert.equal(row.change, 3.5);
  const { owners, popular, meetings } = breakdown(row);
  assert.equal(owners.length, 2);
  assert.equal(owners[0].n, 3);
  assert.deepEqual(popular, [[gear, 5]]);
  assert.deepEqual(
    meetings.map((m) => m.mid),
    ["one"],
  );
  assert.deepEqual(
    meetings[0].sides.map((e) => e.player.id),
    [b.id, a.id],
  );
  assert.equal(holdings(a.games[0]).get(jinx).units.size, 2);
  assert(!holdings(a.games[0]).has(braum));
});
test("never treat an unknown contest as open or substitute other squad games", () => {
  const only = { ...a, games: a.games.slice(2) };
  const [row] = scoutRows([only]);
  assert.equal(row.pressure, null);
  assert.equal(row.change, null);
  assert.equal(row.open.n, 0);
  assert.equal(row.avg, 1);
  assert(inScout(only.games[0], { id: jinx, status: "unknown" }));
  const scout = { id: jinx, status: "contested" };
  const match = matchFilter({ ...filters(), focus: { scout } }, new Set());
  assert.deepEqual(
    a.games
      .filter((g) => match({ mid: g.mid, entries: [{ player: a, game: g }] }))
      .map((g) => g.mid),
    ["one"],
  );
  assert.equal(scoutFilter([row], { mode: "friends" }).length, 0);
  assert.equal(scoutFilter([row], { mode: "compare" }).length, 0);
});
test("scouting filters use actual samples, player windows and normalized champion names", () => {
  const rows = scoutRows([a, b]);
  for (const filter of [
    { mode: "friends" },
    { mode: "compare" },
    { min: 2 },
    { query: "J'inx" },
  ])
    assert.deepEqual(
      scoutFilter(rows, filter).map((x) => x.id),
      [jinx],
    );
  assert.deepEqual(
    scoutFilter(rows, { query: "braum" }).map((x) => x.id),
    [braum],
  );
  assert.equal(scoutFilter(rows, { min: 6 }).length, 0);
  assert.equal(scoutFilter(scoutRows([a]), { mode: "friends" }).length, 0);
});
test("scouting links use only champion ids and public player aliases", () => {
  const route = { page: 2, titleView: "Scouting", queue: 1100, count: 50 };
  const scout = { id: jinx, scope: squad[0] };
  const path = dashboardPath({ ...route, scout });
  assert.equal(
    path,
    "/?view=awards&list=scout&unit=DA_Jinx19&for=thorns&queue=ranked&games=50",
  );
  assert.deepEqual(decodeRoute(path.slice(1)).scout, scout);
  assert.equal(decodeRoute(path.slice(1) + "&for=extra").scout, null);
  assert.equal(
    decodeRoute("?view=awards&list=scout&unit=constructor").scout,
    null,
  );
  assert(
    !dashboardPath({
      ...route,
      scout: { id: jinx, scope: "Private#1" },
    }).includes("unit="),
  );
  assert.equal(decodeRoute("?daily=today").daily, "today");
  assert.equal(decodeRoute("?daily=2027-01-01&match=NA1_123").daily, null);
});
