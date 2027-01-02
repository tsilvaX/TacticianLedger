import { bingoSummary } from "./bingo.js";
import { matchHistory, squad } from "./stats.js";
import { ladder, when, nick, signed } from "./league.js";
import { board } from "./titles.js";

// A shared game continues a session if a player from a recent shared game
// is still in the group. Two independent pairs can play at the same time.
const breakMs = 90 * 60_000;
export function sessions(crew) {
  const profiles = crew.map((p, index) => ({
    ...p,
    index,
    lp: new Map(ladder(p).map((r) => [r.game.mid, r.delta])),
  }));
  const groups = [];
  const recent = new Map();
  for (const match of matchHistory(profiles, true).reverse()) {
    const end = Math.max(...match.entries.map((e) => when(e.game) ?? 0));
    const prev = match.entries
      .map((e) => recent.get(e.player.id))
      .filter((x) => x && match.time && match.time - x.end <= breakMs)
      .sort((a, b) => b.end - a.end)[0];
    let group = prev?.group;
    if (!group) {
      group = { id: match.mid, start: match.time, end, rounds: [] };
      groups.push(group);
    }
    group.end = Math.max(group.end, end);
    group.rounds.push(match);
    for (const { player } of match.entries)
      recent.set(player.id, { group, end });
  }
  return groups.map(summarize).sort((a, b) => b.end - a.end);
}

export function sessionThrough(group, end) {
  if (end === group.rounds.length) return group;
  const rounds = group.rounds.slice(0, end);
  return summarize({
    id: group.id,
    start: group.start,
    end: Math.max(...rounds.at(-1).entries.map((e) => when(e.game))),
    rounds,
  });
}
function summarize(group) {
  const rows = new Map();
  let wins = 0;
  for (const [i, match] of group.rounds.entries()) {
    for (const { player, game } of match.entries) {
      const id = player.id;
      if (!rows.has(id))
        rows.set(id, {
          player,
          places: Array(group.rounds.length).fill(null),
          games: 0,
          top: 0,
          wins: 0,
          sum: 0,
          ranked: 0,
          lp: 0,
        });
      const r = rows.get(id);
      r.places[i] = game.placement;
      r.games++;
      r.sum += game.placement;
      if (game.placement <= 4) r.top++;
      if (game.placement === 1) {
        r.wins++;
        wins++;
      }
      if (game.queue === 1100) {
        const delta = player.lp.get(match.mid);
        r.ranked++;
        r.lp = r.lp !== null && Number.isFinite(delta) ? r.lp + delta : null;
      }
    }
  }
  const scores = [...rows.values()]
    .map((r) => ({ ...r, avg: r.sum / r.games, lp: r.ranked ? r.lp : null }))
    .sort(
      (a, b) =>
        a.avg - b.avg ||
        b.games - a.games ||
        b.wins - a.wins ||
        a.player.id.localeCompare(b.player.id),
    );
  return { ...group, scores, wins };
}

