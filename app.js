import {
  demo,
  stats,
  awards,
  leaders,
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
localStorage.ledger = JSON.stringify(roster);
localStorage.rosterVersion = "1";
const pins = JSON.parse(localStorage.titles || "{}");
let sample = !roster.some((p) => p.games.length),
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
const ready = (await (await fetch("/status")).json()).ready;
const name = (p) => esc(p.id.split("#")[0]);
function avatar(p) {
  const i = p.index % 6;
  return `<svg class="face" viewBox="0 0 48 48" style="background:${colors[i]}"><g stroke="#211e29" stroke-width="2.3" stroke-linecap="round" fill="white"><path d="${["M19 19Q7 -2 27 14Q44 2 31 19", "M12 22Q2 -9 20 19M27 19Q41 -9 36 24", "M8 24L7 7 22 16M26 16L42 7 40 26", "M11 24Q-1 5 21 16M26 16Q48 5 36 26", "M14 17L10 5 23 13 34 5 32 18", "M9 25Q0 8 22 17M26 17Q45 8 39 25"][i]}"/><path fill="${i === 2 ? "#797098" : i === 3 ? "#8ae07b" : "#fffdf5"}" d="M4 48Q2 15 24 15Q46 15 44 48"/><path d="M16 27v3M32 27v3" stroke-width="4"/><path d="${i % 2 ? "M20 36q4 -4 8 0" : "M20 34q4 5 8 0"}" fill="none"/><path stroke="#ff9086" stroke-width="3" d="M10 34h4M34 34h4"/></g></svg>`;
}
const chip = (r) => '<span class="place r' + r + '">' + r + "</span>";
const tag = (p) => {
  const [title, , symbol] = awards[p.tag] || ["Unranked", "", "smile"];
  return (
    '<small style="background:' +
    colors[(p.tag ?? 5) % 6] +
    '">' +
    icon(symbol) +
    title +
    "</small>"
  );
};
const fmt = (p, i) =>
  i >= 10 || [0, 3, 6, 8, 9].includes(i)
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
  winners = leaders(players);
  for (const p of players) {
    const pin = pins[p.id];
    if (Number.isInteger(pin) && winners[pin]?.includes(p)) p.tag = pin;
  }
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
    `<section><div><label><b></b>${sample ? "Demo stats" : "My squad"} &nbsp; / &nbsp; ${players.length} ${players.length === 1 ? "player" : "players"}</label><h1>${["Squad standings", "Rivalries", "Hall of fame"][page]}<em>.</em></h1></div><img src="/king.svg" alt=""></section>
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
  $("#body").innerHTML = !players.length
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
  return `<div class="panel"><div class="row heading"><span>#</span><span>Tactician</span><span>Title</span>${head("Avg.<span class=long> place</span>", "avg")}${head("Top 4", 9)}${head("Win %", 0)}<span>Last 5</span><span></span></div>${rows
    .map(
      (p, i) =>
        `<button class="row player" onclick="profile(${players.indexOf(p)})"><span class="rank">${i + 1}</span><div class="who">${avatar(p)}<div>${name(p)}<sub>#${esc(p.id.split("#")[1])} · ${p.n} games</sub></div></div><div>${tag(p)}</div><strong>${p.avg.toFixed(2)}</strong><span>${fmt(p, 9)}</span><span>${fmt(p, 0)}</span><div class="places">${p.games
          .slice(0, 5)
          .map((g) => chip(g.placement))
          .join("")}</div>${icon("chevron-right")}</button>`,
    )
    .join("")}</div>`;
}
function awardsView() {
  return (
    '<div class="grid">' +
    awards
      .map(
        ([t, d, s], i) =>
          `<div class="card" style="--accent:${colors[i % 6]}">${icon(s)}<h2>${t}</h2>${d}<hr>${winners[i].map((p) => '<button onclick="profile(' + players.indexOf(p) + ')">' + avatar(p) + name(p) + " · " + fmt(p, i) + "</button>").join("") || "Unclaimed"}</div>`,
      )
      .join("") +
    "</div>"
  );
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
function profile(i) {
  const p = players[i];
  modal(
    esc(p.id),
    profileActions(p, i) +
      "<h3>Per-game stats</h3>" +
      metrics(p) +
      "<h3>Match history</h3>" +
      p.games
        .map(
          (g) =>
            "<details><summary>" +
            chip(g.placement) +
            " " +
            (g.queue === 1100 ? "Ranked" : "Normal") +
            " · " +
            g.total_damage_to_players +
            " dmg · " +
            g.gold_left +
            " gold</summary>" +
            esc(g.mid) +
            "<p>" +
            g.units
              .map(
                (u) =>
                  esc(u.character_id.replace(/^TFT\w*?_/i, "")) +
                  " " +
                  "★".repeat(Math.min(4, Math.max(0, u.tier))),
              )
              .join(" · ") +
            "</p></details>",
        )
        .join(""),
  );
}
function profileActions(p, i) {
  const earned = awards.flatMap(([title, description], j) =>
    winners[j].includes(p) ? [[j, title, description]] : [],
  );
  return `<div class="caption">${sample ? "Demo stats · " : ""}${p.n} games</div>
  <div class="actions">${players.length > 1 ? `<button class="dark" onclick="challenge(${i})">${icon("swords")}Compare</button>` : ""}
  ${
    earned.length
      ? `<select aria-label="Pin earned title" onchange="pin(${i},this.value)">${options(
          earned.map(([j, t]) => [j, "Pin · " + t]),
          p.tag,
        )}</select>`
      : ""
  }</div>
  ${earned.map(([j, , description]) => `<div class="earned">${tag({ tag: j })}<span>${description} · ${fmt(p, j)}</span></div>`).join("")}`;
}
function pin(i, j) {
  const id = players[i].id;
  pins[id] = Number(j);
  localStorage.titles = JSON.stringify(pins);
  draw();
  profile(players.findIndex((p) => p.id === id));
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
    ${m.entries.map(({ player, game }) => `<button class="finisher" onclick="profile(${players.indexOf(player)})">${chip(game.placement)}${name(player)}<span>${game.total_damage_to_players} dmg</span></button>`).join("")}</div>`,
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
        game.total_damage_to_players +
        " dmg · " +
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
    `${ready && roster.length ? '<button class="dark" onclick="syncAll()">Sync squad</button>' : ""}<p>${ready ? "Allow about 30 seconds per player for the first sync. Keep this panel open." : "Live sync needs RIOT_API_KEY in the server’s .env file. You can import Riot match JSON now."}</p>
<form><input required placeholder="Name#TAG" aria-label="Riot ID" maxlength="42" pattern="[^#]+#[^#]+"><select aria-label="Region">${options(
      ["americas", "europe", "asia", "sea"].map((s) => [s, s]),
      "americas",
    )}</select><button class="dark" ${ready ? "" : "disabled"}>Add & sync</button></form>
<details><summary>Import Riot match files</summary>Enter the Riot ID above and the player’s PUUID below. Choose one or more TFT Match-v1 JSON files.<input id="uuid" placeholder="PUUID"><input type="file" multiple accept=".json" id="files"></details>
<p id="msg" role="status"></p>${roster.map((p, i) => `<article><strong>${esc(p.id)}</strong>${p.games.length} games ${ready ? '<button onclick="sync(' + i + ')">Sync</button>' : ""}<button aria-label="Remove player" onclick="removePlayer(${i})">${icon("trash-2")}</button></article>`).join("")}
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
        if (p && [1090, 1100].includes(info.queue_id))
          games.push({
            ...p,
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
  sample = !roster.some((p) => p.games.length);
  draw();
  if (refresh) manage();
}
function save(id, region, games, merge, refresh = true) {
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
    }) => {
      if (
        typeof mid !== "string" ||
        ![
          time,
          queue,
          placement,
          level,
          gold_left,
          total_damage_to_players,
          players_eliminated,
        ].every(Number.isFinite) ||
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
        total_damage_to_players,
        players_eliminated,
        units: units.map((u) => ({
          tier: Number(u.tier),
          character_id: String(u.character_id),
        })),
      };
    },
  );
  const p = {
    id,
    region,
    games: [
      ...new Map(
        [...(merge && old ? old.games : []), ...clean].map((g) => [g.mid, g]),
      ).values(),
    ]
      .sort((x, y) => y.time - x.time)
      .slice(0, 20),
  };
  if (old) Object.assign(old, p);
  else roster.push(p);
  persist(refresh);
}
async function fetchGames(id, region) {
  const data = await (
    await fetch("/sync?" + new URLSearchParams({ id, region }), {
      headers: { "X-Ledger": "sync" },
    })
  ).json();
  if (data.error) throw Error(data.error);
  return data.games;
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
      const games = await fetchGames(p.id, p.region);
      if (!msg.isConnected || !dialog.open) return;
      save(p.id, p.region, games, false, false);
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
    const games = await fetchGames(id, region);
    if (msg.isConnected && dialog.open) save(id, region, games, false);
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
