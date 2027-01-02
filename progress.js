import { signed, when } from "./league.js";
import { readJSON, remember } from "./storage.js";
import { placementShape } from "./form.js";

// Games are newest first. A session can cross midnight and include normals.
// Only measure LP over ranked games, never replace a missing reading with 0.
export function runStats(games, lp) {
  const ranked = games.filter((g) => g.queue === 1100);
  const points = ranked.map((g) => lp.get(g.mid)).reverse();
  const measured = points.filter(Number.isFinite).length;
  let net = null,
    high = null;
  if (measured && measured === ranked.length) {
    high = net = 0;
    for (const diff of points) high = Math.max(high, (net += diff));
  }
  return {
    ...placementShape(games),
    net,
    high,
    measured,
    ranked: ranked.length,
  };
}

export function runs(games) {
  const list = [];
  for (const g of games.slice().reverse()) {
    const prev = list.at(-1);
    if (!prev || !g.time || !prev.end || g.time - prev.end > 90 * 60_000) {
      list.push({ id: g.mid, start: g.time, end: when(g), games: [g] });
    } else {
      prev.end = Math.max(prev.end, when(g));
      prev.games.push(g);
    }
  }
  for (const run of list) run.games.reverse();
  return list.reverse();
}

export function race(player, crew) {
  const score = player.rating?.score;
  if (!Number.isFinite(score) || score < 0) return {};
  const next = crew
    .filter((p) => Number.isFinite(p.rating?.score) && p.rating.score > score)
    .sort((a, b) => a.rating.score - b.rating.score)[0];
  const result = next ? { next, gap: next.rating.score - score } : {};
  // Above Master the cutoff moves daily. Do not invent a fixed target.
  if (score >= 2800) return result;
  const target = Math.floor(score / 100) + 1;
  const tier = [
    "Iron",
    "Bronze",
    "Silver",
    "Gold",
    "Platinum",
    "Emerald",
    "Diamond",
    "Master",
  ][Math.floor(target / 4)];
  const div = ["IV", "III", "II", "I"][target % 4];
  return {
    ...result,
    division: target === 28 ? tier : tier + " " + div,
    needed: target * 100 - score,
  };
}

export function splits(player, crew) {
  const games = crew[player.index].games;
  const shared = new Set(),
    pairs = [];
  for (const other of crew) {
    if (other.id === player.id) continue;
    const results = new Map(other.games.map((g) => [g.mid, g.placement]));
    let ahead = 0,
      behind = 0;
    const matches = games.filter((g) => {
      if (!results.has(g.mid)) return false;
      shared.add(g.mid);
      if (results.get(g.mid) > g.placement) ahead++;
      if (results.get(g.mid) < g.placement) behind++;
      return true;
    });
    if (matches.length) pairs.push({ other, ahead, behind, games: matches });
  }
  return {
    pairs,
    withFriends: games.filter((g) => shared.has(g.mid)),
    without: games.filter((g) => !shared.has(g.mid)),
  };
}

// Use a specific archived match as the boundary. Loading older pages
// cannot increase the since-checkpoint count.
export function sinceMark(games, mid) {
  const i = games.findIndex((g) => g.mid === mid);
  return i < 0 ? null : games.slice(0, i);
}
const key = (player) =>
  "checkpoint.19." + JSON.stringify([player.region, player.id]);
function marked(player, crew) {
  const mark = readJSON(
    key(player),
    null,
    (v) => v === null || (typeof v?.mid === "string" && Number.isFinite(v.at)),
  );
  if (!mark) return null;
  const games = sinceMark(crew[player.index].games, mark.mid);
  return { ...mark, games, stats: games && runStats(games, player.lp) };
}
export function setMark(player, crew, enabled) {
  const last = crew[player.index].games[0];
  remember(
    key(player),
    JSON.stringify(enabled ? { mid: last.mid, at: when(last) } : null),
  );
}
const change = (s) =>
  s.net == null
    ? s.ranked
      ? '<span title="Incomplete LP history">— LP</span>'
      : "<span>Normal</span>"
    : '<strong class="' +
      (s.net < 0 ? "down" : s.net > 0 ? "up" : "") +
      '">' +
      signed(s.net) +
      " LP</strong>";