// Keep the original roster and raw matches intact. Score builds only for
// the selected session, including boards outside the dashboard's last 20.
export function recap(group) {
  const rounds = group.rounds.map((m) => ({
    ...m,
    entries: m.entries.map((e) => ({ ...e, game: board(e.game) })),
  }));
  const moments = [];
  const candidates = rounds.map(({ entries }, i) => {
    const first = entries[0],
      last = entries.at(-1);
    return { first, last, i, gap: last.game.placement - first.game.placement };
  });
  const biggest = candidates.reduce((x, y) => (x.gap > y.gap ? x : y));
  const { first, last, i, gap } = biggest;
  if (gap >= 3)
    moments.push({
      i,
      title: "The gap",
      icon: "move-vertical",
      text: `${nick(first.player)} #${first.game.placement} · ${nick(last.player)} #${last.game.placement}`,
    });
  let slide, comeback;
  for (const { player, places } of group.scores) {
    let previous = null,
      peak = 0,
      total = 0;
    for (const [i, place] of places.entries()) {
      if (!place) continue;
      if (
        previous &&
        previous - place >= 4 &&
        previous - place > (comeback?.swing ?? 0)
      )
        comeback = {
          i,
          swing: previous - place,
          title: "Locked in",
          icon: "trending-up",
          text: `${nick(player)} went from #${previous} to #${place}`,
        };
      previous = place;
      if (rounds[i].queue !== 1100) continue;
      const delta = player.lp.get(rounds[i].mid);
      if (!Number.isFinite(delta)) {
        peak = total = 0;
        continue;
      }
      total += delta;
      peak = Math.max(peak, total);
      if (peak > 0 && peak - total >= 25 && peak - total > (slide?.loss ?? 0)) {
        slide = {
          i,
          loss: peak - total,
          title: "One more game",
          icon: "trending-down",
          text: `${nick(player)} dropped ${peak - total} LP from ${signed(peak)}`,
        };
      }
    }
  }
  if (slide) moments.push(slide);
  if (comeback) moments.push(comeback);
  const fail = candidates.find((x) => x.first.game.placement > 4);
  const top = candidates.find((x) => x.last.game.placement <= 4);
  if (fail)
    moments.push({
      i: fail.i,
      title: "Group project",
      icon: "skull",
      text: "Everyone went bot four",
    });
  if (top)
    moments.push({
      i: top.i,
      title: "No casualties",
      icon: "shield-check",
      text: "Everyone made top four",
    });
  if (!moments.length)
    moments.push({
      i,
      title: "Photo finish",
      icon: "flag",
      text: `${nick(first.player)} and ${nick(last.player)} finished ${gap} ${gap === 1 ? "place" : "places"} apart`,
    });
  return { ...group, rounds, moments: moments.slice(0, 3) };
}

export function findSession(groups, mid) {
  return mid
    ? groups.find((g) => g.rounds.some((m) => m.mid === mid))
    : groups[0];
}
export function linkable(match) {
  return (
    /^NA1_\d+$/.test(match.mid) &&
    match.entries.every(
      ({ player }) =>
        player.region === "americas" &&
        player.source !== "Import" &&
        squad.includes(player.id),
    )
  );
}
export const gameCount = (n) => (n === 1 ? "1 game" : n + " games");
export function sessionDate(s) {
  return s.start
    ? new Date(s.start).toLocaleDateString([], {
        weekday: "long",
        month: "short",
        day: "numeric",
      })
    : "Undated session";
}
export function sessionTime(s) {
  const time = (ms) =>
    new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return s.start ? time(s.start) + " – " + time(s.end) : "";
}

// Player filters describe co-presence in at least one lobby. A session can
// change its lineup between games, so checking only the session roster can
// incorrectly pair players who never queued together.
export function sessionArchive(groups, ids = [], mode = "all") {
  const sessions = [],
    scores = new Map();
  let games = 0,
    wins = 0;
  for (const [index, group] of groups.entries()) {
    if (mode === "bingo" && !bingoSummary(group).lines) continue;
    if (mode === "near") {
      const card = bingoSummary(group);
      if (card.lines || !card.near) continue;
    }
    if (mode === "long" && group.rounds.length < 3) continue;
    if (mode === "wins" && !group.wins) continue;
    if (
      !group.rounds.some(
        (m) =>
          (mode !== "full" || m.entries.length >= 3) &&
          ids.every((id) => m.entries.some((e) => e.player.id === id)),
      )
    )
      continue;
    sessions.push({ index, group });
    games += group.rounds.length;
    wins += group.wins;
    for (const row of group.scores) {
      const { player } = row;
      let entry = scores.get(player.id);
      if (!entry) {
        entry = {
          player,
          sessions: 0,
          games: 0,
          sum: 0,
          wins: 0,
          top: 0,
          lp: 0,
          ranked: 0,
        };
        scores.set(player.id, entry);
      }
      entry.sessions++;
      for (const field of ["games", "sum", "wins", "top", "ranked"])
        entry[field] += row[field];
      if (row.ranked)
        entry.lp =
          Number.isFinite(row.lp) && entry.lp !== null
            ? entry.lp + row.lp
            : null;
    }
  }
  const standings = [...scores.values()]
    .map((p) => ({ ...p, avg: p.sum / p.games, lp: p.ranked ? p.lp : null }))
    .sort(
      (a, b) =>
        a.avg - b.avg ||
        b.games - a.games ||
        b.wins - a.wins ||
        a.player.id.localeCompare(b.player.id),
    );
  return { games, wins, sessions, standings };
}
