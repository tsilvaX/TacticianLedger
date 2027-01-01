import {
  scoredStats,
  matchHistory,
  podiumGroups,
  sampleGames,
} from "./stats.js";
import { board, exclusiveAwards, championId } from "./titles.js";
import { catalog } from "./catalog.js";

export const nick = (p) => p.id.split("#")[0];
export const signed = (n) => (n > 0 ? "+" : "") + n;
export const when = (g) => g.endedAt || g.time;
const dayStart = (now, week = false) => {
  const d = new Date(now);
  if (week) d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.setHours(0, 0, 0, 0);
};
const patchOf = (x) => String(x ?? "").match(/^19\.\d+/)?.[0];
export function windowGames(
  games,
  queue,
  count,
  now = Date.now(),
  patch = catalog.version,
) {
  if (typeof count === "number") return sampleGames(games, queue, count);
  const cutoff = dayStart(now, count === "week");
  return sampleGames(games, queue, 0).filter((g) =>
    count === "patch"
      ? !!patchOf(patch) && patchOf(g.patch) === patchOf(patch)
      : when(g) >= cutoff && when(g) <= now,
  );
}

// Each rating describes a particular game boundary. Never treat normal
// games, a missing observation or the lobby average as a player LP change.
export function ladder(p) {
  const ranked = p.games
    .filter((g) => g.queue === 1100)
    .slice()
    .reverse();
  return ranked.map((game, i) => {
    const before = game.before;
    // A profile snapshot can still show the previous result, or already
    // include the following game. The next ranked start is match-specific.
    const next = ranked[i + 1]?.before;
    const snapshot =
      (game.mid === p.ratingMid ? p.rating : null) ?? p.after?.[game.mid];
    const plausible = (reading) =>
      Number.isFinite(reading?.score) &&
      (!Number.isFinite(before?.score) ||
        (game.placement <= 4
          ? reading.score > before.score
          : reading.score <= before.score));
    const inferred = plausible(next) && next.score !== snapshot?.score;
    const after = inferred ? next : plausible(snapshot) ? snapshot : null;
    const delta =
      Number.isFinite(after?.score) && Number.isFinite(before?.score)
        ? after.score - before.score
        : null;
    return { game, before, after, delta, inferred };
  });
}

export function lpToday(p, now = Date.now()) {
  const day = ladder(p).filter(
    (r) => when(r.game) >= dayStart(now) && when(r.game) <= now,
  );
  if (!day.length) return p.rating ? 0 : null;
  return day.every((r) => r.delta !== null)
    ? day.reduce((total, r) => total + r.delta, 0)
    : null;
}

// The graph and its match picker use the same boundaries as profile history.
// A player can start their next match before the previous lobby finishes.
export function lpHistory(crew, days, hidden, now = Date.now()) {
  const cutoff = days ? now - days * 86400000 : 0;
  const valid = (rating) => (Number.isFinite(rating?.score) ? rating : null);
  const series = [];
  const visible = [];
  for (const [index, player] of crew.entries()) {
    const games = ladder(player).filter(
      ({ game }) => game.time && when(game) >= cutoff && when(game) <= now,
    );
    const rows = [];
    for (const [i, entry] of games.entries()) {
      const { game, delta } = entry;
      const before = valid(entry.before);
      const after = valid(entry.after);
      if (!before && !after) continue;
      const end = Math.min(when(game), games[i + 1]?.game.time ?? Infinity);
      const points = [];
      if (before) points.push({ time: game.time, rating: before });
      if (after) points.push({ time: Math.max(game.time, end), rating: after });
      const previous = rows.at(-1);
      const gap =
        previous &&
        (previous.i !== i - 1 ||
          !before ||
          previous.after?.score !== before.score);
      rows.push({ game, player, i, before, after, delta, points, gap });
    }
    if (!rows.length) continue;
    const start = rows[0].points[0];
    const finish = rows.at(-1).points.at(-1);
    const change =
      start !== finish ? finish.rating.score - start.rating.score : null;
    const measured = rows.filter((row) => row.delta !== null).length;
    series.push({ player, index, rows, change, measured, total: games.length });
    if (!hidden.has(player.id)) visible.push(...rows);
  }
  visible.sort((a, b) => a.game.time - b.game.time);
  let gain, loss, peak;
  for (const row of visible) {
    if (row.delta > 0 && row.delta >= (gain?.delta ?? 0)) gain = row;
    if (row.delta < 0 && row.delta <= (loss?.delta ?? 0)) loss = row;
    for (const point of row.points) {
      if (
        !peak ||
        point.rating.score > peak.point.rating.score ||
        (point.rating.score === peak.point.rating.score &&
          point.rating === row.after)
      )
        peak = { row, point };
    }
  }
  return { series, visible, gain, loss, peak };
}

