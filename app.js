import { catalog } from "./catalog.js";
import { assignTitles, championId } from "./titles.js";
import {
  demo,
  stats,
  awards,
  squad,
  versus,
  seedRoster,
  sharedGames,
  receipt,
} from "./stats.js";
const $ = (s) => document.querySelector(s),
  dialog = $("dialog"),
  icons = () => lucide.createIcons(),
  icon = (n) => '<i data-lucide="' + n + '"></i>';
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const colors = [
  "#ffce56",
  "#ffadc9",
  "#bca4ff",
  "#89dfce",
  "#ffa878",
  "#9acbff",
];
if (localStorage.rosterVersion !== "1" && localStorage.ledger)
  localStorage.preSquadLedger = localStorage.ledger;
const roster = seedRoster(
  JSON.parse(localStorage.ledger || "[]"),
  localStorage.rosterVersion === "1",
);
const snapshot = await fetch("/snapshot.json").then((r) => r.json());
for (const p of roster) {
  if (!p.games.every((g) => g.set === 19)) {
    localStorage["previous-" + p.id] = JSON.stringify(p.games);
    p.games = p.games.filter((g) => g.set === 19);
  }
  const initial = snapshot.players[p.id];
  if (
    p.region === "americas" &&
    initial?.length &&
    (!p.games.length ||
      (p.source === "OP.GG" && initial[0].time > p.games[0].time))
  ) {
    p.games = initial;
    p.source = "OP.GG";
    p.synced = snapshot.asOf;
  }
}
localStorage.ledger = JSON.stringify(roster);
localStorage.rosterVersion = "1";
const pins = JSON.parse(localStorage.titles || "{}");
let sample = false,
  titleView = "Exclusive",
  receiptOffset = 0,
  page = 0,
  count = 20,
  queue = 0,
  sort = "avg",
  direction = 1,
  players,
  winners,
  a = 0,
  b = 1;

const name = (p) => esc(p.id.split("#")[0]);
function avatar(p) {
  const i = p.index % 6;
  return `<svg class="face" viewBox="0 0 48 48" style="background:${colors[i]}"><g stroke="#211e29" stroke-width="2.3" stroke-linecap="round" fill="white"><path d="${["M19 19Q7 -2 27 14Q44 2 31 19", "M12 22Q2 -9 20 19M27 19Q41 -9 36 24", "M8 24L7 7 22 16M26 16L42 7 40 26", "M11 24Q-1 5 21 16M26 16Q48 5 36 26", "M14 17L10 5 23 13 34 5 32 18", "M9 25Q0 8 22 17M26 17Q45 8 39 25"][i]}"/><path fill="${i === 2 ? "#797098" : i === 3 ? "#8ae07b" : "#fffdf5"}" d="M4 48Q2 15 24 15Q46 15 44 48"/><path d="M16 27v3M32 27v3" stroke-width="4"/><path d="${i % 2 ? "M20 36q4 -4 8 0" : "M20 34q4 5 8 0"}" fill="none"/><path stroke="#ff9086" stroke-width="3" d="M10 34h4M34 34h4"/></g></svg>`;
}
const chip = (r) => '<span class="place r' + r + '">' + r + "</span>";
const tint = {
  Comp: "#bca4ff",
  Style: "#89dfce",
  Unit: "#ffadc9",
  Trait: "#9acbff",
};
function tag(t) {
  const color = t.exclusive ? "#ffda74" : tint[t.kind];
  return `<small title="${esc(t.rule)} · ${esc(t.detail)}" class="${t.exclusive ? "rare" : ""}" style="--tag:${color}">${icon(t.exclusive ? "crown" : t.icon)}${esc(t.name)}</small>`;
}
function titleStack(p) {
  const picks = [
    p.titles.find((t) => t.key === pins[p.id]),
    p.titles.find((t) => t.exclusive),
    p.titles.find((t) => t.kind === "Comp"),
    p.titles.find((t) => t.kind === "Unit"),
    ...p.titles,
  ];
  const shown = [...new Set(picks.filter(Boolean))].slice(0, 3);
  return (
    shown.map(tag).join("") +
    (p.titles.length > 3
      ? '<span class="extra">+' + (p.titles.length - 3) + "</span>"
      : shown.length
        ? ""
        : "—")
  );
}
const fmt = (p, i) =>
  p.values[i] == null
    ? "—"
    : i >= 10 || [0, 3, 6, 8, 9].includes(i)
      ? Math.round(p.values[i] * 100) + "%"
      : Number(p.values[i].toFixed(2));
