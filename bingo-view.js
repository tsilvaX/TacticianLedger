import { sessionCard, progress, lines, bingoRecords } from "./bingo.js";
import { sessionDate, sessionThrough } from "./sessions.js";
import { signed } from "./league.js";

export function bingoView({
  icon,
  name,
  esc,
  avatar,
  chip,
  openRound,
  setThrough,
  gameMeta,
  openRecord,
}) {
  let selected, sessionKey, current, stop;
  function pause() {
    stop?.();
    stop = null;
  }
  const count = (n, noun) => n + " " + noun + (n === 1 ? "" : "s");
  const faces = (people) =>
    '<span class="stamp-faces">' +
    people
      .slice(0, 3)
      .map((p) => avatar(p))
      .join("") +
    (people.length > 3 ? "<small>+" + (people.length - 3) + "</small>" : "") +
    "</span>";
  function reset() {
    pause();
    selected = null;
    sessionKey = null;
    current = null;
  }
  function cell(tile, i) {
    const done = tile.first != null;
    const label = tile.lines
      ? "Bingo"
      : done
        ? "Checked"
        : tile.away
          ? "One away"
          : "Open";
    const status = done ? "Game " + (tile.first + 1) : label;
    return `<button class="stamp ${tile.lines ? "line" : done ? "marked" : tile.away ? "near" : ""}" data-square="${i}"
      aria-label="${tile.title} · ${status} · ${tile.rule}" aria-controls="squareInfo" title="${tile.rule}">
      <span class="stamp-icon">${icon(tile.icon)}</span><strong>${tile.title}</strong>
      <span class="stamp-tag">${done ? faces(tile.people) + "G" + (tile.first + 1) : tile.away ? "One away" : "Open"}</span>
      ${done ? '<span class="stamp-check">' + icon("check") + "</span>" : ""}
    </button>`;
  }
  function evidence(tile) {
    const status = tile.lines
      ? count(tile.lines, "line")
      : tile.hits.length
        ? "Checked"
        : tile.away
          ? "One away"
          : "Open";
    return `<div class="square-about">
      <div class="bingo-heading">${icon(tile.icon)}<h3>${tile.title}</h3><span>${status}</span></div>
      <p>${tile.rule}</p>
      ${
        tile.hits.length
          ? `<div class="square-hits">${tile.hits
              .map(
                (h) => `<button data-proof="${h.index}">
        <b>G${h.index + 1}</b>${faces(h.people.map((e) => e.player))}
        <span>${h.people.map((e) => name(e.player)).join(" · ")}<sub>${esc(h.detail)}</sub></span>${icon("arrow-up-right")}
      </button>`,
              )
              .join("")}</div>`
          : `<div class="square-missing">${tile.away ? "This square would complete " + count(tile.away, "line") + "." : "No match for this square yet."}</div>`
      }
    </div>`;
  }
  function leaderboard(prefix, step) {
    const currentRound = prefix.rounds.at(-1);
    return `<div class="bingo-standings">
      <div class="bingo-heading">${icon("list-ordered")}<h3>Through game ${step.end}</h3><button data-proof="${step.end - 1}">Recap ${icon("arrow-up-right")}</button></div>
      <div class="bingo-person bingo-key"><span>Player</span><span>G${step.end}</span><span>Avg.</span><span>LP</span><span>Tiles</span></div>
      ${prefix.scores
        .map(({ player, avg, lp, games, places }) => {
          const place = places.at(-1);
          return `<div class="bingo-person"><span>${avatar(player)}<span>${name(player)}<sub>${count(games, "game")}</sub></span></span>
          <span>${place ? `<button data-proof="${step.end - 1}" aria-label="Game ${step.end} · ${name(player)} placed ${place}">${chip(place)}</button>` : "—"}</span>
          <span>${avg.toFixed(2)}</span>
          <span class="${lp > 0 ? "up" : lp < 0 ? "down" : ""}">${lp == null ? "—" : signed(lp)}</span>
          <b>${step.credits.get(player.id) ?? 0}</b></div>`;
        })
        .join("")}
      <div class="bingo-foot">${gameMeta(currentRound.entries[0].game)}</div>
    </div>`;
  }
  function records(groups) {
    const { wins, fastest, fullest, standings } = bingoRecords(groups);
    const best = (r, heading, stat, first) =>
      r
        ? `<button data-night="${r.index}" ${first ? "data-first=" + r.first : ""}><span>${heading}<sub>${sessionDate(r.group)}</sub></span><strong>${stat}</strong>${icon("arrow-up-right")}</button>`
        : "";
    return `<div class="record-layout">
      <div class="record-milestones">
        <div>${wins} of ${count(groups.length, "session")} with a bingo</div>
        ${best(fastest, "Fastest bingo", "Game " + fastest?.first, true)}
        ${best(fullest, "Most squares", fullest.filled + "/16")}
      </div>
      <div>
        <div class="record-person record-key"><span>Player</span><span>Sessions</span><span>Credits</span><span>Best night</span></div>
        ${standings.map((r) => `<button class="record-person" data-night="${r.best.index}" title="Best night · ${sessionDate(r.best.group)}"><span>${avatar(r.player)}${name(r.player)}</span><span>${r.sessions}</span><span>${r.total}</span><strong>${r.best.tiles}${icon("arrow-up-right")}</strong></button>`).join("")}
      </div>
    </div>`;
  }
  function mount(root, session, through, sample, groups) {
    pause();
    if (!root || !session) return;
    if (sessionKey !== session.id) {
      selected = null;
      sessionKey = session.id;
    }
    const card = sessionCard(session);
    const rounds = session.rounds;
    let end = through
      ? rounds.findIndex((r) => r.mid === through) + 1
      : card.total;
    let missing = through && !end;
    if (missing) end = card.total;
    const get = (s) => root.querySelector(s);
    root.innerHTML = `<div class="bingo-top">
       <div><h1>${icon("grid-2x2")}Squad bingo<em>.</em></h1><span>${sample ? "Demo · " : ""}${sessionDate(session)} · ${count(card.total, "shared game")}</span></div>
       <div class="bingo-totals" role="status"></div>
    </div>
    ${missing ? '<div class="bingo-notice">The selected game is missing. Showing the latest available result.</div>' : ""}
    <div class="bingo-controls">
      <div class="bingo-rewind">
        <button data-replay aria-label="Play session" title="Play session" ${card.total === 1 ? "disabled" : ""}>${icon("play")}</button>
        <button data-step="-1" title="Earlier game" aria-label="Earlier game">${icon("chevron-left")}</button>
        <strong></strong>
        <button data-step="1" title="Later game" aria-label="Later game">${icon("chevron-right")}</button>
      </div>
      <input type="range" aria-label="Rewind session" min="1" max="${card.total}" value="${end}" ${card.total < 2 ? "disabled" : ""}>
      <button class="bingo-end" data-last>Latest ${icon("arrow-right")}</button>
    </div>
    <div class="bingo-layout">
      <div class="bingo-left">
        <div class="bingo-grid" role="group" aria-label="Bingo card"></div>
        <div class="bingo-next"></div>
      </div>
      <div class="bingo-right"><div id="squareInfo" class="panel" aria-live="polite"></div><div class="bingo-race panel"></div></div>
    </div>
    <details class="bingo-records panel"><summary>${icon("trophy")}Set 19 bingo records ${icon("chevron-down")}</summary><div></div></details>
    <details class="bingo-rules"><summary>How to play</summary>
      <p>Get four in a row, across, down or diagonally. The first shared lobby sets the layout. Each new shared result checks off squares automatically. Pick a square to see its rule and the recorded boards behind it.</p>
      <p>Everyone who earns a square in its first qualifying lobby gets a tile credit. Streaks use each player’s own games in this session. Missing stats stay unknown. LP includes ranked games only and requires a change for every ranked result through the selected game.</p>
    </details>`;
    const range = get("input"),
      grid = get(".bingo-grid");
    const recordBox = get(".bingo-records");
    recordBox.ontoggle = () => {
      if (recordBox.open && !get(".record-layout"))
        recordBox.lastElementChild.innerHTML = records(groups);
    };
    function inspect() {
      const step = current.step;
      const first =
        step.added.find((t) => t.lines) ??
        step.added[0] ??
        step.near[0] ??
        step.tiles.find((t) => t.hits.length) ??
        step.tiles[0];
      const tile = step.tiles.find((t) => t.id === selected) ?? first;
      for (const [i, btn] of [...grid.children].entries())
        btn.setAttribute("aria-pressed", step.tiles[i] === tile);
      get("#squareInfo").innerHTML = evidence(tile);
    }
    function paint() {
      const step = progress(card, end),
        prefix = sessionThrough(session, end);
      current = { step, prefix };
      const lines = step.completed.length;
      const first = step.completed[0]?.game;
      get(".bingo-totals").innerHTML =
        `<span><b>${step.filled}/16</b>Squares</span><span><b>${lines}</b>${lines === 1 ? "Line" : "Lines"}</span><span><b>${first ? "G" + first : "—"}</b>First bingo</span>`;
      get(".bingo-rewind strong").textContent =
        "Game " + end + " / " + card.total;
      get('[data-step="-1"]').disabled = end === 1;
      get('[data-step="1"]').disabled = end === card.total;
      get("[data-last]").disabled = end === card.total && !missing;
      range.value = end;
      range.setAttribute("aria-valuetext", "Game " + end + " of " + card.total);
      range.style.setProperty(
        "--progress",
        ((end - 1) / (card.total - 1 || 1)) * 100 + "%",
      );
      grid.innerHTML = step.tiles.map(cell).join("");
      get(".bingo-race").innerHTML = leaderboard(prefix, step);
      const near = step.near
        .map(
          (t) =>
            `<button data-need="${step.tiles.indexOf(t)}">${t.title}${t.away > 1 ? " ×" + t.away : ""}</button>`,
        )
        .join("");
      const newLines = step.completed.filter((c) => c.game === end).length;
      const label = (i) =>
        i < 4
          ? "Row " + (i + 1)
          : i < 8
            ? "Col " + (i - 3)
            : i === 8
              ? "Down diagonal"
              : "Up diagonal";
      const won = step.completed
        .map(
          (l) =>
            `<button data-line="${l.index}" aria-pressed="false" title="Completed in game ${l.game}">${label(l.index)} · G${l.game}</button>`,
        )
        .join("");
      get(".bingo-next").innerHTML =
        `<div>${icon("zap")}G${end} · ${count(step.added.length, "new tile")}${newLines ? " · " + count(newLines, "new line") : ""}</div>
      ${near ? "<div>One away " + near + "</div>" : ""}
      ${won ? '<div class="bingo-lines">Lines ' + won + "</div>" : ""}`;
      inspect();
    }
    function rewind(value) {
      const next = Math.min(card.total, Math.max(1, value));
      if (next === end && !missing) return;
      end = next;
      selected = null;
      setThrough(end === card.total ? null : rounds[end - 1].mid);
      missing = false;
      get(".bingo-notice")?.remove();
      paint();
    }
    const play = get("[data-replay]");
    function playback(playing) {
      const title = playing ? "Pause session" : "Play session";
      play.setAttribute("aria-label", title);
      play.title = title;
      play.innerHTML = icon(playing ? "pause" : "play");
    }
    function replay() {
      if (stop) return pause();
      if (end === card.total) rewind(1);
      playback(true);
      function tick() {
        if (
          !root.isConnected ||
          document.hidden ||
          document.querySelector("dialog[open]")
        )
          return pause();
        rewind(end + 1);
        for (const [i, tile] of current.step.tiles.entries()) {
          if (tile.first === end - 1) grid.children[i].classList.add("fresh");
        }
        if (end === card.total) return pause();
        timer = setTimeout(tick, 2600);
      }
      let timer = setTimeout(tick, 2600);
      stop = () => {
        clearTimeout(timer);
        playback(false);
      };
    }
    range.oninput = () => {
      pause();
      rewind(+range.value);
    };
    root.onclick = (e) => {
      const button = e.target.closest("button");
      if (button?.hasAttribute("data-replay")) return replay();
      pause();
      if (!button) return;
      const d = button.dataset;
      if (d.night != null) return openRecord(+d.night, Number(d.first));
      if (d.line != null) {
        const on = button.getAttribute("aria-pressed") !== "true";
        for (const other of root.querySelectorAll("[data-line]"))
          other.setAttribute("aria-pressed", on && other === button);
        for (const [i, cell] of [...grid.children].entries())
          cell.classList.toggle("outside", on && !lines[+d.line].includes(i));
        if (on) {
          const last = lines[+d.line]
            .map((i) => current.step.tiles[i])
            .sort((a, b) => b.first - a.first)[0];
          selected = last.id;
          inspect();
          if (grid.getBoundingClientRect().top < 0)
            grid.scrollIntoView({ block: "nearest" });
        }
        return;
      }
      if (d.proof != null) return openRound(+d.proof);
      if (d.step) return rewind(end + Number(d.step));
      if (d.last != null) return rewind(card.total);
      const index = d.square ?? d.need;
      if (index != null) {
        for (const other of root.querySelectorAll("[data-line]"))
          other.setAttribute("aria-pressed", "false");
        for (const cell of grid.children) cell.classList.remove("outside");
        selected = current.step.tiles[+index].id;
        inspect();
        if (d.need != null) grid.children[index].focus({ preventScroll: true });
        const info = get("#squareInfo"),
          rect = info.getBoundingClientRect();
        if (rect.bottom > innerHeight || rect.top < 0)
          info.scrollIntoView({ block: "nearest" });
      }
    };
    grid.onkeydown = (e) => {
      const moves = { ArrowUp: -4, ArrowDown: 4, ArrowLeft: -1, ArrowRight: 1 };
      if (!Object.hasOwn(moves, e.key)) return;
      e.preventDefault();
      const index =
        Number(e.target.closest("button").dataset.square) + moves[e.key];
      grid.children[index]?.focus();
    };
    paint();
  }
  return { mount, reset, pause, shown: () => current };
}
