import test from "node:test";
import assert from "node:assert/strict";
import { squad } from "./stats.js";
import { catalog } from "./catalog.js";
import { dashboardPath, decodeRoute, publicHandle } from "./routes.js";

const crew = squad.map((id) => ({ id, region: "americas" }));
const roundTrip = (route) => decodeRoute(dashboardPath(route).slice(1));

test("build links restore filters, the public player, comparison and repeated copies", () => {
  const titleView = "Item stats";
  const trio = {
    key: "DA_Jinx19|DA_LastWhisper|DA_InfinityEdge|DA_InfinityEdge",
    scope: squad[0],
    compare: true,
  };
  const url = dashboardPath({
    page: 2,
    titleView,
    queue: 1100,
    count: 0,
    build: trio,
  });
  assert.ok(url.includes("for=thorns"));
  assert.ok(!url.includes("ESP"));
  const route = decodeRoute(url.slice(1));
  assert.deepEqual(route.build, {
    ...trio,
    key: "DA_Jinx19|DA_InfinityEdge|DA_InfinityEdge|DA_LastWhisper",
  });
  assert.equal(route.queue, 1100);
  assert.equal(route.count, 0);
  const single = {
    key: "DA_Jinx19|DA_InfinityEdge",
    scope: "squad",
    compare: false,
  };
  assert.deepEqual(
    roundTrip({ page: 2, titleView, build: single }).build,
    single,
  );
  const comp = { key: catalog.comps[0].slug, scope: "squad", compare: false };
  assert.deepEqual(
    roundTrip({ page: 2, titleView: "Set 19 builds", build: comp }).build,
    comp,
  );
  assert.equal(
    roundTrip({ page: 2, titleView: "Shared", build: single }).build,
    null,
  );
});
test("unrecognized builds never select the first row or leak a private search", () => {
  const path = "?view=awards&list=items&build=";
  for (const raw of [
    "DA_Jinx19.constructor",
    "__proto__.DA_InfinityEdge",
    "DA_Jinx19.DA_InfinityEdge.unknown",
    "DA_Jinx19.DA_LastWhisper&for=custom",
    "DA_Jinx19.DA_LastWhisper&build=b",
    "",
  ]) {
    const route = decodeRoute(path + raw);
    assert.equal(route.build.key, "");
    assert.equal(dashboardPath(route), "/?view=awards&list=items");
  }
  for (const build of [
    { key: "DA_Jinx19|DA_LastWhisper", scope: "Custom#123" },
    { key: "private", scope: "squad" },
  ])
    assert.equal(
      dashboardPath({ page: 2, titleView: "Item stats", build }),
      "/?view=awards&list=items",
    );
});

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
