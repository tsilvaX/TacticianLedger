import { sampleGames } from "./stats.js";

export function placementShape(games) {
  const counts = Array(8).fill(0);
  let sum = 0,
    top = 0;
  for (const g of games) {
    counts[g.placement - 1]++;
    sum += g.placement;
    if (g.placement <= 4) top++;
  }
  return {
    counts,
    n: games.length,
    avg: games.length ? sum / games.length : null,
    top,
    wins: counts[0],
  };
}

// Use the preceding equal-size sample only when both windows are complete.
export function formReport(player, allGames, queue, count) {
  const recent = placementShape(player.games);
  let previous = null;
  if (count > 0 && recent.n === count) {
    const prior = sampleGames(allGames, queue, 2 * count).slice(count);
    if (prior.length === count) previous = placementShape(prior);
  }
  const ranked = player.games.filter((g) => g.queue === 1100);
  const deltas = ranked.map((g) => player.lp?.get(g.mid));
  const lp =
    deltas.length && deltas.every(Number.isFinite)
      ? deltas.reduce((a, b) => a + b, 0)
      : null;
  const isTop = player.games[0]?.placement <= 4;
  const firstChange = player.games.findIndex((g) =>
    isTop ? g.placement > 4 : g.placement <= 4,
  );
  return {
    recent,
    previous,
    isTop,
    streak: firstChange === -1 ? recent.n : firstChange,
    lp,
    ranked: ranked.length,
  };
}
export function duoReport(matches) {
  const left = placementShape(matches.map((m) => m.a));
  const right = placementShape(matches.map((m) => m.b));
  const both = matches.filter(
    (m) => m.a.placement <= 4 && m.b.placement <= 4,
  ).length;
  const neither = matches.filter(
    (m) => m.a.placement > 4 && m.b.placement > 4,
  ).length;
  const ahead = (m) => Math.sign(m.b.placement - m.a.placement);
  const leader = matches.length ? ahead(matches.at(-1)) : 0;
  let streak = 0;
  for (
    let i = matches.length - 1;
    leader && i >= 0 && ahead(matches[i]) === leader;
    i--
  )
    streak++;
  return { left, right, both, neither, leader, streak };
}
export function formViews({ icon, name, avatar, signed, hue }) {
  const pct = (n, total) => Math.round((100 * n) / total) + "%";
  function form(player, allGames, queue, count, index) {
    const report = formReport(player, allGames, queue, count);
    const { recent: r, previous: prev, isTop, streak, lp, ranked } = report;
    const peak = Math.max(...r.counts, 1);
    function metric(label, value, prior, better, filter = "") {
      return `<button onclick="showPlacements(${index},'${filter}')">
        <span>${label}</span><strong>${value}</strong>
        ${prev ? `<small class="${better > 0 ? "up" : better < 0 ? "down" : ""}">${icon(better > 0 ? "trending-up" : better < 0 ? "trending-down" : "minus")}${prior} before</small>` : ""}
      </button>`;
    }
    return `<div class="form-report">
      <div class="form-header"><h3>Placements</h3><span>${r.n} ${r.n === 1 ? "game" : "games"}${prev ? ` · vs. previous ${r.n}` : ""}</span></div>
      <div class="form-summary">
        ${metric("Avg. place", r.avg.toFixed(2), prev?.avg.toFixed(2), (prev?.avg ?? 0) - r.avg)}
        ${metric("Top 4", pct(r.top, r.n), prev && pct(prev.top, prev.n), r.top - prev?.top, "top")}
        ${metric("Wins", r.wins, prev?.wins, r.wins - prev?.wins, "wins")}
      </div>
      <div class="place-chart" role="group" aria-label="Games by placement">
        ${r.counts
          .map((n, i) => {
            const label = `#${i + 1} · ${n} ${n === 1 ? "game" : "games"} · ${pct(n, r.n)}`;
            return `<button onclick="showPlacements(${index},'${i + 1}')" title="${label}" aria-label="${label}" ${n ? "" : "disabled"}>
          <div><span>${n}</span><i style="height:${(n * 70) / peak}%"></i></div><b>#${i + 1}</b></button>`;
          })
          .join("")}
      </div>
      <div class="form-foot"><button onclick="showPlacements(${index},'${isTop ? "top" : "bot"}')">${icon(isTop ? "flame" : "snowflake")}${streak === 1 ? "Last game" : streak + " straight"} · ${isTop ? "Top" : "Bot"} 4</button>
      ${lp === null ? "" : `<span class="${lp < 0 ? "down" : "up"}">${signed(lp)} LP <span>· ${ranked} ranked</span></span>`}</div>
    </div>`;
  }

  function rivalList(players, pairs, a, b) {
    if (players.length < 3 || !pairs.length) return "";
    const sorted = [...pairs].sort((l, r) => r.n - l.n);
    return `<aside class="panel pair-list">
      <div class="form-header"><h3>${icon("swords")}Squad matchups</h3><span>Higher finishes</span></div>
      <div class="pair-scroll">${sorted
        .map((d) => {
          const x = players.indexOf(d.x),
            y = players.indexOf(d.y);
          const selected = (x === a && y === b) || (x === b && y === a);
          const flip = selected && y === a;
          const [left, right, m, n] = flip
            ? [d.y, d.x, d.losses, d.wins]
            : [d.x, d.y, d.wins, d.losses];
          const side = (p) =>
            `<span title="${name(p)}">${avatar(p)}<b>${name(p)}</b></span>`;
          return `<button aria-pressed="${selected}" onclick="choosePair(${flip ? y : x},${flip ? x : y})">
        ${side(left)}<strong><span style="color:${hue(left)}">${m}</span> – <span style="color:${hue(right)}">${n}</span></strong>${side(right)}</button>`;
        })
        .join("")}</div></aside>`;
  }
  function duo(d) {
    const { left, right, both, neither, leader, streak } = duoReport(d.matches);
    if (!d.n) return "";
    const row = (l, label, r) =>
      `<div class="metric"><strong>${l}</strong>${label}<strong>${r}</strong></div>`;
    return `<div class="duo-together">
      ${streak >= 2 ? `<p class="duo-streak">${icon("flame")}${name(leader === 1 ? d.x : d.y)} finished ahead ${streak} games in a row</p>` : ""}
      <div class="together-meter">
        ${[
          [both, "Both top 4"],
          [d.n - both - neither, "Split"],
          [neither, "Both bot 4"],
        ]
          .map(
            ([n, label], i) =>
              `<button onclick="filterPair('${["both", "split", "neither"][i]}')" ${n ? "" : "disabled"}><span>${label}</span><strong>${n}</strong></button>`,
          )
          .join("")}
      </div>
      ${row(left.avg.toFixed(2), "Avg. together", right.avg.toFixed(2))}
      ${row(pct(left.top, d.n), "Top 4 together", pct(right.top, d.n))}
      ${row(left.wins, "Lobby wins", right.wins)}
    </div>`;
  }
  return { form, duo, rivalList };
}
