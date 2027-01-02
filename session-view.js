import { bingoSummary } from "./bingo.js";
import {
  sessionArchive,
  sessionDate,
  sessionTime,
  gameCount,
  linkable,
} from "./sessions.js";
import { signed } from "./league.js";
import { mascot, resident } from "./residents.js";

export function sessionViews({
  avatar,
  name,
  esc,
  icon,
  chip,
  compName,
  dateLabel,
}) {
  const date = (s) => (s.start ? dateLabel(s.start) : sessionDate(s));
  const faces = (s) =>
    `<span class="stacked-faces">${s.scores
      .slice(0, 4)
      .map((row) => avatar(row.player))
      .join("")}</span>`;
  function peek(s) {
    if (!s) return "";
    const card = bingoSummary(s);
    return `<div class="night-links"><button class="last-session" onclick="go(4)">
      ${faces(s)}<span><strong>Last squad session</strong><sub>${date(s)} · ${gameCount(s.rounds.length)}</sub></span>
      <span class="session-tease">${s.wins} ${s.wins === 1 ? "win" : "wins"} ${icon("chevron-right")}</span>
    </button>
    <button class="bingo-tease" onclick="openBingo()">
       ${icon("grid-2x2")}<span>Squad bingo<sub>${card.filled}/16 squares · ${card.lines} ${card.lines === 1 ? "line" : "lines"}</sub></span>${icon("chevron-right")}
    </button></div>`;
  }

  function heroes(s, rooms) {
    const cast = s.scores.slice(0, 4).map((r) => r.player);
    if (cast.length >= 3) [cast[0], cast[1]] = [cast[1], cast[0]];
    return `<div class="session-cast" style="--n:${cast.length}">
      ${cast.map((p) => `<button onclick="openRoom(${p.index})" aria-label="Visit ${esc(p.id)} room" style="--cast-color:${resident(p.id).color}">${mascot(p.id, false, rooms[p.index].look)}</button>`).join("")}
    </div>`;
  }

  function scoreboard(s) {
    return `<div class="session-board panel">
      <h2>${icon("list-ordered")}Standings</h2>
      <div class="score-grid score-header"><span>Player</span><span>Avg.</span><span>Top 4</span><span>Wins</span><span>LP</span></div>
      ${s.scores
        .map(
          ({
            player: p,
            games,
            avg,
            top,
            wins,
            lp,
            ranked,
            places,
          }) => `<div class="score-block">
        <button class="score-grid" onclick="openRoom(${p.index})">
          <span class="score-person">${avatar(p)}<span>${name(p)}<sub>${gameCount(games)}</sub></span></span>
          <strong>${avg.toFixed(2)}</strong><span>${top}/${games}</span><span>${wins}</span>
          <strong class="${lp > 0 ? "up" : lp < 0 ? "down" : ""}" title="${lp === null && ranked ? "Incomplete rank history" : ranked + " ranked"}">${lp === null ? "—" : signed(lp)}</strong>
        </button>
        <div class="score-run">${places
          .map((place, i) =>
            place
              ? `<button aria-label="${name(p)}, game ${i + 1}, placed ${place}" title="Game ${i + 1}" onclick="openRound(${i})">${chip(place)}</button>`
              : '<span class="place absent" title="Did not play">–</span>',
          )
          .join("")}</div>
      </div>`,
        )
        .join("")}
      <sub class="run-hint">Oldest to newest · Select a placement to see the board</sub>
    </div>`;
  }

  function highlights(s) {
    return `<div class="session-notes panel"><h2>${icon("zap")}Highlights</h2>
      ${s.moments
        .map(
          (m) => `<button onclick="openRound(${m.i})">
        <span class="moment-icon">${icon(m.icon)}</span>
        <span><strong>${m.title}</strong><sub>${esc(m.text)}</sub></span>
        <span class="round-reference">G${m.i + 1} ${icon("chevron-right")}</span>
      </button>`,
        )
        .join("")}
    </div>`;
  }

  function gameLog(s) {
    return `<div class="session-log"><h2>${icon("history")}Shared games</h2>
      <div class="round-list">${s.rounds
        .map(
          (m, i) => `<button class="session-game" onclick="openRound(${i})">
        <span class="round-head"><strong>Game ${i + 1}</strong> ${m.time ? dateLabel(m.time) : ""} ${icon("chevron-right")}</span>
        ${m.entries
          .map(({ game: g, player: p }) => {
            const delta = p.lp.get(g.mid);
            return `<span class="round-person">${chip(g.placement)}${avatar(p)}
            <span>${name(p)}<sub>${esc(compName(g))}</sub></span>
            ${delta == null ? "" : `<strong class="${delta >= 0 ? "up" : "down"}">${signed(delta)} LP</strong>`}
          </span>`;
          })
          .join("")}</button>`,
        )
        .join("")}</div>
    </div>`;
  }

  function page(groups, s, rooms, sample, syncing, bingo) {
    if (!s)
      return `<section><h1>Squad sessions<em>.</em></h1></section><div id="syncBar" class="sources" role="status"></div><p>${syncing ? "Checking shared games…" : groups.length ? "This session is missing from your squad’s history." : "Sessions appear when two or more players share a lobby."}</p>${groups.length ? '<button class="more" onclick="pickSession(0)">Latest session</button>' : ""}`;
    const index = groups.findIndex((g) => g.id === s.id);
    const card = bingoSummary(s);
    const controls = `<div class="session-actions">
      <button class="session-nav" aria-label="Older session" onclick="pickSession(${index + 1})" ${index === groups.length - 1 ? "disabled" : ""}>${icon("chevron-left")}</button>
      <select aria-label="Choose session" onchange="pickSession(+this.value)">${groups.map((g, j) => `<option value="${j}" ${j === index ? "selected" : ""}>${j === 0 ? "Latest · " : ""}${date(g)} · ${gameCount(g.rounds.length)}</option>`).join("")}</select>
      <button class="session-nav" aria-label="Newer session" onclick="pickSession(${index - 1})" ${index === 0 ? "disabled" : ""}>${icon("chevron-right")}</button>
    <div class="session-switch" role="group" aria-label="Session view">
    <button aria-pressed="${!bingo}" onclick="switchBingo(false)">Recap</button>
    <button aria-pressed="${bingo}" onclick="switchBingo(true)">${icon("grid-2x2")}Bingo ${bingo ? "" : "<span>" + card.filled + "/16</span>"}</button>
    </div>
      <div class="session-share"><button class="archive-launch" onclick="browseSessions()">${icon("calendar-search")}Browse</button>
        ${!sample && s.rounds.every(linkable) ? `<button class="session-nav" onclick="copyGameLink('session',this)">${icon("link")}Copy link</button>` : ""}
        <button class="dark" onclick="saveSession()">${icon("image-down")}Save PNG</button>
      </div>
    </div>
`;
    const sync = sample
      ? ""
      : '<div id="syncBar" class="sources" role="status"></div>';
    if (bingo) return controls + sync + '<div id="bingo"></div>';
    return (
      controls +
      `<section class="session-hero">
      <div class="session-info"><label><b></b>${sample ? "Demo · " : ""}Squad session</label>
        <h1>${sessionDate(s)}<em>.</em></h1>
        <span>${sessionTime(s)}</span>
        <div class="session-facts"><span>${icon("users")}${s.scores.length} players</span><span>${icon("layers")}${gameCount(s.rounds.length)}</span><span>${icon("trophy")}${s.wins} ${s.wins === 1 ? "win" : "wins"}</span></div>
      </div>
      ${heroes(s, rooms)}
    </section>
    ${sync}
    <div class="session-layout">${scoreboard(s)}${highlights(s)}</div>
    ${gameLog(s)}
    <div class="session-explain">Shared lobbies within 90 minutes of the previous game with a returning player. Only ranked games count toward LP.</div>`
    );
  }

  function archive(players, groups, state, currentId) {
    const modes = [
      ["all", "All sessions"],
      ["long", "3+ games"],
      ["wins", "Squad wins"],
      ["full", "3+ together"],
      ["bingo", "Completed bingo"],
      ["near", "One away from first bingo"],
    ];
    const ids = [...state.ids];
    const report = sessionArchive(groups, ids, state.mode);
    const people = players.filter((p) =>
      groups.some((g) => g.scores.some((r) => r.player.id === p.id)),
    );
    const rows = report.sessions.slice(0, state.limit);
    const label = (n, word) => n + " " + word + (n === 1 ? "" : "s");
    return `<div class="session-archive">
      <div class="archive-tools">
        <select aria-label="Session type" onchange="browseSessions('mode',this.value)">${modes.map(([value, text]) => `<option value="${value}" ${state.mode === value ? "selected" : ""}>${text}</option>`).join("")}</select>
        <button class="reset-archive" onclick="browseSessions('reset')" ${state.mode === "all" && !ids.length ? "disabled" : ""}>${icon("rotate-ccw")} Reset</button>
      </div>
      <div class="choose-crew" role="group" aria-label="Played in the same lobby">${people.map((p) => `<button aria-pressed="${state.ids.has(p.id)}" title="${esc(p.id)}" data-person="${players.indexOf(p)}" onclick="browseSessions('person',${players.indexOf(p)})">${avatar(p)}${name(p)}</button>`).join("")}</div>
      <div class="archive-totals" role="status">${label(report.sessions.length, "session")} · ${gameCount(report.games)} · ${label(report.wins, "win")}</div>
      ${
        !rows.length
          ? `<div class="history-empty">No sessions match these filters.<button onclick="browseSessions('reset')">Clear filters</button></div>`
          : `<div class="archive-table">
        <div class="archive-grid"><span>Player</span><span>Avg.</span><span>Top 4</span><span>Wins</span><span title="Complete ranked LP change">LP</span></div>
        ${report.standings
          .map(
            (r) => `<div class="archive-grid">
          <span title="${esc(r.player.id)}">${name(r.player)}<sub>${gameCount(r.games)}</sub></span><strong>${r.avg.toFixed(2)}</strong>
          <span>${Math.round((r.top * 100) / r.games)}%</span><span>${r.wins}</span>
          <span class="${r.lp < 0 ? "down" : r.lp > 0 ? "up" : ""}">${r.lp === null ? "—" : signed(r.lp)}</span>
        </div>`,
          )
          .join("")}
      </div>
      <sub>All games in matching sessions. LP requires a result for every ranked game.</sub>
      <div class="past-games">
        ${rows
          .map(
            ({
              group: g,
            }) => `<button data-session="${esc(g.id)}" onclick="openSessionFromList(this)" ${currentId === g.id ? 'aria-current="true"' : ""}>
          ${faces(g)}
          <span><strong>${date(g)}</strong><sub>${g.scores.map((r) => name(r.player)).join(" · ")}</sub></span>
          <span>${gameCount(g.rounds.length)}<sub>${state.mode === "bingo" ? label(bingoSummary(g).lines, "line") : state.mode === "near" ? bingoSummary(g).filled + "/16" : label(g.wins, "win")}</sub></span>${icon("chevron-right")}
        </button>`,
          )
          .join("")}
      </div>
      ${rows.length < report.sessions.length ? `<button class="more" onclick="browseSessions('more')">More sessions ${icon("chevron-down")}</button>` : ""}`
      }
    </div>`;
  }
  return { peek, page, archive };
}