const tabs = ["Leaderboard", "Head to head", "Awards"];
const options = (arr, current) =>
  arr
    .map(
      ([value, label]) =>
        '<option value="' +
        value +
        '" ' +
        (current == value ? "selected" : "") +
        ">" +
        label +
        "</option>",
    )
    .join("");
function draw() {
  const selected = [players?.[a]?.id, players?.[b]?.id];
  receiptOffset = 0;
  players = (sample ? demo() : roster)
    .map((p, index) =>
      stats({
        ...p,
        index,
        games: p.games
          .filter((g) => !queue || g.queue === queue)
          .slice(0, count),
      }),
    )
    .filter((p) => p.n)
    .sort((x, y) => x.avg - y.avg);
  winners = assignTitles(players, awards);
  const pairIndexes = selected.map((id) =>
    players.findIndex((p) => p.id === id),
  );
  [a, b] = pairIndexes.every((i) => i >= 0) ? pairIndexes : [0, 1];
  if (page === 1 && a === b) b = 1;
  $("nav").innerHTML = tabs
    .map(
      (t, i) =>
        '<button class="' +
        (page === i ? "active" : "") +
        '" onclick="go(' +
        i +
        ')">' +
        icon(["trophy", "swords", "award"][i]) +
        t +
        "</button>",
    )
    .join("");
  $("main").innerHTML =
    `<section><div><label><b></b>${sample ? "Demo · " : ""}Set 19 &nbsp; / &nbsp; ${sample ? squad.length : roster.length} players</label><h1>${["Squad standings", "Rivalries", "Hall of fame"][page]}<em>.</em></h1></div><img src="/king.svg" alt=""></section>
<article><h2>${icon(["trophy", "swords", "award"][page])}${tabs[page]}</h2><select aria-label="Queue" id="queue">${options(
      [
        [0, "All queues"],
        [1100, "Ranked"],
        [1090, "Normal"],
      ],
      queue,
    )}</select><select aria-label="Game count" id="count">${options(
      [5, 10, 20].map((v) => [v, "Last " + v + " games"]),
      count,
    )}</select></article>
<div id="body"></div>`;
  $("#queue").onchange = (e) => {
    queue = +e.target.value;
    a = 0;
    b = 1;
    draw();
  };
  $("#count").onchange = (e) => {
    count = +e.target.value;
    draw();
  };
  $("#body").innerHTML =
    !players.length && page !== 0
      ? "No matches here yet. Check the queue or open Manage squad to add games."
      : page === 0
        ? table()
        : page === 1
          ? compare()
          : awardsView();
  if (players.length && page !== 2) {
    $("#body").insertAdjacentHTML("beforeend", '<div id="receipts"></div>');
    showReceipts();
  }
  icons();
}
function table() {
  const rows = players
    .slice()
    .sort(
      (x, y) =>
        direction *
        ((sort === "avg" ? x.avg : x.values[sort]) -
          (sort === "avg" ? y.avg : y.values[sort])),
    );
  const head = (t, k) =>
    "<button onclick=\"order('" +
    k +
    "')\">" +
    "<span>" +
    t +
    "</span>" +
    icon(
      sort == k
        ? direction === 1
          ? "arrow-down"
          : "arrow-up"
        : "chevrons-up-down",
    ) +
    "</button>";
  return `<div class="panel"><div class="row heading"><span>#</span><span>Tactician</span><span>Titles</span>${head("Avg.<span class=long> place</span>", "avg")}${head("Top 4", 9)}${head("Win %", 0)}<span>Last 5</span><span></span></div>${rows
    .map(
      (p, i) =>
        `<button class="row player" onclick="profile(${players.indexOf(p)})"><span class="rank">${i + 1}</span><div class="who">${avatar(p)}<div>${name(p)}<sub>#${esc(p.id.split("#")[1])} · ${p.n} games</sub></div></div><div class="stack">${titleStack(p)}</div><strong>${p.avg.toFixed(2)}</strong><span>${fmt(p, 9)}</span><span>${fmt(p, 0)}</span><div class="places">${p.games
          .slice(0, 5)
          .map((g) => chip(g.placement))
          .join("")}</div>${icon("chevron-right")}</button>`,
    )
    .join(
      "",
    )}${sample ? "" : roster.map((p, index) => (players.some((x) => x.id === p.id) ? "" : `<button class="row player waiting" onclick="manage()"><span class="rank">–</span><div class="who">${avatar({ index })}<div>${name(p)}<sub>#${esc(p.id.split("#")[1])} · 0 games</sub></div></div><span class="empty">${p.games.length ? "No games in this queue" : "No Set 19 games yet"}</span>${icon("chevron-right")}</button>`)).join("")}</div>