export function progressViews({ icon, name, esc, dateLabel }) {
  function badge(player, crew) {
    const mark = marked(player, crew);
    if (!mark?.stats?.n) return "";
    const s = mark.stats;
    return `<sub class="checkpoint-badge">+${s.n} ${s.n === 1 ? "game" : "games"} · ${s.net !== null ? change(s) : s.top + "/" + s.n + " top 4"}</sub>`;
  }
  function checkpoint(player, crew) {
    const mark = marked(player, crew);
    if (!mark)
      return '<button class="set-mark" title="Track progress after the latest saved match, across all queues on this device">Set checkpoint</button>';
    const s = mark.stats;
    const label = s
      ? `Since ${dateLabel(mark.at)}`
      : "Checkpoint match unavailable";
    return `<div class="checkpoint">
      <button data-run="checkpoint" ${s?.n ? "" : "disabled"}>${icon("flag")}<span>${label}<sub>${s?.n ? `${s.n} ${s.n === 1 ? "game" : "games"} · ${s.top}/${s.n} top 4 · ${change(s)}` : "No newer games yet"}</sub></span>${s?.n ? icon("chevron-right") : ""}</button>
      <button class="clear-mark" aria-label="Remove checkpoint" title="Remove checkpoint">${icon("x")}</button></div>`;
  }
  function panel(player, crew, state, sample) {
    const all = crew[player.index].games;
    const { next, gap, division, needed } = race(player, crew);
    const milestones = [
      division && "<b>" + needed + " LP</b> to " + division,
      next && "<b>" + gap + " LP</b> behind " + name(next),
    ].filter(Boolean);
    const { pairs, withFriends, without } = splits(player, crew);
    const list = runs(all);
    const row = (key, label, note, games) => {
      const s = runStats(games, player.lp);
      return `<button data-run="${esc(key)}" aria-pressed="${state.run === key}"><span>${esc(label)}<sub>${esc(note)}</sub></span><b>#${s.avg.toFixed(2)}</b><span>${s.top}/${s.n}</span>${change(s)}</button>`;
    };
    const latest = runStats(list[0].games, player.lp);
    const header =
      '<div class="run-head"><span>Set 19 · All queues</span><span>Avg.</span><span>Top 4</span><span>Ranked</span></div>';
    return `<div class="climb">
    <div class="milestones">${milestones.length ? icon("flag") : ""}${milestones.map((m) => "<span>" + m + "</span>").join("")}${sample ? "" : checkpoint(player, crew)}</div>
    <details class="run-list" ${state.expanded ? "open" : ""}>
      <summary>${icon("calendar-days")}<b>Sessions & friends</b><span>Latest · ${latest.n} ${latest.n === 1 ? "game" : "games"} · ${change(latest)}</span>${icon("chevron-down")}</summary>
      <div class="run-mode">
        <button data-group="sessions" aria-pressed="${!state.friends}">Sessions</button>
        <button data-group="friends" aria-pressed="${!!state.friends}">Friends</button>
        <button data-run="all">All ${all.length} games ${icon("arrow-up-right")}</button>
      </div>
      <div class="run-scroll" data-split="friends" ${state.friends ? "" : "hidden"}>${header}

      ${withFriends.length ? row("friends", "With squad", "Shared lobbies", withFriends) : ""}
      ${without.length ? row("apart", "Without squad", "No shared lobby", without) : ""}
      ${pairs.map(({ other, ahead, behind, games }) => row("vs/" + other.id, other.id.split("#")[0], ahead + "–" + behind + " head-to-head", games)).join("")}
      <div class="run-note">Head-to-head counts higher finishes in shared lobbies.</div></div>
      <div class="run-scroll" data-split="sessions" ${state.friends ? "hidden" : ""}>${header}
      <div class="run-note">A 90 min break starts a new session. Peak is the highest LP gain from the start.</div>
      ${list
        .map((r) => {
          const s = runStats(r.games, player.lp);
          const note =
            s.net != null
              ? "Peak " +
                signed(s.high) +
                " LP" +
                (s.high > s.net ? " · gave back " + (s.high - s.net) : "")
              : s.ranked
                ? s.measured + "/" + s.ranked + " LP changes"
                : s.n + " normal";
          return row("run/" + r.id, dateLabel(r.start), note, r.games);
        })
        .join("")}</div></details></div>`;
  }
  function scope(player, crew, state) {
    const key = state.run;
    if (!key) return { games: player.games };
    const all = crew[player.index].games;
    if (key === "checkpoint")
      return {
        label: "Since checkpoint",
        games: marked(player, crew)?.games ?? [],
      };
    if (key === "all") return { label: "All Set 19 games", games: all };
    if (key.startsWith("run/")) {
      const current = runs(all).find((r) =>
        r.games.some((g) => g.mid === key.slice(4)),
      );
      if (current)
        return { label: dateLabel(current.start), games: current.games };
    } else {
      const { pairs, withFriends, without } = splits(player, crew);
      if (key === "friends") return { label: "With squad", games: withFriends };
      if (key === "apart") return { label: "Without squad", games: without };
      const pair = pairs.find((p) => "vs/" + p.other.id === key);
      if (pair)
        return {
          label: "With " + pair.other.id.split("#")[0],
          games: pair.games,
        };
    }
    return { label: "Unavailable", games: [] };
  }
  function summary(games, player) {
    if (!games.length) return "";
    const s = runStats(games, player.lp);
    return `<div class="run-totals"><span>Avg. <b>#${s.avg.toFixed(2)}</b></span><span>Top 4 <b>${s.top}/${s.n}</b></span><span>Wins <b>${s.wins}</b></span>${s.net === null && s.ranked ? "<span>" + s.measured + "/" + s.ranked + " LP readings</span>" : change(s)}</div>`;
  }
  return { panel, scope, summary, badge };
}