export function dailyRun(player) {
  const runs = [];
  for (const game of player.games) {
    let current = runs.at(-1);
    if (
      !current ||
      !game.time ||
      current.at(-1).time - when(game) > 90 * 60000
    ) {
      current = [];
      runs.push(current);
    }
    current.push(game);
  }
  return runs;
}
const average = (games) =>
  games.length
    ? games.reduce((sum, g) => sum + g.placement, 0) / games.length
    : null;
function carries(g) {
  return new Set(
    g.units.filter((u) => u.items >= 2).map((u) => championId(u.character_id)),
  );
}
function beforeStreak(p, g) {
  let n = 0;
  for (const prev of p.games.slice(p.games.indexOf(g) + 1)) {
    if (prev.placement > 4) break;
    n++;
  }
  return n;
}
export function rivalry(x, y) {
  const other = new Map(y.games.map((g) => [g.mid, g]));
  let wins = 0,
    losses = 0;
  const matches = [];
  for (const a of x.games.slice().reverse()) {
    const b = other.get(a.mid);
    if (!b) continue;
    if (a.placement < b.placement) wins++;
    if (b.placement < a.placement) losses++;
    const units = carries(b);
    const contested = [...carries(a)].filter(
      (id) => units.has(id) && catalog.champions[id],
    );
    const streak =
      a.placement > 4 && b.placement <= 4
        ? beforeStreak(x, a)
        : b.placement > 4 && a.placement <= 4
          ? beforeStreak(y, b)
          : 0;
    matches.push({ a, b, wins, losses, contested, streak });
  }
  const n = matches.length;
  return {
    x,
    y,
    wins,
    losses,
    n,
    matches,
    average: n
      ? (average(matches.map((m) => m.a)) + average(matches.map((m) => m.b))) /
        2
      : null,
  };
}

export function social(players) {
  const pairs = players
    .flatMap((p, i) => players.slice(i + 1).map((q) => rivalry(p, q)))
    .filter((d) => d.n);
  const shared = new Set(matchHistory(players, true).map((g) => g.mid));
  const profiles = players.map((p) => {
    const together = p.games.filter((g) => shared.has(g.mid)),
      solo = p.games.filter((g) => !shared.has(g.mid));
    const contests = p.games.filter((g) => g.contested?.length);
    const fourths = p.games.filter((g) => g.placement === 4).length;
    const late = p.games.filter(
      (g) => g.time && new Date(g.time).getHours() < 5,
    );
    const early = p.games.filter(
      (g) => g.time && new Date(g.time).getHours() >= 5,
    );
    const flex = new Map();
    for (const g of p.games) {
      if (!g.comp) continue;
      for (const id of carries(g)) {
        if (!catalog.comps.some((c) => c.carry === id)) continue;
        if (!flex.has(id)) flex.set(id, new Set());
        flex.get(id).add(g.comp.slug);
      }
    }
    const [unit, builds] =
      [...flex].sort((a, b) => b[1].size - a[1].size)[0] ?? [];
    const lp = p.lp ?? new Map(ladder(p).map((r) => [r.game.mid, r.delta]));
    let loss = 0,
      donated = 0;
    for (const run of dailyRun(p)) {
      let streak = 0;
      for (const g of run)
        loss = Math.max(loss, (streak = g.placement > 4 ? streak + 1 : 0));
      const ranked = run.filter((g) => g.queue === 1100);
      if (ranked.every((g) => lp.get(g.mid) != null))
        donated = Math.max(
          donated,
          -ranked.reduce((s, g) => s + lp.get(g.mid), 0),
        );
    }
    const ended = pairs
      .filter((d) => d.x === p || d.y === p)
      .reduce(
        (n, d) =>
          n +
          d.matches.filter(
            (m) => m.streak >= 3 && (p === d.x ? m.a : m.b).placement <= 4,
          ).length,
        0,
      );
    return {
      p,
      solo: average(solo),
      alone: solo.length,
      group: average(together),
      shared: together.length,
      fourths,
      contested: contests.length,
      bot: contests.filter((g) => g.placement > 4).length,
      unit: catalog.champions[unit]?.name,
      builds: builds?.size,
      donated,
      loss,
      ended,
      late:
        late.length >= 3 && early.length >= 3
          ? average(early) - average(late)
          : null,
    };
  });
  return { pairs, profiles };
}

