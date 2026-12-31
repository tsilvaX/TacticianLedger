import { ladder, lpToday, nick, records, signed, when } from "./league.js";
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

export function makeViews({ avatar, icon, esc, name, dateLabel, chip }) {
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

  function chart(roster, days, hidden) {
    const cutoff = days ? Date.now() - days * 86400000 : 0;
    const series = roster
      .map((p, i) => {
        const points = [];
        for (const { game: g, before, after } of ladder(p)) {
          if (!g.time || when(g) < cutoff) continue;
          if (before) points.push({ time: g.time, ...before });
          if (after) points.push({ time: when(g), ...after });
        }
        return { p, i, points };
      })
      .filter((s) => s.points.length);
    const visible = series.filter((s) => !hidden.has(s.p.id));
    const all = visible.flatMap((s) => s.points);
    if (!series.length)
      return "<p>Rank history will appear after the first tracked ranked game.</p>";
    const low = Math.floor(Math.min(...all.map((p) => p.score)) / 400) * 400;
    const high =
      Math.ceil((Math.max(...all.map((p) => p.score)) + 1) / 400) * 400;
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
    if (all.length)
      for (let n = low; n <= high; n += 400)
        grid.push(
          `<text x="0" y="${y(n) + 4}">${n > 2800 ? "M+" + (n - 2800) : scoreLabel(n)}</text><path d="M93 ${y(n)}H589" stroke="#ffffff20"/>`,
        );
    return `<div class="chart">
      ${
        all.length
          ? `<svg viewBox="0 0 600 210" role="img" aria-label="Tracked rank over time">
       ${grid.join("")}
       ${visible
         .map(
           ({ p, points: a }) => `<g stroke="${hue(p)}" fill="${hue(p)}">
         <polyline points="${a.map((q) => x(q.time) + "," + y(q.score)).join(" ")}" stroke-width="3" stroke-linejoin="round" fill="none"/>
         ${a.map((q, j) => `<circle cx="${x(q.time)}" cy="${y(q.score)}" r="${j === a.length - 1 ? 5 : 3}"><title>${name(p)} · ${dateLabel(q.time)} · ${esc(q.label)}</title></circle>`).join("")}</g>`,
         )
         .join("")}
       <text x="92" y="204">${tick(min)}</text><text text-anchor="end" x="588" y="204">${tick(max)}</text>
      </svg>`
          : "<p>Select a player to show their rank.</p>"
      }
      <div class="legend">${series
        .map(({ p, i, points }) => {
          const change = points.at(-1).score - points[0].score;
          return `<button onclick="toggleSeries(${i})" aria-pressed="${!hidden.has(p.id)}" style="--line:${hue(p)}"><span></span>${name(p)} <strong>${points.length > 1 ? signed(change) + " LP" : "—"}</strong></button>`;
        })
        .join("")}</div></div>`;
  }

  function activity(
    crew,
    events,
    { days, kind, limit, hidden },
    preview = false,
  ) {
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
     ${chart(crew, days, hidden)}
     <sub>Tracked ranked games · Change over the selected period</sub>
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
  return { activity, duel, recordBook, movement, panelHistory, ladderStatus };
}
