import { matchHistory, squad } from "./stats.js";
import { championId } from "./titles.js";
import { catalog } from "./catalog.js";

const DAY = 86400000;
export const utcDay = (ms = Date.now()) =>
  new Date(ms).toISOString().slice(0, 10);
export function recentDays(now = Date.now()) {
  return Array.from({ length: 7 }, (_, i) => utcDay(now - (6 - i) * DAY));
}
export function dailyDate(value, now = Date.now()) {
  return recentDays(now).includes(value) ? value : utcDay(now);
}

// Draw from the same published archive for all visitors. A browser's imports,
// sync order and time zone must not change the daily questions.
export function dailyPlayers(snapshot) {
  return squad.map((id) => ({ id, games: snapshot.players[id] ?? [] }));
}
function shuffle(list, random) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function playable(game) {
  return (
    game.set === 19 &&
    game.mid &&
    Number.isInteger(game.placement) &&
    game.placement >= 1 &&
    game.placement <= 8 &&
    game.units.filter((u) =>
      Object.hasOwn(catalog.champions, championId(u.character_id)),
    ).length >= 5
  );
}
// Pick pairs before singles, so a single-board question can't use up a scarce
// shared lobby. Randomize both sides *after* matchHistory sorts by finish.
export function makeRounds(players, mode = "mixed", random = Math.random) {
  const pool = players
    .map((p) => ({ id: p.id, games: p.games.filter(playable) }))
    .filter((p) => p.games.length);
  if (pool.length < 2) return [];
  const lobbies = shuffle(matchHistory(pool), random);
  const pairs = [],
    singles = [],
    used = new Set();
  if (mode !== "player") {
    for (const m of lobbies) {
      if (m.entries.length < 2) continue;
      const sides = shuffle(m.entries, random).slice(0, 2);
      if (
        sides[0].game.placement === sides[1].game.placement ||
        sides[0].player.id === sides[1].player.id
      )
        continue;
      pairs.push({
        sides,
        answer: Number(sides[0].game.placement > sides[1].game.placement),
      });
      used.add(m.mid);
      if (pairs.length === (mode === "mixed" ? 2 : 5)) break;
    }
  }
  if (mode !== "duel") {
    // Sample owners first so the player with the longest history doesn't
    // dominate. All their eligible lobbies have already been shuffled.
    const owners = pool.map((p) => ({
      id: p.id,
      boards: lobbies.flatMap((m) =>
        m.entries.filter((e) => e.player.id === p.id),
      ),
    }));
    while (singles.length + pairs.length < 5) {
      const eligible = owners.filter((o) =>
        o.boards.some((e) => !used.has(e.game.mid)),
      );
      if (!eligible.length) break;
      const owner = eligible[Math.floor(random() * eligible.length)];
      const side = owner.boards.find((e) => !used.has(e.game.mid));
      used.add(side.game.mid);
      const choices = shuffle(
        [
          side.player,
          ...shuffle(
            pool.filter((p) => p.id !== owner.id),
            random,
          ).slice(0, 3),
        ],
        random,
      );
      singles.push({
        sides: [side],
        choices,
        answer: choices.findIndex((p) => p.id === owner.id),
      });
    }
  }
  const rounds = [];
  while (singles.length || pairs.length) {
    if (singles.length) rounds.push(singles.shift());
    if (pairs.length) rounds.push(pairs.shift());
  }
  return rounds;
}
export function dailyRounds(snapshot, date) {
  let seed = Math.floor(Date.parse(date) / DAY);
  // A reproducible shuffle for the day's five questions.
  return makeRounds(dailyPlayers(snapshot), "mixed", () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
}

export function deckKey(rounds) {
  return rounds
    .map((r) => [
      r.sides[0].game.mid,
      ...r.sides.map((e) => [e.player.id, e.game.placement]),
      r.choices?.map((p) => p.id),
    ])
    .map((row) => JSON.stringify(row))
    .join("/");
}
export function answersFor(rounds, saved) {
  if (
    !Array.isArray(saved?.answers) ||
    saved.key !== deckKey(rounds) ||
    saved.answers.length > rounds.length ||
    !saved.answers.every(
      (a, i) =>
        Number.isInteger(a) && a >= 0 && a < (rounds[i].choices?.length ?? 2),
    )
  )
    return [];
  return [...saved.answers];
}
export function score(rounds, answers) {
  return rounds.filter((r, i) => answers[i] === r.answer).length;
}
export function recordDay(records, date, rounds, answers) {
  if (rounds.length !== 5) return records;
  const next = {
    ...records,
    [date]: {
      key: deckKey(rounds),
      answers: [...answers],
      score: score(rounds, answers),
    },
  };
  // Only the seven playable days need full answer keys. Older scores
  // still count toward the streak and personal best.
  const oldest = recentDays(Date.parse(date))[0];
  for (const [day, result] of Object.entries(next)) {
    if (day >= oldest || !result?.answers) continue;
    if (result.answers.length === 5)
      next[day] = { score: result.score, completed: true };
    else delete next[day];
  }
  return next;
}
export function dailyStats(records, date) {
  const done = (r) =>
    (r?.answers?.length === 5 || r?.completed === true) &&
    Number.isInteger(r.score) &&
    r.score >= 0 &&
    r.score <= 5;
  const best = Math.max(
    0,
    ...Object.values(records)
      .filter(done)
      .map((r) => r.score),
  );
  let streak = 0,
    cursor = Date.parse(date);
  if (!done(records[date])) cursor -= DAY;
  while (done(records[utcDay(cursor)])) {
    streak++;
    cursor -= DAY;
  }
  return { best, streak };
}
export function shareFive(date, rounds, answers, origin) {
  const grid = rounds
    .map((r, i) => (r.answer === answers[i] ? "🟩" : "🟪"))
    .join("");
  return [
    "Tactician Ledger · Daily Five · " + date,
    grid + "  " + score(rounds, answers) + "/5",
    new URL("/?daily=" + date, origin).href,
  ].join("\n");
}
