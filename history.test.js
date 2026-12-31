import test from "node:test";
import assert from "node:assert/strict";
import { filters, matchFilter, bookmarks } from "./history.js";
import { stats, matchHistory } from "./stats.js";
import { preference, remember, readJSON } from "./storage.js";
const mid = "NA1_456";
const a = stats({
  id: "First#1",
  games: [
    {
      mid,
      placement: 1,
      units: [{ character_id: "DA_Yuumi19", tier: 2, items: 2 }],
    },
  ],
});
const b = stats({
  id: "Other#2",
  games: [
    {
      mid,
      patch: "19.2",
      placement: 6,
      traits: [{ name: "Jazz", count: 3 }],
      units: [
        {
          character_id: "TFT19_Jinx",
          tier: 3,
          items: 3,
          itemNames: ["DA_GuinsoosRageblade"],
        },
      ],
    },
  ],
});
const all = matchHistory([a, b]);
function find(options, saved = new Set()) {
  return all.filter(matchFilter({ ...filters(), ...options }, saved));
}

test("multi-term search recognizes unit aliases, apostrophes, player, trait, match and item names", () => {
  assert.equal(
    find({ query: "other#2 jinx guinsoo's jazz 19.2 NA1_456" }).length,
    1,
  );
  assert.equal(find({ query: "GUINSOOS rageblade" }).length, 1);
  assert.equal(find({ query: "jinx yuumi" }).length, 0);
  assert.equal(
    find({ query: "yuumi", outcome: "wins", player: "shared" })[0].entries
      .length,
    2,
  );
  assert.equal(find({ query: "jinx", outcome: "wins" }).length, 0);
  assert.equal(find({ query: "jinx", player: a.id }).length, 0);
  assert.equal(find({ outcome: "bot", player: b.id }).length, 1);
  assert.equal(find({ outcome: "6", query: "yuumi" }).length, 0);
  assert.equal(find({ outcome: "stars", player: b.id }).length, 1);
  assert.equal(find({ outcome: "top", player: b.id }).length, 0);
});
test("a board breakdown selects exactly the same matches as the profile", () => {
  assert.equal(
    find({ focus: { group: "units", key: "DA_Jinx19" } }).length,
    b.units[0].count,
  );
  assert.equal(
    find({ focus: { group: "units", key: "DA_Yuumi19" }, outcome: "6" }).length,
    0,
  );
});
test("saved matches are scoped to the real roster and tolerate unavailable storage", () => {
  const real = bookmarks();
  real.toggle(mid);
  assert.equal(find({ onlySaved: true }, bookmarks()).length, 1);
  assert.equal(find({ onlySaved: true }, bookmarks(true)).length, 0);
  real.toggle(mid);
  assert.equal(find({ onlySaved: true }, bookmarks()).length, 0);
  remember("bad", "{");
  assert.equal(preference("bad"), "{");
  assert.deepEqual(readJSON("bad", [], Array.isArray), []);
  remember("bad", "null");
  assert.deepEqual(readJSON("bad", [], Array.isArray), []);
});
test("joint outcome requires two finishes in the same lobby", () => {
  assert.equal(find({ outcome: "split" }).length, 1);
  assert.equal(find({ outcome: "split", query: "jinx" }).length, 1);
  assert.equal(find({ outcome: "both" }).length, 0);
  assert.equal(find({ outcome: "neither" }).length, 0);
  const single = matchHistory([a]);
  assert.equal(
    single.filter(matchFilter({ ...filters(), outcome: "split" }, new Set()))
      .length,
    0,
  );
});
