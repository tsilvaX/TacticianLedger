import test from "node:test";
import assert from "node:assert/strict";
import {
  restoreRoster,
  readRoster,
  storeRoster,
  remember,
  preference,
} from "./storage.js";
import snap from "./snapshot.json" with { type: "json" };

const id = "Thorns#ESP";
const game = snap.players[id][0];
const player = { id, region: "americas", games: [game] };

test("a broken board cannot discard other saved players or count as a loss", () => {
  const good = Object.entries(snap.players).map(([id, games]) => ({
    id,
    games,
  }));
  assert.deepEqual(restoreRoster(good), { players: good, damaged: false });
  const { players, damaged } = restoreRoster([
    null,
    player,
    {
      id: "Test#NA1",
      games: [
        game,
        null,
        { ...game, units: [null] },
        { ...game, placement: 9 },
        { ...game, traits: [null] },
      ],
      rating: { score: 2000 },
      archiveTotal: 99,
    },
  ]);
  assert(damaged);
  assert.equal(players.length, 2);
  assert.deepEqual(players[1].games, [game]);
  assert.equal(players[1].archiveTotal, 0);
  assert(!players[1].rating);
  assert.equal(restoreRoster([null]).players, null);
  assert.deepEqual(restoreRoster([]).players, []);
});

test("blocked or stalled reads fall back to saved matches and close late connections", async (t) => {
  remember("ledger", JSON.stringify([player]));
  let req,
    closed = 0;
  const db = { close: () => closed++ };
  globalThis.indexedDB = { open: () => (req = { result: db }) };
  t.after(() => {
    delete globalThis.indexedDB;
  });
  const blocked = readRoster(1000);
  req.onblocked();
  assert.deepEqual(await blocked, [player]);
  req.onsuccess();
  assert.equal(closed, 1);
  assert.deepEqual(await readRoster(15), [player]);
  req.onsuccess();
  assert.equal(closed, 2);
  let read;
  db.transaction = () => ({
    objectStore: () => ({ get: () => (read = { result: [] }) }),
  });
  const stalled = readRoster(15);
  req.onsuccess();
  assert.deepEqual(await stalled, [player]);
  assert.equal(closed, 3);
  read.onsuccess();
  storeRoster([]);
  assert.equal(preference("ledger"), "[]");
});
