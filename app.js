import { demo, stats, awards, leaders, versus } from "./stats.js";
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
let roster = JSON.parse(localStorage.ledger || "[]"),
  sample = !roster.length,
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
  const [title, , symbol] = awards[p.tag] || ["Vibes Only", "", "smile"];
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
  [0, 3, 6, 8, 9].includes(i)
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
    `<section><div><label><b></b>${sample ? "Demo squad" : "My squad"} &nbsp; / &nbsp; ${players.length} players</label><h1>${["Squad standings", "Settle the beef", "Hall of fame"][page]}<em>.</em></h1><p>${["Friendship is temporary. Match history is forever.", "Same lobby. Two egos. One winner.", "Questionable decisions, officially recognized."][page]}</p></div><img src="/king.svg" alt=""></section>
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
    ? "No games in this queue. Try another filter."
    : page === 0
      ? table()
      : page === 1
        ? compare()
        : awardsView();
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
    t +
    icon(
      sort == k
        ? direction === 1
          ? "arrow-down"
          : "arrow-up"
        : "chevrons-up-down",
    ) +
    "</button>";
  return `<div class="panel"><div class="row heading"><span>#</span><span>Tactician</span><span>Title</span>${head("Avg. place", "avg")}${head("Top 4", 9)}${head("Win %", 0)}<span>Last 5</span><span></span></div>${rows
    .map(
      (p, i) =>
        `<button class="row player" onclick="profile(${players.indexOf(p)})"><span class="rank">${i + 1}</span><div class="who">${avatar(p)}<div>${name(p)}<sub>#${esc(p.id.split("#")[1])} · ${p.n} games</sub></div></div><div>${tag(p)}</div><strong>${p.avg.toFixed(2)}</strong><span>${fmt(p, 9)}</span><span>${fmt(p, 0)}</span><div class="places">${p.games
          .slice(0, 5)
          .map((g) => chip(g.placement))
          .join("")}</div>${icon("chevron-right")}</button>`,
    )
    .join(
      "",
    )}</div><p class="note">Last 5 shown newest first. Titles use the selected games. Select a player for the receipts.</p>`;
}
function awardsView() {
  return (
    '<div class="grid">' +
    awards
      .map(
        ([t, d, s], i) =>
          `<div class="card" style="background:${colors[i % 6]}">${icon(s)}<h2>${t}</h2>${d}<hr>${winners[i].map((p) => '<button onclick="profile(' + players.indexOf(p) + ')">' + avatar(p) + name(p) + " · " + fmt(p, i) + "</button>").join("") || "Unclaimed"}</div>`,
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
  return `<div class="panel duel"><article>${side(a, b)}<strong>VS</strong>${side(b, a)}</article><h2>${score[0] + score[1] ? score.join(" — ") : "No shared games"}</h2>Higher finishes in shared lobbies<hr>All selected games${metrics(x, y)}</div>`;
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
  icons();
}
function profile(i) {
  const p = players[i];
  modal(
    esc(p.id),
    winners.map((w, j) => (w.includes(p) ? tag({ tag: j }) : "")).join("") +
      "<p>Per-game averages and rates · " +
      p.n +
      " matches</p>" +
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
function manage() {
  modal(
    "Manage squad",
    `<p>${ready ? "Riot API configured. First sync can take 30 seconds." : "Live sync needs RIOT_API_KEY in the server’s .env file. You can import Riot match JSON now."}</p>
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
function persist() {
  localStorage.ledger = JSON.stringify(roster);
  a = 0;
  b = 1;
  sample = !roster.length;
  draw();
  manage();
}
function save(id, region, games, merge) {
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
  persist();
}
async function sync(i) {
  const [id, region] = i < 0 ? fields() : [roster[i].id, roster[i].region];
  const msg = $("#msg");
  msg.textContent = "Syncing " + id + "…";
  try {
    const data = await (
      await fetch("/sync?" + new URLSearchParams({ id, region }), {
        headers: { "X-Ledger": "sync" },
      })
    ).json();
    if (data.error) throw Error(data.error);
    if (msg.isConnected && dialog.open) save(id, region, data.games, false);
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
  manage,
  sync,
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
        if (!roster.some((p) => p.id === id))
          roster.push({ id, region, games: [] });
      persist();
    }
    history.replaceState(null, "", "/");
  } catch {}
