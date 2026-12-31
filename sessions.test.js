import test from "node:test";
import assert from "node:assert/strict";
import {
  sessionArchive,
  sessions,
  findSession,
  linkable,
  recap,
} from "./sessions.js";
import { squad } from "./stats.js";
import { chronicle } from "./league.js";

const start = new Date(2026, 11, 29, 23, 30).getTime();
const game = (i, mins, placement, queue = 1100) => ({
  mid: "NA1_" + i,
  time: start + mins * 60000,
  endedAt: start + (mins + 30) * 60000,
  placement,
  queue,
  set: 19,
  level: 8,
  units: [],
  traits: [],
  gold_left: 0,
});
const p = (index, games) => ({
  id: squad[index],
  games: games.slice().reverse(),
  region: "americas",
});

test("sessions span midnight, keep a returning player and ignore solo lobbies", () => {
  const groups = sessions([
    p(0, [game(1, 0, 1), game(2, 42, 7), game(4, 270, 2)]),
    p(1, [game(1, 0, 5), game(3, 120, 1), game(4, 270, 5)]),
    p(2, [game(3, 120, 8)]),
  ]);
  assert.deepEqual(
    groups.map((g) => g.rounds.length),
    [1, 2],
  );
  const shared = findSession(groups, "NA1_3");
  assert.equal(shared.id, "NA1_1");
  assert.equal(shared.wins, 2);
  assert.equal(shared.end, start + 150 * 60000);
  assert.deepEqual(shared.scores.find((r) => r.player.id === squad[2]).places, [
    null,
    8,
  ]);
  assert.equal(findSession(groups, "NA1_2"), undefined);
  assert.equal(shared.scores.find((r) => r.player.id === squad[1]).avg, 3);
});

test("two disjoint groups playing in parallel get separate recaps", () => {
  const groups = sessions([
    p(0, [game(1, 0, 1)]),
    p(1, [game(1, 0, 8)]),
    p(2, [game(2, 1, 7)]),
    p(3, [game(2, 1, 5)]),
  ]);
  assert.equal(groups.length, 2);
  assert.equal(recap(groups[0]).moments[0].title, "Group project");
  assert.equal(recap(groups[1]).moments[0].i, 0);
  assert.deepEqual(sessions([p(0, [game(1, 0, 1)])]), []);
});

test("a solo match can supply the boundary for a shared result but cannot add LP to the session", () => {
  const a = p(0, [
    game(1, 0, 2),
    game(2, 38, 1),
    game(3, 80, 7),
    game(4, 125, 2, 1090),
  ]);
  const b = p(1, [game(1, 0, 7), game(3, 80, 1), game(4, 125, 4, 1090)]);
  a.games[3].before = { score: 900 };
  a.games[2].before = { score: 940 };
  a.games[1].before = { score: 1000 };
  a.ratingMid = "NA1_3";
  a.rating = { score: 965 };
  const s = recap(sessions([a, b])[0]);
  assert.equal(s.scores.find((r) => r.player.id === a.id).lp, 5);
  assert.equal(s.scores.find((r) => r.player.id === b.id).lp, null);
  assert.equal(s.moments.find((m) => m.title === "One more game").loss, 35);
  assert.equal(s.moments.find((m) => m.title === "Locked in").i, 1);
  assert.equal(s.rounds.length, 3);
  assert.equal(s.wins, 1);
});

test("links are only offered for default NA players with public game IDs", () => {
  const a = p(0, [game(1, 0, 4)]),
    b = p(1, [game(1, 0, 3)]);
  const canShare = () => linkable(sessions([a, b])[0].rounds[0]);
  assert.ok(canShare());
  b.source = "Import";
  assert.equal(canShare(), false);
  b.source = "Archive";
  b.id = "Another#1";
  assert.equal(canShare(), false);
  b.id = squad[1];
  b.region = "europe";
  assert.equal(canShare(), false);
});
test("results include the latest ordinary game even when it triggers no title", () => {
  const history = chronicle([p(0, [game(1, 0, 2), game(2, 30, 6)])]);
  assert.equal(history.events[0].text, "finished #6");
  assert.equal(history.events[0].match.mid, "NA1_2");
});

test("session archive is game weighted and filters players by actual shared lobbies", () => {
  const groups = sessions([
    p(0, [game(1, 0, 1), game(4, 300, 5), game(5, 342, 6)]),
    p(1, [game(1, 0, 4), game(2, 42, 3), game(4, 300, 4), game(5, 342, 7)]),
    p(2, [game(2, 42, 2)]),
  ]);
  const all = sessionArchive(groups);
  assert.equal(all.games, 4);
  assert.equal(all.wins, 1);
  const first = all.standings.find((s) => s.player.id === squad[0]);
  assert.equal(first.sessions, 2);
  assert.equal(first.avg, 4);
  assert.equal(first.lp, null);
  assert.equal(sessionArchive(groups, [squad[0], squad[2]]).games, 0);
  assert.equal(sessionArchive(groups, [squad[1], squad[2]]).games, 2);
  assert.equal(sessionArchive(groups, [], "wins").sessions[0].index, 1);
  assert.equal(sessionArchive(groups, [], "long").games, 0);
  assert.equal(sessionArchive(groups, [], "full").games, 0);
});