export function records({ profiles, pairs }) {
  const high = (field, min = 1) =>
    profiles
      .filter((d) => d[field] >= min)
      .sort((a, b) => b[field] - a[field] || a.p.id.localeCompare(b.p.id))[0];
  const row = (title, rule, winner, label) => ({
    title,
    rule,
    player: winner?.p,
    detail: winner && label(winner),
  });
  const duo = pairs
    .filter((d) => d.n >= 3)
    .sort((a, b) => b.average - a.average)[0];
  return [
    row(
      "Bailout Merchant",
      "Most fourths",
      high("fourths"),
      (d) => d.fourths + " fourths",
    ),
    row(
      "Contested & Confused",
      "Most bot fours sharing a 2+ item unit with another board in recorded lobbies",
      high("bot"),
      (d) => d.bot + " of " + d.contested + " contested",
    ),
    row(
      "Fake Flex",
      "Most builds with the same itemized carry",
      high("builds", 2),
      (d) => d.unit + " · " + d.builds + " builds",
    ),
    row(
      "Queue Terrorist",
      "Worst avg. with the squad · 3+ games",
      highGroup(),
      (d) => "#" + d.group.toFixed(2) + " · " + d.shared + " games",
    ),
    row(
      "LP Donor",
      "Biggest net LP loss in one tracked session",
      high("donated"),
      (d) => "−" + d.donated + " LP",
    ),
    row(
      "One More Game",
      "Most consecutive bot fours in a session",
      high("loss", 2),
      (d) => d.loss + " in a row",
    ),
    row(
      "Sent to Bed",
      "Most top fours while a friend broke a 3+ top-four streak",
      high("ended"),
      (d) => d.ended + " streaks",
    ),
    row(
      "Lock In",
      "Biggest average improvement from midnight to 5 AM local · 3+ games in each group",
      high("late", 0.005),
      (d) => d.late.toFixed(2) + " places better",
    ),
    {
      title: "Worst duo",
      rule: "Highest combined average · 3+ shared lobbies",
      player: duo?.x,
      other: duo?.y,
      detail: duo && "#" + duo.average.toFixed(2) + " · " + duo.n + " games",
    },
  ];
  function highGroup() {
    return profiles
      .filter((d) => d.shared >= 3)
      .sort((a, b) => b.group - a.group)[0];
  }
}

