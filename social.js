import { board } from "./titles.js";
import { lpHistory, lpToday, nick, records, signed, when } from "./league.js";
import { catalog } from "./catalog.js";
import { resident } from "./residents.js";

const hue = (p) => resident(p.id).color;
const avg = (n) => (n == null ? "—" : "#" + n.toFixed(2));
const day = (t) =>
  new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });
const tierLabel = [
  "Iron",
  "Bronze",
  "Silver",
  "Gold",
  "Platinum",
  "Emerald",
  "Diamond",
  "Master",
];
const color = (n) => (n < 0 ? "down" : n > 0 ? "up" : "");
const scoreLabel = (n) =>
  tierLabel[Math.min(7, Math.floor(n / 400))] ?? String(n);
export function crest(rating) {
  const tier = rating?.label.split(" ")[0].toLowerCase();
  if (!tier || !/^[a-z]+$/.test(tier)) return "";
  return `<img class="crest" alt="" src="https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-emblem/emblem-${tier}.png" onerror="this.hidden=true">`;
}

export function makeViews({
  avatar,
  icon,
  esc,
  name,
  dateLabel,
  chip,
  compName,
}) {
  function feed(events, kind, limit, preview = false) {
    const list = events
      .map((e, i) => ({ ...e, i }))
      .filter((e) => kind === "All" || kind === e.kind);
    return `<div class="activity-list">${
      list
        .slice(0, limit)
        .map(
          ({ kind, player, time, text, i }) =>
            `<button class="activity-row" onclick="openStory(${i})">
        ${avatar(player)}
        <span><bdi style="color:${hue(player)}">${name(player)}</bdi> ${esc(text)}
        <sub>${icon(kind === "Titles" ? "crown" : kind === "Streaks" ? "flame" : "swords")} ${kind} · ${time ? dateLabel(time) : "Demo"}</sub></span>
        ${icon("chevron-right")}</button>`,
        )
        .join("") || "<p>No recent events in this category.</p>"
    }
      ${list.length > limit && !preview ? '<button class="more" onclick="moreStories()">Show more ' + icon("chevron-down") + "</button>" : ""}</div>`;
  }

  function mountChart(root, crew, options, open) {
    if (!root) return;
    const { days, hidden } = options;
    const { series, visible, peak, gain, loss } = lpHistory(crew, days, hidden);
    const legend = `<div class="legend">${series
      .map(({ player, index, rows, change, measured, total }) => {
        const first = rows[0].points[0],
          last = rows.at(-1).points.at(-1);
        const hint = `${dateLabel(first.time)} · ${first.rating.label} → ${dateLabel(last.time)} · ${last.rating.label}`;
        return `<button type="button" data-line="${index}" aria-pressed="${!hidden.has(player.id)}" style="--line:${hue(player)}" title="${esc(hint)}"><span></span>${name(player)} <strong>${change == null ? "—" : signed(change) + " LP"}</strong><small aria-label="${measured} of ${total} games measured">${measured}/${total}</small></button>`;
      })
      .join("")}</div>`;
    function render(content) {
      root.innerHTML = content + legend;
      root.querySelectorAll("[data-line]").forEach((button) => {
        button.onclick = () => {
          const key = crew[button.dataset.line].id;
          if (hidden.has(key)) hidden.delete(key);
          else hidden.add(key);
          mountChart(root, crew, options, open);
          root
            .querySelector(`[data-line="${button.dataset.line}"]`)
            ?.focus({ preventScroll: true });
        };
      });
    }
    if (!visible.length) {
      render(
        series.length
          ? "<p>Select a player to show their rank.</p>"
          : "<p>No rank readings in this period.</p>",
      );
      return;
    }
    const all = visible.flatMap((row) => row.points);
    const scores = all.map((point) => point.rating.score);
    const low = Math.floor(Math.min(...scores) / 400) * 400;
    const high = Math.ceil((Math.max(...scores) + 1) / 400) * 400;
    const min = Math.min(...all.map((p) => p.time)),
      max = Math.max(...all.map((p) => p.time));
    const x = (t) =>
      +(96 + (490 * (t - min)) / Math.max(1, max - min)).toFixed(1);
    const y = (n) => +(174 - (150 * (n - low)) / (high - low)).toFixed(1);
    const tick = (t) =>
      days === 1
        ? new Date(t).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          })
        : day(t);
    const grid = [];
    const step = 400 * Math.max(1, Math.ceil((high - low) / 2400));
    for (let n = low; n <= high; n += step)
      grid.push(
        `<text x="0" y="${y(n) + 4}">${n > 2800 ? "M+" + (n - 2800) : scoreLabel(n)}</text><path d="M93 ${y(n)}H589" stroke="#ffffff20"/>`,
      );
    const coords = (point) => x(point.time) + "," + y(point.rating.score);
    const lines = series
      .filter((s) => !hidden.has(s.player.id))
      .map(({ player, rows }) => {
        const solid = [],
          gaps = [],
          dots = [];
        let prior;
        for (const { points, gap } of rows) {
          if (gap) gaps.push("M" + coords(prior) + "L" + coords(points[0]));
          solid.push(
            (gap || !prior ? "M" : "L") + points.map(coords).join("L"),
          );
          prior = points.at(-1);
          dots.push(
            `<circle cx="${x(prior.time)}" cy="${y(prior.rating.score)}" r="3.5"/>`,
          );
        }
        return `<g stroke="${hue(player)}" fill="${hue(player)}">
        <path d="${solid.join("")}" stroke-linejoin="round" stroke-width="3" fill="none"/>
        <path d="${gaps.join("")}" stroke-dasharray="5 6" fill="none" stroke-width="2" opacity=".6"/>
        ${dots.join("")}</g>`;
      })
      .join("");
    const jumps = [
      [
        "Peak",
        peak.row,
        peak.point,
        String(peak.point.rating.label ?? peak.point.rating.score).split(
          " · ",
        )[0],
      ],
      ["Best", gain, gain?.points.at(-1), gain && signed(gain.delta) + " LP"],
      ["Worst", loss, loss?.points.at(-1), loss && signed(loss.delta) + " LP"],
    ].filter(([, row]) => row);
    render(`<svg viewBox="0 0 600 210" tabindex="0" role="slider" aria-label="Ranked game" aria-description="Select or drag to inspect a point. Use the arrow keys to move between games and Enter to open a recap. Dashed lines mark gaps." aria-valuemin="1" aria-valuemax="${visible.length}">
       ${grid.join("")}${lines}
       <text x="92" y="204">${tick(min)}</text>${max !== min ? `<text text-anchor="end" x="588" y="204">${tick(max)}</text>` : ""}
       <path class="lp-cross" stroke="white" stroke-dasharray="3 5" opacity=".6"/>
       <circle class="lp-cursor" r="7" stroke="white" stroke-width="2.5"/>
      </svg>
      <div class="lp-review">
        <button aria-label="Earlier ranked game">${icon("chevron-left")}</button>
        <button class="lp-game"></button>
        <button aria-label="Later ranked game">${icon("chevron-right")}</button>
      </div>
      <div class="lp-jumps">${jumps.map(([title, row, , text], i) => `<button data-jump="${i}" title="${name(row.player)} · ${title} · ${dateLabel(when(row.game))}">${title} <b style="color:${hue(row.player)}">${esc(text)}</b></button>`).join("")}</div>`);
    root.insertAdjacentHTML(
      "beforeend",
      "<sub>LP between first and last readings · Games measured / ranked games</sub>",
    );
    lucide.createIcons({ root });
    const plot = root.querySelector("svg[role=slider]");
    const cursor = plot.querySelector(".lp-cursor");
    const cross = plot.querySelector(".lp-cross");
    const [prev, review, next] = root.querySelectorAll(".lp-review button");
    let index, selected;
    function pick(i, point = visible[i]?.points.at(-1), remember = true) {
      const row = visible[i];
      if (!row || point === selected) return;
      index = i;
      selected = point;
      if (remember)
        options.selection = { id: row.player.id, mid: row.game.mid };
      const { player, game, delta, before, after } = row;
      const change = delta === null ? "LP —" : signed(delta) + " LP";
      const label = `${nick(player)}, #${game.placement}, ${dateLabel(when(game))}, ${change}`;
      plot.setAttribute("aria-valuenow", i + 1);
      plot.setAttribute("aria-valuetext", label);
      cursor.setAttribute("cx", x(point.time));
      cursor.setAttribute("cy", y(point.rating.score));
      cursor.setAttribute("fill", hue(player));
      cross.setAttribute("d", `M${x(point.time)} 20V180`);
      prev.disabled = i === 0;
      next.disabled = i === visible.length - 1;
      review.dataset.mid = game.mid;
      review.title = `Open match · ${before?.label ?? "—"} → ${after?.label ?? "—"}`;
      review.setAttribute("aria-label", "Open match for " + label);
      review.innerHTML = `${chip(game.placement)}
        <span class="lp-player"><b style="color:${hue(player)}">${name(player)}</b><span class="lp-comp">${esc(compName(board(game)))}</span><sub>${dateLabel(when(game))}</sub></span>
        <span class="lp-result"><b class="${color(delta)}">${change}</b><sub>${!after || point !== row.points.at(-1) ? "Start · " : ""}${esc(point.rating.label)}</sub></span>`;
      root
        .querySelectorAll("[data-jump]")
        .forEach((b) =>
          b.classList.toggle("picked", jumps[b.dataset.jump][2] === point),
        );
    }
    review.onclick = () => open(visible[index].game.mid);
    prev.onclick = () => pick(index - 1);
    next.onclick = () => pick(index + 1);
    root.querySelectorAll("[data-jump]").forEach((b) => {
      const [, row, point] = jumps[b.dataset.jump];
      b.onclick = () => pick(visible.indexOf(row), point);
    });
    plot.onkeydown = (e) => {
      const step = {
        ArrowLeft: index - 1,
        ArrowRight: index + 1,
        ArrowDown: index - 1,
        ArrowUp: index + 1,
        Home: 0,
        End: visible.length - 1,
      };
      if (e.key === "Enter" || e.key === " ") review.click();
      else if (Object.hasOwn(step, e.key)) pick(step[e.key]);
      else return;
      e.preventDefault();
    };
    function nearest(e) {
      const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        plot.getScreenCTM().inverse(),
      );
      let closest = Infinity,
        pos = 0;
      for (let i = 0; i < visible.length; i++) {
        const point = visible[i].points.at(-1);
        const d =
          (x(point.time) - at.x) ** 2 + (y(point.rating.score) - at.y) ** 2;
        if (d <= closest) {
          closest = d;
          pos = i;
        }
      }
      pick(pos);
    }
    plot.onpointerdown = (e) => {
      if (e.button !== 0) return;
      plot.setPointerCapture(e.pointerId);
      nearest(e);
    };
    plot.onpointermove = (e) => {
      if (e.buttons === 1 && plot.hasPointerCapture(e.pointerId)) nearest(e);
    };
    const saved = visible.findIndex(
      (r) =>
        r.player.id === options.selection?.id &&
        r.game.mid === options.selection.mid,
    );
    pick(saved === -1 ? visible.length - 1 : saved, undefined, false);
  }

  function activity(events, { days, kind, limit }, preview = false) {
    return `<div class="activity-grid ${preview ? "preview" : ""}">
     <div class="card feed"><div class="section-heading"><h2>${icon("activity")} Squad activity</h2>
     ${preview ? "" : '<select aria-label="Activity type" onchange="storyFilter(this.value)">' + ["All", "Results", "Streaks", "Titles"].map((k) => `<option ${k === kind ? "selected" : ""}>${k}</option>`).join("") + "</select>"}</div>
     ${feed(events, preview ? "All" : kind, preview ? 3 : limit, preview)}
     ${preview ? '<button class="more" onclick="go(3);window.scrollTo(0,0)">All activity ' + icon("arrow-right") + "</button>" : ""}</div>
     <div class="card trends"><div class="section-heading"><h2>${icon("trending-up")} LP history</h2>
     <select aria-label="LP chart period" onchange="chartPeriod(+this.value)">${[
       [1, "24 hours"],
       [7, "7 days"],
       [0, "Set 19"],
     ]
       .map(
         ([n, t]) =>
           `<option value="${n}" ${days === n ? "selected" : ""}>${t}</option>`,
       )
       .join("")}</select></div>
     <div class="chart"></div>
     <button class="more" onclick="podiumHistory(0)">Podium history ${icon("arrow-right")}</button></div></div>`;
  }

  function movement(p, place, prev, i) {
    const was = prev?.podiums[i].findIndex((q) => q.id === p.id) ?? -1;
    const diff = was - place;
    return was < 0 || !diff
      ? ""
      : `<span class="movement ${color(diff)}" title="Previously #${was + 1}">${diff > 0 ? "↑" : "↓"}${Math.abs(diff)}</span>`;
  }
  function panelHistory(timeline, index, labels) {
    return `<div class="segmented history-nav">${labels.map(([, name], i) => `<button class="${i === index ? "active" : ""}" onclick="podiumHistory(${i})">${name}</button>`).join("")}</div>
     <div class="pod-log">${
       timeline
         .filter((t) => t.podiums[index].length)
         .map(
           ({
             time,
             podiums,
           }) => `<div><h3>${time ? dateLabel(time) : "Demo"}</h3>
       <div class="history-three">${podiums[index]
         .map(
           (p, j) => `<button onclick="openRoom(${p.index})">
       <strong>#${j + 1}</strong>${avatar(p)}<span>${name(p)}<sub>${esc(p.label)}</sub></span></button>`,
         )
         .join("")}</div></div>`,
         )
         .join("") || "No earlier results available."
     }</div>`;
  }
  function ladderStatus(p) {
    const n = lpToday(p);
    return p.rating
      ? `<span class="today ${color(n)}">${n === null ? "—" : signed(n) + " LP today"}</span>`
      : "";
  }

  function duel(d, profiles, together) {
    const { x, y, matches, n } = d;
    const clashes = matches.filter((m) => m.contested.length);
    const units = [
      ...new Set(
        clashes.flatMap((c) =>
          c.contested.map((id) => catalog.champions[id].name),
        ),
      ),
    ];
    const sides = [x, y].map((p) => profiles.find((s) => s.p === p));
    const chart = n
      ? `<div class="duel-run">${matches
          .slice(-30)
          .map((m) => {
            const leader = m.a.placement < m.b.placement ? x : y;
            const label = `${name(x)} #${m.a.placement} · ${name(y)} #${m.b.placement} · ${m.wins}–${m.losses} overall`;
            return `<button style="--side:${hue(leader)}" onclick="sharedBoard(${matches.indexOf(m)})" title="${label}" aria-label="Open match · ${label}">
      ${n <= 12 ? `<b>${m.a.placement} · ${m.b.placement}</b>` : ""}<span style="height:${15 + 9 * Math.abs(m.a.placement - m.b.placement)}%"></span></button>`;
          })
          .join("")}</div>
    <div class="caption">Placement gap · Oldest to newest${n > 30 ? " · Last 30" : ""}</div>`
      : "";
    return `<div class="duel-breakdown">
    <div class="rivals">${sides.map(({ p }) => `<strong style="color:${hue(p)}">${name(p)}</strong>`).join("")}</div>
    ${chart}
    ${together}
    <div class="metric"><strong>${avg(sides[0].group)}</strong>Avg. with any friend<strong>${avg(sides[1].group)}</strong></div>
    <div class="metric"><strong>${avg(sides[0].solo)}</strong>Avg. without squad<strong>${avg(sides[1].solo)}</strong></div>
    ${
      n
        ? `<div class="metric"><strong>${clashes.filter((c) => c.a.placement < c.b.placement).length}</strong>Ahead on a contested unit<strong>${clashes.filter((c) => c.b.placement < c.a.placement).length}</strong></div>
      ${units.length ? `<p>${clashes.length} contested · ${esc(units.slice(0, 9).join(", "))}</p>` : ""}`
        : ""
    }</div>`;
  }
  function recordBook(data, players) {
    return `<div class="caption rules">Selected games · Sessions split after 90 minutes off. Shared lobbies use the selected squad.</div>
    <div class="grid records">${records(data)
      .map(
        ({ title, rule, player, other, detail }) => `<div class="card">
    <h2>${title}</h2><div>${rule}</div>
    ${
      player
        ? `<button onclick="profile(${players.indexOf(player)},2)">${avatar(player)}${name(player)}</button>
    ${other ? `<button onclick="profile(${players.indexOf(other)},2)">${avatar(other)}${name(other)}</button>` : ""}
    <strong>${esc(detail)}</strong>`
        : "<sub>Unclaimed</sub>"
    }</div>`,
      )
      .join("")}</div>`;
  }
  return {
    mountChart,
    activity,
    duel,
    recordBook,
    movement,
    panelHistory,
    ladderStatus,
  };
}
