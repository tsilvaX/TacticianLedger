import test from "node:test";
import assert from "node:assert/strict";
import { squad } from "./stats.js";
import { dashboardPath, decodeRoute, publicHandle } from "./routes.js";

const crew = squad.map((id) => ({ id, region: "americas" }));
const roundTrip = (route) => decodeRoute(dashboardPath(route).slice(1));

test("queue and sample filters survive tab navigation including all games", () => {
  for (const count of [0, 5, 20, 50, 100, 200, "week", "today", "patch"]) {
    const r = roundTrip({ page: 2, count, titleView: "Records", queue: 1100 });
    assert.equal(r.page, 2);
    assert.equal(r.count, count);
    assert.equal(r.queue, 1100);
    assert.equal(r.titleView, "Records");
  }
  assert.equal(dashboardPath({}), "/");
  assert.equal(
    dashboardPath({ page: 4, sessionId: "NA1_123" }),
    "/?session=NA1_123",
  );
  assert.equal(decodeRoute("?match=NA1_456").match, "NA1_456");
});
test("profile and pair paths encode public aliases without names, tags or imports", () => {
  const r = roundTrip({ page: 1, duel: [crew[3], crew[0]], queue: 1090 });
  assert.deepEqual(r.duel, [squad[3], squad[0]]);
  const p = roundTrip({ player: crew[0], tab: 2, count: 10 });
  assert.equal(p.profile, squad[0]);
  assert.equal(p.tab, 2);
  const hidden = [
    { ...crew[0], source: "Import" },
    { ...crew[0], region: "asia" },
    { id: "Archive#333", region: "americas" },
  ];
  for (const profile of hidden) {
    assert.equal(publicHandle(profile), null);
    assert.equal(dashboardPath({ player: profile }), "/");
    assert.equal(
      dashboardPath({ page: 1, duel: [crew[1], profile] }),
      "/?view=rivals",
    );
  }
});
test("unrecognized routes and unsafe values cannot affect the selected match or filters", () => {
  const r = decodeRoute(
    "?view=anything&games=300000&match=NA1_1x&player=Unknown&session=NA1_4.5&queue=5&tab=bad",
  );
  assert.deepEqual(r, decodeRoute(""));
  assert.equal(decodeRoute("?view=rivals&pair=oink.oink").duel, null);
  assert.equal(decodeRoute("?view=rivals&pair=kotori.fake").duel, null);
});
