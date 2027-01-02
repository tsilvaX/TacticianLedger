import assert from "node:assert/strict";
import test from "node:test";
import snapshot from "./snapshot.json" with { type: "json" };
import {
  answersFor,
  dailyDate,
  dailyPlayers,
  dailyRounds,
  dailyStats,
  makeRounds,
  recordDay,
  score,
  shareFive,
  utcDay,
} from "./five.js";
const day = "2027-01-03";
const rounds = dailyRounds(snapshot, day);
test("five reproducible, distinct archived lobbies with real winners, anonymous boards and active choices", () => {
  assert.deepEqual(
    rounds,
    dailyRounds(
      {
        players: Object.fromEntries(Object.entries(snapshot.players).reverse()),
      },
      day,
    ),
  );
  assert.notDeepEqual(rounds, dailyRounds(snapshot, "2027-01-04"));
  for (let i = 0; i < 30; i++) {
    const set = dailyRounds(snapshot, utcDay(Date.parse(day) + i * 86400000));
    assert.equal(set.length, 5);
    assert.equal(new Set(set.map((r) => r.sides[0].game.mid)).size, 5);
    assert.deepEqual(
      set.map((r) => r.sides.length),
      [1, 2, 1, 2, 1],
    );
    for (const { choices, sides, answer } of set) {
      if (choices) {
        assert(choices.every((p) => p.games.length));
        assert.equal(choices[answer].id, sides[0].player.id);
        assert.equal(new Set(choices.map((p) => p.id)).size, choices.length);
      } else {
        assert.equal(sides[0].game.mid, sides[1].game.mid);
        assert(sides[answer].game.placement < sides[1 - answer].game.placement);
      }
    }
  }
});
test("practice can be shorter, never invents a second player, shared lobby or complete board", () => {
  const [a, b] = dailyPlayers(snapshot);
  const first = { ...a, games: a.games.slice(0, 1) };
  const second = { ...b, games: [{ ...b.games[0], mid: "other" }] };
  assert.equal(makeRounds([first, second], "player").length, 2);
  assert.deepEqual(makeRounds([first, second], "duel"), []);
  assert.deepEqual(
    makeRounds([
      first,
      { ...second, games: [{ ...second.games[0], units: [] }] },
    ]),
    [],
  );
  assert.deepEqual(makeRounds([first]), []);
  assert.equal(makeRounds(dailyPlayers(snapshot), "duel").length, 5);
});
test("saved picks match the exact deck, scores and streaks count completed days only", () => {
  const picks = rounds.map((r) => r.answer);
  const date1 = "2027-01-01",
    date2 = "2027-01-02";
  let records = recordDay({}, date1, rounds, picks);
  assert.deepEqual(answersFor(rounds, records[date1]), picks);
  assert.deepEqual(answersFor([...rounds].reverse(), records[date1]), []);
  assert.deepEqual(
    answersFor(rounds, { ...records[date1], answers: [999] }),
    [],
  );
  records = recordDay(records, date2, rounds, picks.slice(0, 3));
  assert.deepEqual(dailyStats(records, date2), { best: 5, streak: 1 });
  assert.equal(dailyStats(records, day).streak, 0);
  picks[1] = 1 - picks[1];
  records = recordDay(records, date2, rounds, picks);
  assert.deepEqual(dailyStats(records, day), { best: 5, streak: 2 });
  assert.equal(score(rounds, picks), 4);
  assert.equal(
    shareFive(day, rounds, picks, "https://example.org"),
    "Tactician Ledger · Daily Five · 2027-01-03\n🟩🟪🟩🟩🟩  4/5\nhttps://example.org/?daily=2027-01-03",
  );
});
test("day links allow recent UTC dates only", () => {
  const now = Date.parse(day) + 1234;
  for (const d of [
    null,
    "",
    undefined,
    "2026-01-01",
    "2027-01-04",
    "2027-01-00",
  ])
    assert.equal(dailyDate(d, now), day);
  assert.equal(dailyDate("2027-01-01", now), "2027-01-01");
});
test("streaks survive the playable week and earlier catch-up rounds", () => {
  const picks = rounds.map((r) => r.answer);
  let records = {};
  for (let i = 1; i <= 10; i++) {
    records = recordDay(
      records,
      "2027-01-" + String(i).padStart(2, "0"),
      rounds,
      picks,
    );
  }
  assert.deepEqual(records["2027-01-01"], { score: 5, completed: true });
  assert.deepEqual(dailyStats(records, "2027-01-10"), { best: 5, streak: 10 });
  assert.deepEqual(answersFor(rounds, records["2027-01-04"]), picks);
});