${sample ? "" : sourceNote()}`;
}
function sourceNote() {
  const latest = Math.max(
    ...players.flatMap((p) => p.games.map((g) => g.time)),
  );
  const src = [...new Set(players.map((p) => p.source || "Import"))].join(
    " · ",
  );
  return `<div class="sources"><span>${esc(src)}${Number.isFinite(latest) ? " · Latest game " + new Date(latest).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : ""}</span><button onclick="manage()">${icon("refresh-cw")} Sync</button></div>`;
}
function awardsView() {
  const exclusive = titleView === "Exclusive";
  const list = exclusive ? winners.exclusive : winners.shared;
  return `<div class="segmented">${["Exclusive", "Shared", "Set 19 builds"].map((t) => `<button class="${t === titleView ? "active" : ""}" onclick="viewAwards('${t}')">${t}</button>`).join("")}</div>
 ${
   titleView === "Set 19 builds"
     ? buildLibrary()
     : `<div class="caption rules">${exclusive ? "One holder per title · 3+ games · Ties go to the latest qualifying game, then Riot ID." : "Everyone who meets the rule qualifies · 3+ games · Showing earned titles."}</div>
 <div class="grid">${
   list
     .map(
       (
         t,
       ) => `<div class="card titleCard" style="--accent:${t.exclusive ? "#ffda74" : tint[t.kind]}">
 <div class="badgeLabel">${icon(t.icon)}${t.exclusive ? "Exclusive" : t.kind}</div><h2>${esc(t.name)}</h2>${esc(t.rule)}<hr>
 ${t.holders.map((p) => `<button onclick="profile(${players.indexOf(p)})">${avatar(p)}${name(p)}<span>${esc(p.titles.find((x) => x.key === t.key).detail)}</span></button>`).join("") || "Unclaimed"}</div>`,
     )
     .join("") || "No shared titles earned yet."
 }</div>`
 }
 `;
}
function viewAwards(t) {
  titleView = t;
  $("#body").innerHTML = awardsView();
  icons();
}
function portrait(id, tier) {
  const c = catalog.champions[id];
  if (!c) return "";
  return `<span class="portrait" title="${esc(c.name)} · ${c.cost}g"><img loading="lazy" alt="${esc(c.name)}" src="https://ddragon.leagueoflegends.com/cdn/${catalog.patch}/img/tft-champion/${encodeURIComponent(c.icon)}">${tier ? "<span>" + "★".repeat(Math.min(4, Math.max(0, tier))) + "</span>" : ""}</span>`;
}
function guide(c) {
  return `<a target="_blank" rel="noopener noreferrer" href="https://tftacademy.com/tierlist/comps/${encodeURIComponent(c.slug)}">${esc(c.name)} ${icon("arrow-up-right")}</a>`;
}
function buildLibrary() {
  return `<div class="caption rules"><a href="https://tftacademy.com/tierlist/comps" target="_blank" rel="noopener">TFT Academy · Patch ${catalog.version}</a><input type="search" id="find" aria-label="Search builds" placeholder="Champion or build" oninput="filterBuilds(this.value)"></div><div id="library" class="grid">${buildCards("")}</div>`;
}
function buildCards(query) {
  const clean = (str) => str.toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    catalog.comps
      .filter((c) =>
        clean(
          [
            c.name,
            c.style,
            ...c.units.map((id) => catalog.champions[id].name),
          ].join(" "),
        ).includes(clean(query)),
      )
      .map((c) => {
        const hits = players.flatMap((p) =>
          p.builds.filter((t) => t.key === c).map((t) => [p, t.count]),
        );
        return `<div class="card build"><div class="caption">${esc(c.tier)} tier · ${esc(c.style)}</div><h3>${guide(c)}</h3><div class="board">${c.units.map((id) => portrait(id)).join("")}</div>${hits.map(([p, n]) => `<button onclick="profile(${players.indexOf(p)},1)">${name(p)} × ${n}</button>`).join("")}</div>`;
      })
      .join("") || "No matching builds."
  );
}
function filterBuilds(value) {
  $("#library").innerHTML = buildCards(value);
  icons();
}
function compare() {
  if (players.length < 2)
    return "Add a second player with games in this queue to compare.";
  if (!players[a] || !players[b]) {
    a = 0;
    b = 1;
  }
  const x = players[a],
    y = players[b],
    score = versus(x, y);
  const side = (k, other) =>
    avatar(players[k]) +
    '<select aria-label="Choose opponent ' +
    k +
    '" onchange="pair(' +
    k +
    ',this.value)">' +
    options(
      players.map((p, i) => [i, esc(p.id)]).filter(([i]) => i !== other),
      k,
    ) +
    "</select>";
  return `<div class="panel duel"><article>${side(a, b)}<button class="switch" aria-label="Swap players" onclick="swap()">${icon("arrow-left-right")}</button>${side(b, a)}</article><h2>${score[0] + score[1] ? score.join(" — ") : "No shared games"}</h2><div class="caption">Times placed higher in shared games</div><hr><div class="caption">All selected games</div>${metrics(x, y)}</div>`;
}
function metrics(x, y) {
  return [
    ["Avg. placement", (p) => p.avg.toFixed(2)],
    ["Best top-four streak", (p) => p.best],
    ["Reroll boards", (p) => Math.round((p.reroll / p.n) * 100) + "%"],
    ["Distinct build matches", (p) => p.builds.length],
    ["Earned titles", (p) => p.titles.length],
    ...[
      "Win rate",
      "Gold left",
      "Player damage",
      "Eighth rate",
      "Three-stars",
      "Knockouts",
      "Second rate",
      "Level",
      "Fifth rate",
      "Top four",
      "Bot 4 with 30+ gold",
      "Top 4, zero KOs",
      "Bot 4 with a 3★",
      "Bot 4, 60+ damage",
      "Win with 0 gold",
    ].map((t, i) => [t, (p) => fmt(p, i)]),
  ]
    .filter(([, f]) => f(x) !== "—" || (y && f(y) !== "—"))
    .map(
      ([t, f]) =>
        '<div class="metric"><strong>' +
        f(x) +
        "</strong>" +
        t +
        (y ? "<strong>" + f(y) + "</strong>" : "") +
        "</div>",
    )
    .join("");
}
function modal(title, html) {
  dialog.innerHTML =
    "<article><h2>" +
    title +
    '</h2><button aria-label="Close" onclick="document.querySelector(\'dialog\').close()">' +
    icon("x") +
    "</button></article>" +
    html;
  dialog.showModal();
  dialog.scrollTop = 0;
  icons();
}
function profile(i, tab = 0) {
  const p = players[i];
  modal(
    esc(p.id),
    `
  <div class="caption">${sample ? "Demo" : esc(p.source || "Import")} · ${p.n} games
  ${players.length > 1 ? `<button class="dark" onclick="challenge(${i})">${icon("swords")}Compare</button>` : ""}</div>
  <div class="segmented">${["Titles · " + p.titles.length, "Boards", "Stats", "History"].map((name, j) => `<button class="${tab === j ? "active" : ""}" onclick="profile(${i},${j})">${name}</button>`).join("")}</div>
  ${[() => titleList(p, i), () => boards(p), () => metrics(p), () => historyView(p)][tab]()}`,
  );
}
function titleList(p, i) {
  if (p.n < 3) return "Play three games to unlock titles.";
  if (!p.titles.length) return "No titles in these games.";
  return ["Exclusive", "Shared"]
    .map((name, k) => {
      const group = p.titles
        .map((t, j) => ({ t, j }))
        .filter(({ t }) => t.exclusive === !k);
      if (!group.length) return "";
      return `<h3>${name} · ${group.length}</h3>${group
        .map(
          ({
            t,
            j,
          }) => `<button class="earned" aria-pressed="${pins[p.id] === t.key}" onclick="pin(${i},${j})">
 <div>${tag(t)}<div>${esc(t.rule)}</div></div><strong>${esc(t.detail)}</strong>${icon(pins[p.id] === t.key ? "pin-off" : "pin")}</button>`,
        )
        .join("")}`;
    })
    .join("");
}
function pin(i, j) {
  const p = players[i],
    key = p.titles[j].key;
  if (pins[p.id] === key) delete pins[p.id];
  else pins[p.id] = key;
  localStorage.titles = JSON.stringify(pins);
  const scroll = dialog.scrollTop;
  draw();
  profile(players.findIndex((x) => x.id === p.id));
  dialog.scrollTop = scroll;
}
function boards(p) {
  function list(rows, render) {
    return (
      rows
        .slice(0, 8)
        .map(
          (r) =>
            `<div class="boardRow">${render(r.key)}<span>${r.count}×</span><strong>#${r.avg.toFixed(2)}</strong></div>`,
        )
        .join("") || "No matches"
    );
  }
  return `<h3>Estimated builds</h3><div class="caption">TFT Academy · ${catalog.version} · Games / avg. place</div>
  ${list(p.builds, (c) => `<div>${guide(c)}<sub>${esc(c.style)}</sub></div>`)}
  <h3>Most built</h3>${list(p.units, (id) => `<div>${portrait(id)}${esc(catalog.champions[id].name)}</div>`)}
  <h3>3★ rerolls</h3>${list(p.rolls, (id) => `<div>${portrait(id)}${esc(catalog.champions[id].name)}</div>`)}
  <h3>Traits · 3+ units</h3>${list(p.traits, esc)}
  <details><summary>How boards are scored</summary><p>Builds are estimates based on final units and itemized carries. Reroll counts two low-cost three-stars, one with at least two items, or an itemized reroll guide carry. Riot doesn’t report shop clicks.</p></details>`;
}
function historyView(p) {
  return p.games
    .map(
      (
        g,
      ) => `<details class="game"><summary>${chip(g.placement)} ${g.comp ? esc(g.comp.name) : "Flex"} · Lv ${g.level} · ${g.gold_left}g</summary>
 <p>${g.queue === 1100 ? "Ranked" : "Normal"} · ${g.time ? new Date(g.time).toLocaleDateString() : esc(g.mid)} ${g.reroll ? "· Reroll" : ""}</p>
 <div class="board">${g.units.map((u) => portrait(championId(u.character_id), u.tier) || esc(u.character_id)).join("")}</div>
 <p>${g.units.map((u) => esc(catalog.champions[championId(u.character_id)]?.name ?? u.character_id) + " " + u.tier + "★").join(" · ")}</p>
 ${g.comp ? guide(g.comp) : ""}</details>`,
    )
    .join("");
}
function challenge(i) {
  dialog.close();
  b = i === a ? b : a;
  a = i;
  page = 1;
  draw();
  window.scrollTo(0, 0);
}
function matches() {
  return sharedGames(
    page === 1 ? [players[a], players[b]].filter(Boolean) : players,
  );
}
function showReceipts() {
  const list = matches(),
    box = $("#receipts");
  if (!list.length) return;
  const end = Math.min(receiptOffset + 3, list.length);
  box.innerHTML = `<article><h2>${icon("scroll-text")}Match receipts</h2><span>${receiptOffset + 1}–${end} / ${list.length}</span>
  <button aria-label="Newer games" onclick="shiftReceipts(-3)" ${receiptOffset === 0 ? "disabled" : ""}>${icon("chevron-left")}</button>
  <button aria-label="Older games" onclick="shiftReceipts(3)" ${end === list.length ? "disabled" : ""}>${icon("chevron-right")}</button></article>
  <div class="grid">${list
    .slice(receiptOffset, end)
    .map(
      (m, i) =>
        `<div class="card slip"><div class="caption">${sample ? "Demo · " + esc(m.mid) : new Date(m.time).toLocaleDateString()} · ${m.queue === 1100 ? "Ranked" : "Normal"}
    <button onclick="copyReceipt(${i + receiptOffset},this)" aria-label="Copy match receipt">${icon("copy")}</button></div>
    <h3>${esc(receipt(m))}</h3>
    ${m.entries.map(({ player, game }) => `<button class="finisher" onclick="profile(${players.indexOf(player)})">${chip(game.placement)}${name(player)}<span>${game.total_damage_to_players == null ? game.gold_left + "g" : game.total_damage_to_players + " dmg"}</span></button>`).join("")}</div>`,
    )
    .join("")}</div>`;
}
function shiftReceipts(delta) {
  receiptOffset += delta;
  showReceipts();
  icons();
}
async function copyReceipt(i, button) {
  const m = matches()[i];
  const text = [
    (sample ? "[Demo] " : "") + receipt(m),
    ...m.entries.map(
      ({ player, game }) =>
        "#" +
        game.placement +
        " " +
        player.id +
        " · " +
        (game.total_damage_to_players == null
          ? ""
          : game.total_damage_to_players + " dmg · ") +
        game.gold_left +
        "g",
    ),
  ].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
    setTimeout(() => {
      button.innerHTML = icon("copy");
      icons();
    }, 1600);
  } catch {
    prompt("Copy match receipt", text);
  }
}
function manage() {
  modal(
    "Manage squad",
    `${roster.length ? '<button class="dark" onclick="syncAll()">Sync squad</button>' : ""}<p>Set 19 · NA via OP.GG or configured Riot accounts. Keep this panel open during sync.</p>
<form><input required placeholder="Name#TAG" aria-label="Riot ID" maxlength="42" pattern="[^#]+#[^#]+"><select aria-label="Region">${options(
      ["americas", "europe", "asia", "sea"].map((s) => [s, s]),
      "americas",
    )}</select><button class="dark" >Add & sync</button></form>
<details><summary>Import Riot match files</summary>Enter the Riot ID above and the player’s PUUID below. Choose one or more TFT Match-v1 JSON files.<input id="uuid" placeholder="PUUID"><input type="file" multiple accept=".json" id="files"></details>
<p id="msg" role="status"></p>${roster.map((p, i) => `<article><strong>${esc(p.id)}</strong>${p.games.length} games <button onclick="sync(${i})">Sync</button><button aria-label="Remove player" onclick="removePlayer(${i})">${icon("trash-2")}</button></article>`).join("")}
<p>Saved in this browser. Standard ranked and normal matches only.</p>
<button class="dark" onclick="toggleDemo()">${sample ? "Show my squad" : "Show demo squad"}</button> <button onclick="share()">Copy squad link</button>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    sync(-1);
  };
  $("#files").onchange = async (e) => {
    try {
      const games = [],
        uuid = $("#uuid").value.trim();
      for (const f of e.target.files) {
        const { metadata, info } = JSON.parse(await f.text());
        const p = info.participants.find((p) => p.puuid === uuid);
        if (
          p &&
          Number(info.tft_set_number) === 19 &&
          [1090, 1100].includes(info.queue_id)
        )
          games.push({
            ...p,
            set: 19,
            mid: metadata.match_id,
            time: info.game_datetime,
            queue: info.queue_id,
          });
      }
      save(...fields(), games, true);
    } catch {
      $("#msg").textContent =
        "Check your Riot ID, PUUID and standard TFT match files.";
    }
  };
}
const fields = () => [$("form input").value.trim(), $("form select").value];
function persist(refresh = true) {
  localStorage.ledger = JSON.stringify(roster);
  a = 0;
  b = 1;
  sample = false;
  draw();
  if (refresh) manage();
}
function save(id, region, games, merge, refresh = true, source = "Import") {
  if (!/^[^#]+#[^#]+$/.test(id) || !games.length)
    throw Error("Check Riot ID or recent standard games.");
  const old = roster.find((p) => p.id.toLowerCase() === id.toLowerCase());
  const clean = games.map(
    ({
      mid,
      time,
      queue,
      placement,
      level,
      gold_left,
      total_damage_to_players,
      players_eliminated,
      units,
      traits = [],
      set,
    }) => {
      if (
        set !== 19 ||
        ![1100, 1090].includes(queue) ||
        typeof mid !== "string" ||
        ![time, queue, placement, level, gold_left].every(Number.isFinite) ||
        !Number.isInteger(placement) ||
        placement < 1 ||
        placement > 8
      )
        throw Error("Invalid match");
      return {
        mid,
        time,
        queue,
        placement,
        level,
        gold_left,
        set,
        total_damage_to_players: Number.isFinite(total_damage_to_players)
          ? total_damage_to_players
          : null,
        players_eliminated: Number.isFinite(players_eliminated)
          ? players_eliminated
          : null,
        traits: traits.map((t) => ({
          name: String(t.name).replace(/^TFT19_|^DA_|19$/g, ""),
          count: Number(t.count ?? t.num_units),
        })),
        units: units.map((u) => ({
          tier: Math.min(4, Math.max(1, Number(u.tier) || 1)),
          items: u.itemNames?.length ?? u.items?.length ?? Number(u.items ?? 0),
          character_id: String(u.character_id),
        })),
      };
    },
  );
  const p = {
    id,
    region,
    source,
    synced: new Date().toISOString(),
    games: [
      ...new Map(
        [...(merge && old ? old.games : []), ...clean].map((g) => [g.mid, g]),
      ).values(),
    ]
      .sort((x, y) => y.time - x.time)
      .slice(0, 20),
  };
  if (old?.games[0]?.time > p.games[0]?.time && !merge)
    throw Error("Saved games are more recent.");
  if (old) Object.assign(old, p);
  else roster.push(p);
  if (refresh !== null) persist(refresh);
}
async function fetchGames(id, region) {
  const data = await (
    await fetch("/api/sync?" + new URLSearchParams({ id, region }), {
      headers: { "X-Ledger": "sync" },
    })
  ).json();
  if (data.error) throw Error(data.error);
  return data;
}
async function syncAll() {
  const msg = $("#msg");
  const errors = [];
  for (const control of dialog.querySelectorAll(
    'button:not([aria-label="Close"]),input,select',
  ))
    control.disabled = true;
  for (const [i, p] of roster.entries()) {
    msg.textContent = "Syncing " + (i + 1) + "/" + roster.length + " · " + p.id;
    try {
      const { games, source } = await fetchGames(p.id, p.region);
      if (!msg.isConnected || !dialog.open) return;
      save(p.id, p.region, games, false, false, source);
    } catch (error) {
      errors.push(p.id + " — " + error.message);
    }
    if (!msg.isConnected || !dialog.open) return;
  }
  manage();
  $("#msg").textContent = errors.join(" · ") || "Squad synced.";
}
async function sync(i) {
  const [id, region] = i < 0 ? fields() : [roster[i].id, roster[i].region];
  const msg = $("#msg");
  msg.textContent = "Syncing " + id + "…";
  try {
    const { games, source } = await fetchGames(id, region);
    if (msg.isConnected && dialog.open)
      save(id, region, games, false, true, source);
  } catch (e) {
    msg.textContent = e.message;
  }
}
async function share() {
  const url =
    location.href.split("#")[0] +
    "#" +
    encodeURIComponent(
      JSON.stringify(roster.map(({ id, region }) => [id, region])),
    );
  if (!roster.length) {
    $("#msg").textContent = "Add real players first.";
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    $("#msg").textContent = "Copied! Friends can sync these Riot IDs.";
  } catch {
    prompt("Copy squad link", url);
  }
}
Object.assign(window, {
  go: (i) => {
    page = i;
    draw();
  },
  order: (k) => {
    direction = sort === k ? -direction : k === "avg" ? 1 : -1;
    sort = k;
    draw();
  },
  pair: (k, v) => {
    if (k === a) a = +v;
    else b = +v;
    draw();
  },
  profile,
  viewAwards,
  filterBuilds,
  pin,
  challenge,
  copyReceipt,
  shiftReceipts,
  swap: () => {
    [a, b] = [b, a];
    draw();
  },
  manage,
  sync,
  syncAll,
  share,
  removePlayer: (i) => {
    if (confirm("Remove " + roster[i].id + "?")) {
      roster.splice(i, 1);
      persist();
    }
  },
  toggleDemo: () => {
    sample = !sample;
    dialog.close();
    draw();
  },
});
draw();
if (location.hash)
  try {
    const list = JSON.parse(decodeURIComponent(location.hash.slice(1))).slice(
      0,
      16,
    );
    if (
      list.every(
        ([id, r]) =>
          typeof id === "string" &&
          id.includes("#") &&
          ["americas", "asia", "sea", "europe"].includes(r),
      ) &&
      confirm(
        "Add these players for syncing? " + list.map((x) => x[0]).join(", "),
      )
    ) {
      for (const [id, region] of list)
        if (!roster.some((p) => p.id.toLowerCase() === id.toLowerCase()))
          roster.push({ id, region, games: [] });
      persist();
    }
    history.replaceState(null, "", "/");
  } catch {}
// Use bundled records immediately. Refresh public squad data without overwriting
// imported matches or moving rows underneath a player who's inspecting a profile.
async function refreshSaved() {
  if (Date.now() - Number(localStorage.checkedAt || 0) < 600000) return;
  const targets = roster.filter(
    (p) =>
      squad.includes(p.id) && p.region === "americas" && p.source !== "Import",
  );
  if (!targets.length) return;
  let changed = false;
  for (const player of targets) {
    if (dialog.open || sample) return;
    try {
      const { source, games } = await fetchGames(player.id, player.region);
      if (dialog.open || sample || !roster.includes(player)) return;
      if (
        games[0].time > (player.games[0]?.time ?? 0) ||
        (source === "Riot" && player.source !== "Riot")
      ) {
        save(player.id, player.region, games, false, null, source);
        localStorage.ledger = JSON.stringify(roster);
        changed = true;
      }
    } catch {
      /* keep the last verified results; manual sync shows errors */
    }
  }
  localStorage.checkedAt = Date.now();
  if (changed && !dialog.open && !sample) draw();
}
refreshSaved();