// Replay whole lobbies at once. A shared game cannot award a title to
// someone and take it away again while processing the next participant.
export function chronicle(crew) {
  const roster = crew.map((p, index) => ({
    ...p,
    index,
    games: p.games.slice(0, 70),
  }));
  const all = matchHistory(roster);
  const timeline = [],
    events = [];
  const lp = roster.map((p) => new Map(ladder(p).map((r) => [r.game.mid, r])));
  const state = roster.map((p) => ({ ...p, rating: null, games: [] }));
  let holders = new Map();
  for (const match of all.slice().reverse()) {
    const time = when(match.entries[0].game);
    const emit = (kind, player, text) =>
      events.push({ kind, player, text, time, match });
    for (const { player: who, game: g } of match.entries) {
      const p = state[who.index];
      const point = lp[who.index].get(match.mid);
      if (point) p.rating = point.after ?? null;
      p.games.unshift(board(g));
      p.games.length = Math.min(p.games.length, 20);
      const run = p.games.findIndex((x) => x.placement > 4);
      const top = run === -1 ? p.games.length : run;
      const swing = point?.delta;
      const result =
        g.placement === 1
          ? "won the lobby"
          : g.placement === 8
            ? "went eighth"
            : "finished #" + g.placement;
      emit(
        "Results",
        who,
        result + (swing != null ? " · " + signed(swing) + " LP" : ""),
      );
      if (top >= 3)
        emit("Streaks", who, "made top four " + top + " games straight");
      if (
        p.games.length >= 3 &&
        p.games.slice(0, 3).every((m) => m.placement > 4)
      )
        emit("Streaks", who, "went bot four three games in a row");
      if (
        g.placement > 4 &&
        p.games.length >= 4 &&
        p.games.slice(1, 4).every((m) => m.placement <= 4)
      ) {
        const rival = match.entries.find((e) => e.game.placement <= 4);
        if (rival)
          emit(
            "Streaks",
            rival.player,
            "outplaced " + nick(p) + " as their top-four streak ended",
          );
      }
      if (g.gold_left >= 30 && g.placement > 4)
        emit("Results", who, "saved " + g.gold_left + "g for next game");
      if (g.contested?.length && g.placement > 4) {
        const unit = catalog.champions[championId(g.contested[0])];
        if (unit)
          emit(
            "Results",
            who,
            "went #" + g.placement + " on contested " + unit.name,
          );
      }
    }
    const recent = state
      .map((p) => scoredStats({ ...p, titles: [] }))
      .filter((p) => p.n);
    const next = new Map();
    for (const t of exclusiveAwards(recent)) {
      const winner = t.holders[0];
      const prev = holders.get(t.key);
      if (!winner) continue;
      if (prev && prev.id !== winner.id)
        emit(
          "Titles",
          roster[winner.index],
          "took “" + t.name + "” from " + nick(prev),
        );
      next.set(t.key, winner);
    }
    holders = next;
    timeline.push({ time, mid: match.mid, podiums: podiumGroups(recent) });
  }
  const allowed = new Set(all.slice(0, 48).map((m) => m.mid));
  return {
    events: events.reverse().filter((e) => allowed.has(e.match.mid)),
    timeline: timeline.reverse().slice(0, 30),
  };
}

// Permanent unlocks use the entire local set archive, regardless of filters.
export function roomProgress(p, crew) {
  let streak = 0,
    best = 0,
    wins = 0;
  for (const g of p.games) {
    if (g.placement === 1) wins++;
    streak = g.placement <= 4 ? streak + 1 : 0;
    best = Math.max(best, streak);
  }
  const places = new Map(p.games.map((g) => [g.mid, g.placement]));
  const rivals = crew
    .map((other, index) => {
      let ahead = 0,
        behind = 0;
      if (other.id !== p.id)
        for (const g of other.games) {
          const place = places.get(g.mid);
          if (place < g.placement) ahead++;
          if (place > g.placement) behind++;
        }
      return { other, index, ahead, behind };
    })
    .filter((x) => x.ahead >= 2)
    .sort(
      (a, b) => b.ahead - a.ahead || a.behind - b.behind || a.index - b.index,
    );
  const looks = [
    { key: "top", label: "Everyday", unlocked: true, rule: "Default" },
    { key: "away", label: "Away kit", unlocked: wins > 0, rule: "Win a game" },
    {
      key: "medal",
      label: "Gold pin",
      unlocked: best >= 4,
      rule: "Four top fours in a row",
    },
  ];
  return {
    wins,
    best,
    rival: rivals[0],
    looks,
    messy:
      p.games.length >= 3 && p.games.slice(0, 3).every((g) => g.placement > 4),
  };
}
