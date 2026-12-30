import test from "node:test";
import assert from "node:assert/strict";
import { BlobPreconditionFailedError } from "@vercel/blob";
import { updateArchive } from "./archive.js";

function rank(time) {
  const mid = "NA1_" + time;
  return {
    games: [{ time, mid, queue: 1100 }],
    ratingMid: mid,
    rating: { score: 1500 + time },
  };
}
function mockStore(initial) {
  let data = initial,
    version = 0;
  const store = {
    writes: 0,
    async head() {
      return { etag: "v" + version };
    },
    async get() {
      if (!data) return null;
      return {
        blob: { etag: 'W/"v' + version + '"' },
        stream: new Response(JSON.stringify(data)).body,
      };
    },
    async put(path, content, options) {
      if (data) assert.equal(options.allowOverwrite, true);
      assert.equal(options.ifMatch, data ? "v" + version : undefined);
      data = JSON.parse(content);
      store.writes++;
      version++;
    },
    replace(next) {
      data = next;
      version++;
    },
  };
  return store;
}
const refresh = (store, data) =>
  updateArchive("test", "Player#1", { games: [] }, data, store);

test("first save, conditional update and unchanged refresh use the correct blob versions", async () => {
  const store = mockStore();
  assert.equal((await refresh(store, rank(1))).stored, true);
  assert.equal((await refresh(store, rank(2))).stored, true);
  assert.equal((await refresh(store, rank(2))).games.length, 2);
  assert.equal(store.writes, 2);
  const read = await refresh(store, { error: "offline" });
  assert.equal(read.rating.score, 1502);
  assert.equal(read.after.NA1_1.score, 1501);
  assert.equal(read.partial, true);
});

test("concurrent writes retry from fresh history instead of losing a newer result", async () => {
  const store = mockStore(rank(1));
  const put = store.put;
  store.put = async () => {
    store.put = put;
    store.replace({ ...rank(3), games: [...rank(3).games, ...rank(1).games] });
    throw new BlobPreconditionFailedError();
  };
  const result = await refresh(store, rank(2));
  assert.equal(result.stored, true);
  assert.equal(result.rating.score, 1503);
  assert.equal(result.after.NA1_2.score, 1502);
  assert.deepEqual(
    result.games.map((g) => g.time),
    [3, 2, 1],
  );
});
