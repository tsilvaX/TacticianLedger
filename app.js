import {
  awardTabs,
  publicHandle,
  publicMid,
  decodeRoute,
  dashboardPath,
} from "./routes.js";
import { compLibrary } from "./builds.js";
import { reviewUI } from "./review.js";
import { items, wearers } from "./equipment.js";
import { holdings } from "./scouting.js";
import { scoutingUI } from "./scouting-ui.js";
import { fiveUI } from "./five-ui.js";
import { progressViews, setMark } from "./progress.js";
import { formViews } from "./form.js";
import { boardView, placementBoard } from "./placement-board.js";
import { filters, bookmarks, historyControls, matchFilter } from "./history.js";
import {
  ladder,
  roomProgress,
  chronicle,
  windowGames,
  rivalry,
  social,
  signed,
} from "./league.js";
import { makeViews, crest } from "./social.js";
import { sessions, recap, findSession, linkable } from "./sessions.js";
import { bingoView } from "./bingo-view.js";
import { sessionViews } from "./session-view.js";
import {
  downloadComp,
  downloadRecap,
  downloadSession,
  downloadBingo,
  downloadStandings,
} from "./recap.js";
import {
  readRoster,
  storeRoster,
  remember,
  preference,
  readJSON,
} from "./storage.js";
import { startMotion } from "./motion.js";
import { mascot, resident, characterArt, buildSheet } from "./residents.js";
import { bedroom } from "./room.js";
import { catalog } from "./catalog.js";
import { assignTitles, board, championId, titleRace } from "./titles.js";
import {
  demo,
  scoredStats,
  stats,
  awards,
  squad,
  seedRoster,
  samePlayerUpdate,
  currentId,
  migratePins,
  matchHistory,
  mergeGames,
  restoreGear,
  archivePages,
  standings,
  receipt,
} from "./stats.js";
const $ = (s) => document.querySelector(s),
  dialog = $("dialog");
const icon = (n) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#tl-icon-${esc(n)}"/></svg>`;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const migrated = preference("rosterVersion") === "1";
if (!migrated && preference("ledger"))
  remember("preSquadLedger", preference("ledger"));
const snapshotRequest = fetch("/snapshot.json", {
  signal: AbortSignal.timeout(4500),
})
  .then((r) => r.json())
  .then((data) => (data?.players ? data : { players: {} }))
  .catch(() => ({ players: {} }));
const savedRoster = await readRoster();
const roster = seedRoster(savedRoster ?? [], migrated && savedRoster !== null);
for (const p of roster) {
  if (!p.games.every((g) => g.set === 19)) {
    remember("previous-" + p.id, JSON.stringify(p.games));
    p.games = p.games.filter((g) => g.set === 19);
  }
}
// A returning visitor can use their saved matches while the seed downloads.
// Merge a late seed only after live requests finish so it cannot invalidate
// the guards against concurrent imports, removals and region changes.
function applySnapshot(snapshot) {
  let changed = false;
  for (const p of roster) {
    const initial = snapshot.players[p.id];
    if (
      p.region !== "americas" ||
      !Array.isArray(initial) ||
      !initial.length ||
      p.source === "Import"
    )
      continue;
    const newer = !p.synced || snapshot.asOf > p.synced;
    const seeds = new Map(initial.map((g) => [g.mid, g]));
    const saved = newer
      ? p.games
      : p.games.map((g) => {
          const seed = seeds.get(g.mid);
          if (!seed) return g;
          seeds.delete(g.mid);
          return restoreGear(g, seed);
        });
    if (!newer && !seeds.size && saved.every((g, i) => g === p.games[i]))
      continue;
    const next = {
      ...p,
      games: newer
        ? mergeGames(saved, initial)
        : mergeGames(saved, seeds.values()),
      archiveTotal: Math.max(
        snapshot.archives?.[p.id] ?? 0,
        p.archiveTotal ?? 0,
      ),
    };
    if (newer) {
      next.ratingMid = snapshot.ratingMids?.[p.id] ?? p.ratingMid;
      next.rating = snapshot.ratings?.[p.id] ?? p.rating;
      next.source = snapshot.sources?.[p.id];
      next.synced = snapshot.asOf;
    }
    if (!samePlayerUpdate(p, next)) {
      Object.assign(p, next);
      changed = true;
    }
  }
  return changed;
}
const warmStart = roster.some((p) => p.games.length);
if (!warmStart) applySnapshot(await snapshotRequest);
storeRoster(roster);
remember("rosterVersion", "1");
const pins = migratePins(
  readJSON(
    "titles",
    {},
    (v) => v && typeof v === "object" && !Array.isArray(v),
  ),
);
remember("titles", JSON.stringify(pins));
const initialRoute = decodeRoute(location.search);
let sessionId = initialRoute.sessionId,
  bingo = initialRoute.bingo,
  through = initialRoute.through,
  pendingPair = initialRoute.duel,
  groupList,
  currentSession;
let syncing = false,
  syncStatus = "",
  openProfile = null,
  stage = 0,
  sample = false,
  titleView = initialRoute.titleView,
  standingsView = initialRoute.standingsView,
  compact = preference("compactPodiums") === "1",
  page = initialRoute.page,
  count = initialRoute.count,
  queue = initialRoute.queue,
  sort = "avg",
  direction = 1,
  players,
  winners,
  a = 0,
  b = 1;
let rooms, crew, insight, chron, historyKey, modalEntries;
const feedOptions = { days: 7, kind: "All", hidden: new Set(), limit: 10 };

document.body.insertAdjacentHTML("afterbegin", characterArt());
const motion = startMotion(buildSheet);
// The native close event is queued. Remove a dismissed deep link before
// reload or a late sync can open the same dialog again.
function clearModalRoute() {
  const route = decodeRoute(location.search);
  if (route.profile || route.match || route.daily) writeRoute();
}
dialog.addEventListener("cancel", clearModalRoute);
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  openProfile = null;
  clearModalRoute();
  dialog.innerHTML = "";
  motion.mount();
});
const name = (p) => esc(p.id.split("#")[0]);
function avatar(p) {
  return `<span class="face" style="--coat:${resident(p.id).color}">${mascot(p.id, true)}</span>`;
}
const podiumNames = [
  ["crown", "LP Royalty", "Current ranked tier & LP"],
  ["shield-check", "Top 4 Tenants", "Top 4 rate · Last 20"],
  ["shuffle", "Most Flexible", "Distinct builds · Last 20"],
];
function playControl() {
  return `<button class="play-control" data-motion onclick="motionToggle()">${icon("pause")}${icon("play")}</button>`;
}
function podiumControl() {
  const label = compact ? "Expand podiums" : "Compact podiums";
  return `<button id="podiumSize" aria-label="${label}" title="${label}" aria-expanded="${!compact}" aria-controls="podiumStrip" onclick="togglePodiums()">${icon(compact ? "chevron-down" : "chevron-up")}<span>${compact ? "Expand" : "Compact"}</span></button>`;
}
function togglePodiums() {
  compact = !compact;
  remember("compactPodiums", compact ? "1" : "0");
  $(".home").classList.toggle("compact", compact);
  $("#podiumStrip").classList.toggle("compact", compact);
  $("#podiumSize").outerHTML = podiumControl();
  $("#podiumSize").focus({ preventScroll: true });
  if (!compact) goStage(stage);
}
function showLineup() {
  modal(
    icon("users") + "Squad lineup",
    `<div class="lineup">${crew
      .map(
        ({ id }, i) =>
          `<button class="member" style="--accent:${resident(id).color}" onclick="openRoom(${i})" aria-label="Visit ${esc(id)} room">
          ${mascot(id, false, rooms[i].look)}<strong>${name({ id })}</strong>
        </button>`,
      )
      .join("")}</div>
      <div class="lineup-controls">${playControl()}</div>`,
  );
}
function podiums() {
  const groups = standings(crew);
  const compactWinners = groups
    .map((group, i) => {
      const [symbol, title] = podiumNames[i],
        p = group[0];
      return `<div class="pod-winner podium${i}"><button ${p ? `onclick="podiumPlayer(${p.index})"` : "disabled"}>
      ${p ? avatar(p) : icon("user-round")}<span><span>${icon(symbol)}${title}</span>
      <b>${p ? name(p) : "—"}</b><sub>${p ? esc(p.label) : "No results"}</sub></span></button>
      <button class="pod-history" title="${title} history" aria-label="${title} history" onclick="podiumHistory(${i})">${icon("history")}</button></div>`;
    })
    .join("");
  return `<div id="podiumStrip" class="${compact ? "compact" : ""}"><div class="podiums">${groups
    .map((group, i) => {
      const [symbol, title, rule] = podiumNames[i];
      const tie = group.some((p) => p.tiebreak);
      return `<div class="podium podium${i}" title="All queues. Ties go to more games, then better average placement.">
      <h3>${icon(symbol)}${title}</h3><button class="pod-history" aria-label="${title} history" title="Standings history" onclick="podiumHistory(${i})">${icon("history")}</button><div class="pod-rule">${rule}</div>
      <div class="steps">${[1, 0, 2]
        .map((j) => {
          const p = group[j];
          return `<button class="step s${j}" ${p ? `onclick="podiumPlayer(${p.index})" aria-label="${j + 1}. ${esc(p.id)}, ${esc(p.label)}. Match history"` : "disabled"}>
          <span class="ontop">${p ? mascot(p.id, false, rooms[p.index].look) : icon("user-round")}</span>
          <span class="plinth">${i === 0 && p ? crest(crew[p.index].rating) : ""}<span>${j + 1}</span>${p ? views.movement(p, j, chron.timeline[1], i) : ""}</span>
          <strong class="${p?.id.split("#")[0].length > 13 ? "long-name" : ""}">${p ? name(p) : "—"}</strong>
          <span class="score">${p ? esc(p.label) : ""}</span>${i === 0 ? (p ? views.ladderStatus(crew[p.index]) : '<span class="today"></span>') : ""}
          ${tie ? `<span class="pod-tie">${p?.tiebreak ? "Tie · " + p.tiebreak : ""}</span>` : ""}
        </button>`;
        })
        .join("")}</div></div>`;
    })
    .join("")}</div>
    <div class="pod-links">${["Rank", "Top 4", "Comps"].map((label, i) => `<button aria-pressed="${stage === i}" onclick="goStage(${i})">${icon(podiumNames[i][0])}${label}</button>`).join("")}</div>
    <div class="pod-winners">${compactWinners}</div></div>`;
}
function goStage(i) {
  stage = i;
  const list = $(".podiums");
  const target = list.children[i];
  list.scrollLeft = target.offsetLeft - list.firstElementChild.offsetLeft;
  markStage(i);
}
function markStage(i) {
  stage = i;
  document
    .querySelectorAll(".pod-links button")
    .forEach((el, j) => el.setAttribute("aria-pressed", i === j));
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
function featured(p) {
  const picks = [
    p.titles.find((t) => t.key === pins[p.id]),
    p.titles.find((t) => t.exclusive),
    p.titles.find((t) => t.kind === "Comp"),
    p.titles.find((t) => t.kind === "Unit"),
    ...p.titles,
  ];
  return [...new Set(picks.filter(Boolean))].slice(0, 6);
}
function titleStack(p) {
  const shown = featured(p).slice(0, 3);
  return (
    shown.map(tag).join("") +
    (p.titles.length > 3
      ? `<button class="extra" onclick="event.stopPropagation();profile(${players.indexOf(p)},0,true)" aria-label="See all titles for ${esc(p.id)}">All ${icon("chevron-down")}</button>`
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
const tabs = ["Leaderboard", "Head to head", "Awards", "Activity", "Sessions"];
const navIcons = ["trophy", "swords", "award", "activity", "calendar-days"];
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
const five = fiveUI({
  icon,
  esc,
  avatar,
  name,
  portrait,
  gear,
  chip,
  compName,
  modal,
  dialog,
  snapshotRequest,
  selection: () => ({
    players,
    scope: [
      sample ? "Demo" : "",
      $("#queue").selectedOptions[0].text,
      $("#count").selectedOptions[0].text,
    ]
      .filter(Boolean)
      .join(" · "),
  }),
});
const progress = progressViews({ icon, name, esc, dateLabel });
const reports = formViews({
  icon,
  name,
  avatar,
  signed,
  hue: (p) => resident(p.id).color,
});
const sheet = boardView({
  icon,
  avatar,
  name,
  esc,
  gameMeta,
  compName,
  profile,
  openMatch: showMatch,
  share: (button) =>
    copyUrl(
      new URL(dashboardPath({ standingsView, queue, count }), location.origin),
      button,
    ),
});
function boardSwitch() {
  return `<div class="board-switch" role="group" aria-label="Leaderboard view">${["Overview", "Form", "Together"].map((label) => `<button data-view="${label.toLowerCase()}" aria-pressed="${standingsView === label.toLowerCase()}" onclick="changeBoard(this.dataset.view)">${label}</button>`).join("")}</div>`;
}
function changeBoard(view) {
  if (view === standingsView) return;
  standingsView = view;
  sheet.reset();
  for (const btn of document.querySelectorAll(".board-switch button"))
    btn.setAttribute("aria-pressed", btn.dataset.view === view);
  mountStandings();
  writeRoute(true);
}
function mountStandings() {
  const root = $("#standings");
  sheet.unmount();
  const overview = standingsView === "overview";
  const model = overview
    ? null
    : placementBoard(players, crew, queue, count, standingsView === "together");
  if (overview) root.innerHTML = table();
  else sheet.mount(root, model, !sample && players.every(publicHandle));
  const saveButton = $("#saveStandings");
  saveButton.disabled = overview ? !players.length : !model.total;
  saveButton.onclick = () => {
    const data =
      model ?? placementBoard(sortedPlayers(), crew, queue, count, false);
    const labels = [
      $("#queue").selectedOptions[0].text,
      $("#count").selectedOptions[0].text,
      new Date().toLocaleDateString(),
    ];
    downloadStandings(
      data,
      standingsView,
      labels,
      sample,
      (p) => featured(p)[0]?.name,
    );
  };
  const teasers = builds.teaser(players) + scouting.teaser(players);
  if (teasers)
    root.insertAdjacentHTML(
      "beforeend",
      '<div class="scout-links">' + teasers + "</div>",
    );
}
const builds = compLibrary({
  gear,
  viewEquipment: (index, row) =>
    profile(index, 3, false, {
      ...filters(),
      focus: { gear: row.key, label: row.champion + " · " + row.label },
    }),
  canShare: () => !sample,
  onRouteChange: () => writeRoute(),
  copyBuild: (build, button) => {
    const path = dashboardPath({ page: 2, titleView, queue, count, build });
    return copyUrl(new URL(path, location.origin), button);
  },
  download: (row, reference) =>
    downloadComp(
      row,
      [
        $("#queue").selectedOptions[0].text,
        $("#count").selectedOptions[0].text,
        new Date().toLocaleDateString(),
      ].join("   ·   "),
      sample,
      reference,
    ),
  esc,
  icon,
  portrait,
  avatar,
  name,
  chip,
  dateLabel,
  options,
});
builds.restore(titleView, initialRoute.build);
const scouting = scoutingUI({
  icon,
  portrait,
  name,
  avatar,
  esc,
  gear,
  chip,
  options,
  gameMeta,
  showGames: (i, scout, label) =>
    profile(i, 3, false, { ...filters(), focus: { scout, label } }),
  openMatch: (mid) => showMatch(matchHistory(crew).find((m) => m.mid === mid)),
  openItem: (unit, key, scope) => {
    titleView = "Item stats";
    builds.restore(titleView, {
      key: unit + "|" + key,
      scope: scope || "squad",
      compare: false,
    });
    renderResults();
    writeRoute(true);
    $(".award-tabs")?.scrollIntoView({ block: "start" });
  },
  canShare: (scope) =>
    !sample &&
    (scope
      ? publicHandle(players.find((p) => p.id === scope))
      : players.every(publicHandle)),
  copy: (id, scope, button) =>
    copyUrl(
      new URL(
        dashboardPath({
          page: 2,
          titleView,
          queue,
          count,
          scout: { id, scope },
        }),
        location.origin,
      ),
      button,
    ),
  onChange: () => writeRoute(),
});
scouting.reset(initialRoute.scout?.id, initialRoute.scout?.scope);
const reviews = reviewUI({
  esc,
  icon,
  gear,
  portrait,
  dateLabel,
  getCrew: () => crew,
  isDemo: () => sample,
});
const views = makeViews({ esc, avatar, icon, name, dateLabel, chip, compName });
const bingoUI = bingoView({
  icon,
  name,
  esc,
  avatar,
  chip,
  openRound,
  gameMeta,
  openRecord(index, first) {
    const group = groupList[index];
    if (!group) return;
    sessionId = group.id;
    through = group.rounds[first - 1]?.mid ?? null;
    bingoUI.reset();
    draw();
    writeRoute(true);
    $("#bingo").scrollIntoView({ block: "start" });
  },
  setThrough(mid) {
    through = mid;
    if (mid) sessionId = currentSession.id;
    writeRoute();
  },
});
const sessionUI = sessionViews({
  avatar,
  name,
  esc,
  icon,
  chip,
  compName,
  dateLabel,
});
function showActivity() {
  return views.activity(chron.events, feedOptions, page === 0);
}
function mountChart() {
  views.mountChart($("#activity .chart"), crew, feedOptions, (mid) =>
    showMatch(matchHistory(crew).find((m) => m.mid === mid)),
  );
}
function updateActivity() {
  $("#activity").innerHTML = showActivity();
  mountChart();
}
function hero() {
  return `<div class="squad-art" aria-hidden="true"><span class="moon"></span>
  ${crew
    .slice(0, 4)
    .map((p) => avatar(p))
    .join("")}</div>`;
}
let renderedDay;
function draw(preserveHistory = false) {
  renderedDay = new Date().toDateString();
  if (!preserveHistory && page < 2) receiptFilters[page].offset = 0;
  crew = sample ? demo() : roster;
  rooms = crew.map((p) => {
    const progress = roomProgress(p, crew);
    const saved = preference("look-" + p.id);
    const look =
      progress.looks.find((v) => v.key === saved && v.unlocked)?.key ?? "top";
    return { ...progress, look };
  });
  if (
    !historyKey ||
    historyKey.length !== crew.length ||
    crew.some((p, i) => historyKey[i] !== p.games)
  ) {
    groupList = sessions(crew);
    chron = chronicle(crew);
    historyKey = crew.map((p) => p.games);
  }
  scoreRange();
  renderPage();
}
// Provider merges produce new rows for corrections, even when the match ID
// stays the same. Reuse analysis only for the very same saved game object.
const boardCache = new WeakMap();
function analyzed(game) {
  if (!boardCache.has(game)) boardCache.set(game, board(game));
  return boardCache.get(game);
}
function insights() {
  return (insight ??= social(players));
}
function rankReadings(p) {
  const rows = ladder(p);
  return {
    lp: new Map(rows.map((r) => [r.game.mid, r.delta])),
    readings: new Map(rows.map((r) => [r.game.mid, r])),
  };
}
function scoreRange() {
  const selected = pendingPair ?? [players?.[a]?.id, players?.[b]?.id];
  players = crew
    .map((p, index) =>
      scoredStats({
        ...p,
        index,
        games: windowGames(p.games, queue, count).map(analyzed),
        ...rankReadings(p),
      }),
    )
    .filter((p) => p.n)
    .sort((x, y) => x.avg - y.avg);
  winners = assignTitles(players, awards);
  insight = null;
  const pairIndexes = selected.map((id) =>
    players.findIndex((p) => p.id === id),
  );
  [a, b] = pairIndexes.every((i) => i >= 0) ? pairIndexes : [0, 1];
  if (pairIndexes.every((i) => i >= 0)) pendingPair = null;
  if (page === 1 && a === b) b = 1;
}
function renderPage() {
  bingoUI.pause();
  sheet.unmount();
  document.title = tabs[page] + " · Tactician Ledger";
  $("nav").innerHTML =
    tabs
      .map(
        (t, i) =>
          '<button class="' +
          (page === i ? "active" : "") +
          '" ' +
          (page === i ? 'aria-current="page" ' : "") +
          'onclick="go(' +
          i +
          ')">' +
          icon(navIcons[i]) +
          "<span>" +
          t +
          "</span>" +
          (i < 2
            ? '<span class="short-tab">' + ["Ranks", "VS"][i] + "</span>"
            : "") +
          "</button>",
      )
      .join("") +
    "<button onclick=\"location.href='/anvil'\">" +
    icon("anvil") +
    "<span>Anvil</span></button>" +
    "<button onclick=\"location.href='/pivot'\">" +
    icon("shuffle") +
    "<span>Pivot</span></button>" +
    "<button onclick=\"location.href='/emblems'\">" +
    icon("shield") +
    "<span>Emblems</span></button>";
  if (page === 4) {
    const group = findSession(groupList, sessionId);
    currentSession = group ? recap(group) : null;
    $("main").innerHTML = sessionUI.page(
      groupList,
      currentSession,
      rooms,
      sample,
      syncing,
      bingo,
    );
    if (bingo)
      bingoUI.mount($("#bingo"), currentSession, through, sample, groupList);
    renderSync();
    motion.mount();
    return;
  }
  $("main").innerHTML =
    `<section class="${page === 0 ? (compact ? "home compact" : "home") : ""}"><div><label><b></b>${sample ? "Demo · " : ""}Set 19 <span>&nbsp;/ &nbsp;${crew.length} players</span></label>${page === 0 && (sample || roster.length) ? `<div class="lineup-launch"><button onclick="showLineup()">${icon("users")}Lineup</button>${playControl()}${podiumControl()}${sample ? "" : `<button id="playFive" onclick="playFive()">${five.label()}</button>`}</div>` : ""}<h1>${["Squad standings", "Rivalries", "Hall of fame", "Activity"][page]}<em>.</em></h1></div>${hero()}</section>
${page === 0 ? podiums() : ""}
<article class="${page === 3 ? "feed-head" : page === 0 ? "leader-heading" : ""}"><h2>${icon(navIcons[page])}${tabs[page]}</h2>${page === 0 ? boardSwitch() : ""}<select aria-label="Queue" id="queue">${options(
      [
        [0, "All queues"],
        [1100, "Ranked"],
        [1090, "Normal"],
      ],
      queue,
    )}</select><select aria-label="Game count" id="count">${options(
      [5, 10, 20, 50, 100, 200, 0]
        .map((v) => [v, v ? "Last " + v + " games" : "All games · Set 19"])
        .concat([
          ["today", "Today"],
          ["week", "This week"],
          ["patch", "This patch"],
        ]),
      count,
    )}</select>${page === 0 ? `<button id="saveStandings" aria-label="Save leaderboard PNG" title="Save leaderboard and latest 20 placements as PNG">${icon("image-down")}</button>` : ""}</article>
${sample ? "" : '<div id="syncBar" class="sources" role="status"></div>'}
<div id="body"></div>`;
  if (page === 0) {
    goStage(stage);
    const strip = $(".podiums");
    strip.onscroll = () => {
      const interval =
        strip.children[1].offsetLeft - strip.children[0].offsetLeft;
      const max = strip.scrollWidth - strip.clientWidth;
      if (max <= 0 || !interval) return;
      if (Math.abs(strip.scrollLeft - Math.min(stage * interval, max)) > 2) {
        markStage(
          max - strip.scrollLeft < 2
            ? 2
            : Math.round(strip.scrollLeft / interval),
        );
      }
    };
  }
  renderSync();
  $("#queue").onchange = (e) => {
    queue = +e.target.value;
    changeRange("queue");
  };
  $("#count").onchange = (e) => {
    count = Number.isFinite(+e.target.value) ? +e.target.value : e.target.value;
    changeRange("count");
  };
  renderResults();
  motion.mount();
}
function changeRange(control) {
  sheet.reset();
  pendingPair = null;
  if (page < 2) receiptFilters[page].offset = 0;
  if (renderedDay !== new Date().toDateString()) draw();
  else {
    scoreRange();
    // All-queue podiums, active animation frames and the LP chart have
    // their own fixed periods. Only the table and history follow this range.
    if (page === 0) {
      mountStandings();
      $("#receipts").replaceChildren();
      if (players.length) showReceipts();
    } else if (page !== 3) renderResults();
    renderSync();
  }
  writeRoute();
  $("#" + control).focus({ preventScroll: true });
}
function renderResults() {
  $("#body").innerHTML =
    page === 3
      ? '<div id="activity">' + showActivity() + "</div>"
      : !players.length &&
          page !== 0 &&
          !(
            page === 2 &&
            ["Set 19 builds", "Item stats", "Scouting"].includes(titleView)
          )
        ? "No matches in this selection."
        : page === 0
          ? '<div id="standings"></div>' +
            sessionUI.peek(groupList[0]) +
            '<div id="activity">' +
            showActivity() +
            "</div>"
          : page === 1
            ? compare()
            : awardsView();
  if (page === 0) mountStandings();
  if (page < 2) {
    $("#body").insertAdjacentHTML("beforeend", '<div id="receipts"></div>');
    if (players.length) showReceipts();
  }
  builds.mount($("#buildLibrary"), players);
  scouting.mount($("#scout"), players);
  mountChart();
}
function sortedPlayers() {
  return players
    .slice()
    .sort(
      (x, y) =>
        direction *
        ((sort === "avg" ? x.avg : x.values[sort]) -
          (sort === "avg" ? y.avg : y.values[sort])),
    );
}
function table() {
  const rows = sortedPlayers();
  const latestCount = count === 5 || count === 10 ? count : 20;
  const lobbies = new Map();
  for (const p of rows)
    for (const g of p.games.slice(0, 20)) {
      if (!lobbies.has(g.mid)) lobbies.set(g.mid, []);
      lobbies.get(g.mid).push({ p, place: g.placement });
    }
  const cell = (p, label, value, outcome) => {
    const i = players.indexOf(p);
    const action = outcome
      ? `showPlacements(${i},'${outcome}')`
      : `profile(${i},2)`;
    const hint =
      outcome === "wins"
        ? "Show wins"
        : outcome === "top"
          ? "Show top fours"
          : "View placement stats";
    return `<button data-stat="${label}" title="${hint}" aria-label="${hint} for ${name(p)}, ${label} ${value}" onclick="event.stopPropagation();${action}">${value}</button>`;
  };
  const head = (label, key) => {
    const active = sort === String(key);
    const title =
      key === "avg" ? "Average placement" : key === 9 ? "Top 4" : "Win rate";
    const order = direction === 1 ? "ascending" : "descending";
    const arrow = active
      ? direction === 1
        ? "arrow-down"
        : "arrow-up"
      : "chevrons-up-down";
    return `<button data-order="${key}" aria-label="${title}${active ? ", sorted " + order : ""}" onclick="order(this.dataset.order)"><span>${label}</span>${icon(arrow)}</button>`;
  };
  return `<div class="panel overview"><div class="row heading"><span>#</span><span>Tactician</span><span>Titles</span>${head("Avg.<span class=long> place</span>", "avg")}${head("Top 4", 9)}${head("Win %", 0)}<span>Last ${latestCount} · newest first</span><span title="Visit room"></span></div>${rows
    .map(
      (p, i) =>
        `<div class="row player" onclick="profile(${players.indexOf(p)},3)"><span class="rank">${i + 1}</span><button class="who" aria-label="Match history for ${esc(p.id)}">${avatar(p)}<span>${name(p)}<sub>#${esc(p.id.split("#")[1])} · ${p.n} games</sub>${p.rating ? '<sub class="row-rating">' + esc(p.rating.label) + "</sub>" : ""}${sample ? "" : progress.badge(p, crew)}</span></button><div class="stack">${titleStack(p)}</div>${cell(p, "Avg. place", p.avg.toFixed(2))}${cell(p, "Top 4", fmt(p, 9), "top")}${cell(p, "Win rate", fmt(p, 0), "wins")}<div class="places" data-count="${latestCount}" role="group" aria-label="Last ${latestCount} games, newest first">${p.games
          .slice(0, 20)
          .map((g, slot) => {
            const delta = p.lp.get(g.mid);
            const others = lobbies
              .get(g.mid)
              .filter((e) => e.p !== p)
              .map((e) => name(e.p) + " #" + e.place);
            const label = `${name(p)} · #${g.placement} · ${esc(compName(g))} · ${gameMeta(g)}${delta == null ? "" : " · " + signed(delta) + " LP"}${others.length ? " · " + others.join(" · ") : ""}`;
            return `<button ${others.length ? 'data-lobby="' + esc(g.mid) + '"' : ""} class="place r${g.placement}" title="${label}" aria-label="Open match for ${label}" onclick="event.stopPropagation();recentMatch(${players.indexOf(p)},${slot})">${g.placement}</button>`;
          })
          .join(
            "",
          )}</div><button class="visit-room" title="Visit room" aria-label="Visit ${esc(p.id)} room" onclick="event.stopPropagation();profile(${players.indexOf(p)},4)">${icon("door-open")}</button></div>`,
    )
    .join(
      "",
    )}${sample ? "" : roster.map((p, index) => (players.some((x) => x.id === p.id) ? "" : `<button class="row player waiting" onclick="openRoom(${index})"><span class="rank">–</span><div class="who">${avatar(p)}<div>${name(p)}<sub>#${esc(p.id.split("#")[1])} · 0 games</sub></div></div><span class="empty">${p.games.length ? "No games in this selection" : "No Set 19 games yet"}</span>${icon("door-open")}</button>`)).join("")}</div>`;
}
function highlightLobby(e) {
  const el = e.target.closest(".places [data-lobby]");
  if (!el) return;
  const panel = el.closest(".overview");
  const active = e.type === "pointerover" || e.type === "focusin";
  for (const cell of panel.querySelectorAll("[data-lobby]")) {
    if (cell.dataset.lobby === el.dataset.lobby)
      cell.classList.toggle("same-lobby", active);
  }
}
for (const event of ["pointerover", "pointerout", "focusin", "focusout"])
  document.addEventListener(event, highlightLobby);
const timeLabel = new Intl.DateTimeFormat([], {
  hour: "numeric",
  minute: "2-digit",
}).format;
const dayLabel = new Intl.DateTimeFormat([], { month: "short", day: "numeric" })
  .format;
function dateLabel(ms) {
  return Number.isFinite(new Date(ms).valueOf())
    ? dayLabel(ms) + " · " + timeLabel(ms)
    : "Unknown time";
}
function renderSync() {
  const bar = $("#syncBar");
  if (!bar) return;
  const latest = Math.max(
    ...crew.map((p) => p.games[0]?.endedAt || p.games[0]?.time || -Infinity),
  );
  const status = syncing ? esc(syncProgress) : syncSummary();
  const note =
    (Number.isFinite(latest)
      ? `<span>Latest game ${dateLabel(latest)}</span>`
      : "") + (status ? `<span>${status}</span>` : "");
  bar.innerHTML = `<span class="sync-times">${note}</span>${page === 0 && players.length ? `<button class="jump-history" onclick="jumpHistory()">${icon("scroll-text")}History</button>` : ""}<button class="refresh" onclick="syncAll()" ${syncing ? "disabled" : ""}>${icon("refresh-cw")}${syncing ? "Refreshing…" : "Refresh"}</button>`;
}

let awardQuery = "";
function awardMatches(t) {
  const query = awardQuery.toLowerCase().trim().split(/\s+/);
  const text = [t.name, t.rule, t.kind, ...t.holders.map((p) => p.id)]
    .join(" ")
    .toLowerCase();
  return query.every((word) => text.includes(word));
}
function filterTitles(input) {
  awardQuery = input.value;
  const list = titleView === "Exclusive" ? winners.exclusive : winners.shared;
  let n = 0;
  for (const card of document.querySelectorAll(".titleCard")) {
    const t = list[Number(card.dataset.award)];
    card.hidden = !awardMatches(t);
    if (!card.hidden) n++;
  }
  $("#awardCount").textContent = n + " / " + list.length;
  $("#noTitles").hidden = n !== 0;
}
function awardLibrary(list, exclusive) {
  const found = list.filter(awardMatches).length;
  const hint = exclusive
    ? "3+ games · Ties go to the latest qualifying game, then Riot ID."
    : "3+ games · Showing everyone who qualified.";
  return `<div class="award-tools">
      <div class="match-search">${icon("search")}<input id="awardQuery" type="search" maxlength="90" placeholder="Title, player or rule" aria-label="Search titles" value="${esc(awardQuery)}" oninput="filterTitles(this)"></div>
      <span id="awardCount" role="status">${found} / ${list.length}</span>
      <span>${hint}</span></div>
    <div id="noTitles" class="history-empty" ${found ? "hidden" : ""}>${list.length ? "No matching titles." : "No shared titles earned yet."} ${list.length ? ' <button onclick="clearTitleSearch()">Clear search</button>' : ""}</div>
    <div class="grid award-grid">
    ${list
      .map((t, index) => {
        const detail = (p) => p.titles.find((x) => x.key === t.key)?.detail;
        const contents = t.holders
          .map(
            (p) =>
              `<button class="award-owner" onclick="profile(${players.indexOf(p)},0)" title="View titles for ${esc(p.id)}">${avatar(p)}<b>${name(p)}</b><span>${esc(detail(p))}</span></button>`,
          )
          .join("");
        return `<div class="card titleCard" data-award="${index}" style="--accent:${exclusive ? "#ffda74" : tint[t.kind]}" ${awardMatches(t) ? "" : "hidden"}>
        <div class="badgeLabel">${icon(t.icon)}${exclusive ? "Exclusive" : t.kind}
        ${exclusive ? `<button class="race-open" onclick="openTitleRace(${index})" aria-label="Standings for ${esc(t.name)}">Standings ${icon("chevron-right")}</button>` : ""}</div>
        <h2>${esc(t.name)}</h2><div class="title-rule">${esc(t.rule)}</div><hr>
        ${contents || '<span class="unclaimed">Unclaimed</span>'}</div>`;
      })
      .join("")}</div>`;
}
function openTitleRace(index) {
  const t = winners.exclusive[index];
  const race = titleRace(players, index);
  const first = race.find((r) => r.eligible);
  const tied =
    first && race.filter((r) => r.eligible && r.value === first.value);
  const equalTime =
    tied && tied.filter((r) => r.last === first.last).length > 1;
  const note = !first
    ? "Unclaimed"
    : tied.length > 1
      ? `Tie decided by ${equalTime ? "Riot ID" : "most recent qualifying match"}`
      : "Current holder";
  const rows = race
    .map((r) => {
      const { player: p, eligible, hits, value, last, detail } = r;
      const i = players.indexOf(p);
      const holder = r === first;
      const reason =
        p.n < 3
          ? "Needs 3 games"
          : value == null
            ? "Some games are missing this stat"
            : value === 0
              ? "No qualifying games"
              : !eligible
                ? "Needs two games on one build"
                : holder
                  ? note
                  : value === first.value
                    ? "Tied on score"
                    : `${first.value - value} behind`;
      return `<div class="race-row ${holder ? "leading" : ""}">
        <button class="race-profile" onclick="profile(${i},0)">${avatar(p)}<span>${name(p)}<sub>${reason}</sub></span></button>
        <strong>${holder ? icon("crown") : ""}${esc(detail)}</strong>
        <div class="race-progress"><span style="width:${first && value ? Math.min(100, (100 * value) / first.value) : 0}%"></span></div>
        ${hits.length ? `<button class="race-history" onclick="titleGames(${index},${i})">${hits.length} ${hits.length === 1 ? "game" : "games"} ${icon("chevron-right")}</button>` : ""}
        ${last && hits.length ? `<sub>Latest · ${dateLabel(last)}</sub>` : ""}
      </div>`;
    })
    .join("");
  modal(
    icon(t.icon) + esc(t.name),
    `<div class="race-rule" data-race="${index}">${esc(t.rule)}<sub>At least three games per player. The latest qualifying game breaks ties, followed by Riot ID.</sub></div>${rows}`,
  );
}
function titleGames(index, i) {
  profile(i, 3, false, {
    ...filters(),
    focus: {
      race: index,
      label: winners.exclusive[index].name,
    },
  });
}

function awardsView() {
  const exclusive = titleView === "Exclusive";
  const list = exclusive ? winners.exclusive : winners.shared;
  const showItems = titleView === "Item stats";
  return `<div class="segmented award-tabs">${awardTabs.map((t) => `<button class="${t === titleView ? "active" : ""}" onclick="viewAwards('${t}')">${t === "Set 19 builds" ? "Comp stats" : t}</button>`).join("")}</div>
 ${
   titleView === "Scouting"
     ? scouting.controls(players)
     : titleView === "Records"
       ? views.recordBook(insights(), players)
       : titleView === "Set 19 builds" || showItems
         ? '<div id="buildLibrary">' +
           builds.controls(players, showItems) +
           "</div>"
         : awardLibrary(list, exclusive)
 }
 `;
}
function viewAwards(t) {
  builds.restore();
  titleView = t;
  writeRoute();
  $("#body").innerHTML = awardsView();
  builds.mount($("#buildLibrary"), players);
  scouting.mount($("#scout"), players);
}
function portrait(id, tier) {
  const c = catalog.champions[id];
  if (!c) return "";
  return `<span class="portrait cost${c.cost}" title="${esc(c.name)} · ${c.cost}g"><img loading="lazy" alt="${esc(c.name)}" src="https://ddragon.leagueoflegends.com/cdn/${catalog.patch}/img/tft-champion/${encodeURIComponent(c.icon)}">${tier ? "<span>" + "★".repeat(Math.min(4, Math.max(0, tier))) + "</span>" : ""}</span>`;
}
function guide(c) {
  if (!c.listed)
    return `<span title="No longer on the current Academy tier list">${esc(c.name)} · Archived</span>`;
  return `<a class="guide-link" target="_blank" rel="noopener noreferrer" href="/anvil?comp=${encodeURIComponent(c.slug)}" title="Open ${esc(c.name)} in Anvil" aria-label="Open ${esc(c.name)} in Anvil">${esc(c.name)} ${icon("anvil")}</a>`;
}
function compare() {
  if (pendingPair)
    return '<p class="missing-duel">This pair has no results in your current selection. <button class="more" onclick="clearPair()">Show available matchups</button></p>';
  if (players.length < 2)
    return "Add a second player with games in this queue to compare.";
  if (!players[a] || !players[b]) {
    a = 0;
    b = 1;
  }
  const x = players[a],
    y = players[b],
    d = rivalry(x, y);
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
  const color = (p) => resident(p.id).color;
  const pairs = reports.rivalList(players, insights().pairs, a, b);
  return `<div class="duel-layout" style="--left:${color(x)};--right:${color(y)}">
  <div class="panel duel"><article>${side(a, b)}<button class="switch" aria-label="Swap players" onclick="swap()">${icon("arrow-left-right")}</button>${side(b, a)}</article>
    <h2>${d.n ? `<span>${d.wins}</span> – <span>${d.losses}</span>` : "No shared games"}</h2>
    <div class="caption">${d.n ? `Higher finish · ${d.n} shared ${d.n === 1 ? "game" : "games"}` : "Try another matchup or increase the game count."}</div>
    ${views.duel(d, insights().profiles, reports.duo(d))}
  </div><div class="duel-side">${pairs}
    <div class="panel all-stats">
      <div class="form-header"><h3>${icon("chart-no-axes-column")}All selected games</h3><span>${x.n} / ${y.n} games</span></div>
      <div class="rivals"><button onclick="profile(${a},2)">${name(x)}${icon("arrow-up-right")}</button><button onclick="profile(${b},2)">${name(y)}${icon("arrow-up-right")}</button></div>
      <div class="stats-scroll" role="region" aria-label="All selected game stats" tabindex="0">${metrics(x, y)}</div>
    </div>
  </div></div>`;
}
function choosePair(left, right) {
  if (left === right || !players[left] || !players[right]) return;
  a = left;
  b = right;
  writeRoute();
  const scroll = $(".pair-scroll")?.scrollTop ?? 0;
  receiptFilters[1].offset = 0;
  $("#body").innerHTML = compare() + '<div id="receipts"></div>';
  showReceipts();
  motion.mount();
  if ($(".pair-scroll")) $(".pair-scroll").scrollTop = scroll;
}
function metrics(x, y) {
  return [
    ["Avg. placement", (p) => p.avg.toFixed(2)],
    ["Best top-four streak", (p) => p.best],
    ["Fourths", (p) => p.games.filter((g) => g.placement === 4).length],
    [
      "Contested bot fours",
      (p) => {
        const r = insights().profiles.find((d) => d.p === p);
        return r?.contested ? r.bot + " / " + r.contested : "—";
      },
    ],
    ["Reroll boards", (p) => Math.round((p.reroll / p.n) * 100) + "%"],
    ["Distinct build matches", (p) => p.builds.length],
    ["Featured titles", (p) => featured(p).length],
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
  bingoUI.pause();
  openProfile = null;
  dialog.innerHTML =
    "<article><h2>" +
    title +
    '</h2><button aria-label="Close" onclick="dismissModal()">' +
    icon("x") +
    "</button></article>" +
    html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  motion.mount();
}
function podiumPlayer(index) {
  const i = players.findIndex((p) => p.index === index);
  if (i >= 0) profile(i, 3);
  else openRoom(index, 3);
}
function openRoom(index, tab = 4) {
  const p = crew[index];
  if (!p) return;
  let i = players.findIndex((x) => x.id === p.id);
  if (i < 0 && p.games.length) {
    queue = 0;
    count = 20;
    draw();
    writeRoute();
    i = players.findIndex((x) => x.id === p.id);
  }
  if (i >= 0) return profile(i, tab);
  modal(
    esc(p.id),
    roomView({ ...p, index, titles: [], units: [], builds: [], n: 0 }, -1),
  );
  openProfile = { id: p.id, tab: 4 };
}
function equip(index, key) {
  const choice = rooms[index]?.looks.find((l) => l.key === key && l.unlocked);
  if (!choice) return;
  const pos = dialog.scrollTop;
  const dim = !!$(".bedroom.dim");
  remember("look-" + crew[index].id, key);
  draw();
  openRoom(index);
  $(".collection").open = true;
  if (dim) $(".lamp").click();
  dialog.scrollTop = pos;
  $(".collection [aria-pressed=true]").focus({ preventScroll: true });
}
function roomView(p, i) {
  const { color, index } = resident(p.id);
  const nick = name(p);
  const titles = featured(p);
  const pinned = titles[0];
  const favorite = p.builds[0];
  const progress = rooms[p.index];
  const { look, wins, best, rival, looks, messy } = progress;
  return `<div class="room-wrap">
    <div class="bedroom" style="--coat:${color}">
      ${bedroom(index, progress, p.rating)}
      ${
        rival
          ? `<button class="rival-frame" onclick="openRoom(${rival.index})" title="${esc(rival.other.id)} · Outplaced ${rival.ahead} times" aria-label="Visit ${esc(rival.other.id)} · ${rival.ahead} wins, ${rival.behind} losses">
        ${avatar(rival.other)}<span class="rival-score">${rival.ahead}–${rival.behind}</span></button>`
          : ""
      }
      <button class="room-medal" ${pinned ? `onclick="profile(${i},0)" title="${esc(pinned.rule)}"` : "disabled"}>
        ${icon(pinned?.icon ?? "lock")}<span>${pinned ? esc(pinned.name) : "No titles yet"}</span>
      </button>
      <div class="shelf">${[0, 1, 2]
        .map((k) => {
          const unit = p.units[k];
          const title = unit
            ? catalog.champions[unit.key].name + " · " + unit.count + " games"
            : "Empty stand";
          return `<button class="figurine" title="${esc(title)}" aria-label="${esc(title)}" ${unit ? `onclick="profile(${i},1)"` : "disabled"}>${unit ? portrait(unit.key) : icon("star")}<span>${unit ? unit.count + "×" : "—"}</span></button>`;
        })
        .join("")}</div>
      <button class="monitor" ${favorite ? `onclick="profile(${i},1)"` : "disabled"}><span>${favorite ? "MAIN COMP · " + favorite.count + "×" : "OFFLINE"}</span>${favorite ? esc(favorite.key.name) : "—"}</button>
      <button class="resident" data-motion onclick="motionToggle()">${mascot(p.id, false, look)}</button>
      <button class="lamp" aria-label="Toggle desk lamp" aria-pressed="true" onclick="this.setAttribute('aria-pressed',!this.closest('.bedroom').classList.toggle('dim'))"></button>
    </div>
    <div class="room-nav">
      <button aria-label="Previous room" onclick="openRoom(${(p.index + crew.length - 1) % crew.length})">${icon("arrow-left")}</button>
      <strong>${nick}’s room</strong>
      <button aria-label="Next room" onclick="openRoom(${(p.index + 1) % crew.length})">${icon("arrow-right")}</button>
    </div>
    ${
      p.n
        ? `<div class="room-tags">${titles.slice(0, 3).map(tag).join("")}
      <button class="see-titles" onclick="profile(${i},0,true)">All titles ${icon("chevron-right")}</button></div>`
        : "<p>No Set 19 games yet.</p>"
    }
    <details class="collection"><summary>${icon("shirt")}Wardrobe <strong>${looks.filter((l) => l.unlocked).length}/${looks.length}</strong>${icon("chevron-down")}</summary>
      <div class="closet">${looks
        .map(
          (
            l,
          ) => `<button onclick="equip(${p.index},'${l.key}')" aria-pressed="${l.key === look}" ${l.unlocked ? "" : "disabled"}>
        ${icon(!l.unlocked ? "lock" : l.key === look ? "check" : "shirt")}${l.label}<sub>${l.rule}</sub></button>`,
        )
        .join("")}</div>
      <div class="collection-stats">${icon("trophy")}${wins} wins · Best top-four streak ${best}${messy ? " · 3 bot fours, room’s a mess" : ""}</div>
      ${rival ? `<div class="collection-stats">${icon("frame")}Most outplaced · ${name(rival.other)} · ${rival.ahead}–${rival.behind}</div>` : ""}
    </details></div>`;
}
function profile(i, tab = 4, expand = false, historyState = filters()) {
  const p = players[i];
  const labels = ["Titles", "Boards", "Stats", "History", "Room"];
  const content = [
    () => titleList(p, i, expand),
    () => boards(p),
    () => reports.form(p, crew[p.index].games, queue, count, i) + metrics(p),
    () =>
      `<div class="profile-history">${progress.panel(p, crew, historyState, sample)}${historyState.run ? `<button class="current-run">${esc(progress.scope(p, crew, historyState).label)} · All queues ${icon("x")}</button>` : ""}${historyUI.toolbar(historyState)}<div class="history-rows"></div></div>`,
    () => roomView(p, i),
  ];
  modal(
    esc(p.id),
    `<div class="caption profile-actions"><span>${sample ? "Demo · " : ""}${p.n} games${p.rating ? " · " + esc(p.rating.label) : ""}</span>
  ${!sample && publicHandle(p) ? `<button class="profile-share" title="Copy profile link" aria-label="Copy profile link" onclick="copyProfile(${i},${tab},this)">${icon("link")}<span>Copy link</span></button>` : ""}
  ${players.length > 1 ? `<button class="dark" onclick="challenge(${i})">${icon("swords")}Compare</button>` : ""}</div>
  <div class="segmented profile-tabs">${[4, 0, 1, 2, 3].map((j) => `<button class="${tab === j ? "active" : ""}" onclick="profile(${i},${j})">${labels[j]}</button>`).join("")}</div>
  ${content[tab]()}`,
  );
  openProfile = { id: p.id, tab };
  if (tab === 3) {
    profileHistory = historyState;
    const runList = dialog.querySelector(".run-list");
    runList.ontoggle = () => {
      historyState.expanded = runList.open;
    };
    dialog.querySelector(".climb").onclick = (e) => {
      const mark = e.target.closest(".set-mark,.clear-mark");
      if (mark && !sample) {
        setMark(p, crew, mark.classList.contains("set-mark"));
        const panel = $("#standings .overview");
        if (panel) panel.outerHTML = table();
        profile(
          i,
          3,
          false,
          historyState.run === "checkpoint"
            ? filters()
            : { ...historyState, seen: false },
        );
        return;
      }
      const group = e.target.closest("[data-group]")?.dataset.group;
      if (group) {
        historyState.friends = group === "friends";
        for (const btn of runList.querySelectorAll("[data-group]"))
          btn.setAttribute("aria-pressed", btn.dataset.group === group);
        for (const body of runList.querySelectorAll("[data-split]"))
          body.hidden = body.dataset.split !== group;
        return;
      }
      const target = e.target.closest("[data-run]");
      if (target)
        profile(i, 3, false, {
          ...filters(),
          run: target.dataset.run,
          friends: historyState.friends,
        });
    };
    const clear = dialog.querySelector(".current-run");
    if (clear) clear.onclick = () => profile(i, 3);
    const focus = historyState.focus;
    if (focus?.race != null) {
      const [candidate] = titleRace([p], focus.race);
      focus.mids = new Set(candidate.hits.map((game) => game.mid));
    }
    historyUI.bind(
      dialog.querySelector(".profile-history"),
      profileHistory,
      paintProfileHistory,
    );
    paintProfileHistory();
    if (!historyState.seen && !historyState.focus) {
      const first = dialog.querySelector(".game");
      if (first) first.open = true;
    }
    historyState.seen = true;
  }
}
function titleList(p, i, expand) {
  if (p.n < 3) return "Play three games to unlock titles.";
  if (!p.titles.length) return "No titles in these games.";
  const first = featured(p);
  const remaining = p.titles.filter((t) => !first.includes(t));
  const line = (
    t,
  ) => `<button class="earned" aria-label="Pin ${esc(t.name)}" aria-pressed="${pins[p.id] === t.key}" onclick="pin(${i},${p.titles.indexOf(t)})">
    <div>${tag(t)}<div>${esc(t.rule)}</div></div><strong>${esc(t.detail)}</strong>${icon(pins[p.id] === t.key ? "pin-off" : "pin")}</button>`;
  return `<div class="caption">Featured · ${first.length}/6 <span>Pin a title to display it in your room</span></div>
  ${first.map(line).join("")}
  ${
    remaining.length
      ? `<details class="title-archive" ${expand ? "open" : ""}><summary>More earned titles (${remaining.length})</summary>
    ${remaining.map(line).join("")}</details>`
      : ""
  }`;
}
function pin(i, j) {
  const p = players[i],
    key = p.titles[j].key;
  if (pins[p.id] === key) delete pins[p.id];
  else pins[p.id] = key;
  remember("titles", JSON.stringify(pins));
  const scroll = dialog.scrollTop;
  draw();
  profile(
    players.findIndex((x) => x.id === p.id),
    0,
    !!$(".title-archive[open]"),
  );
  dialog.scrollTop = scroll;
}
function boards(p) {
  function list(group, render) {
    const rows = p[group];
    return (
      rows
        .slice(0, 8)
        .map(
          (r, row) =>
            `<div class="boardRow">${render(r.key)}<button class="board-games" aria-label="View ${r.count} matches for ${esc(group === "builds" ? r.key.name : (catalog.champions[r.key]?.name ?? r.key))}" onclick="viewBoardGames(${players.indexOf(p)},'${group}',${row})">${r.count}× ${icon("chevron-right")}</button><strong>#${r.avg.toFixed(2)}</strong></div>`,
        )
        .join("") || "No matches"
    );
  }
  return `<h3>Estimated builds</h3><div class="caption">Patch ${catalog.version} · Games / avg. place</div>
  ${list("builds", (c) => `<div>${guide(c)}<sub>${esc(c.style)}</sub></div>`)}
  <div class="holder-actions"><h3>Most built</h3><button onclick="openItems(${players.indexOf(p)})">Item stats ${icon("arrow-up-right")}</button></div>${list("units", (id) => `<div>${portrait(id)}${esc(catalog.champions[id].name)}</div>`)}
  <h3>3★ rerolls</h3>${list("rolls", (id) => `<div>${portrait(id)}${esc(catalog.champions[id].name)}</div>`)}
  <h3>Traits · 3+ units</h3>${list("traits", esc)}
  <details><summary>How boards are scored</summary><p>Builds are estimates based on final units and itemized carries. Reroll counts two low-cost three-stars, one with at least two items, or an itemized reroll guide carry. Riot doesn’t report shop clicks.</p></details>`;
}
function gameMeta(g) {
  return (
    (g.time ? dateLabel(g.endedAt ?? g.time) : esc(g.mid)) +
    " · " +
    (g.queue === 1100 ? "Ranked" : "Normal")
  );
}
function compName(g) {
  if (g.comp) return g.comp.name;
  const unit = g.units.find((u) => u.items >= 2 || u.tier >= 3);
  const champ = unit && catalog.champions[championId(unit.character_id)];
  return champ ? champ.name + " flex" : "Flex";
}
function gear(u) {
  return `<span class="gear">${(u.itemNames ?? [])
    .map((id) => {
      const item = Object.hasOwn(items, id) ? items[id] : null;
      if (!item) return `<span title="${esc(id)}">◆</span>`;
      const src = item[1]
        ? `https://ddragon.leagueoflegends.com/cdn/${catalog.patch}/img/tft-item/${encodeURIComponent(item[1])}`
        : `https://assets.tftacademy.com/items/${encodeURIComponent(id)}.webp`;
      return `<img loading="lazy" title="${esc(item[0])}" alt="${esc(item[0])}" src="${src}" onerror="this.hidden=true">`;
    })
    .join("")}</span>`;
}
function gameDetails(player, g, inline = false) {
  const delta = player.lp?.get(g.mid);
  const rank = player.readings?.get(g.mid);
  const change =
    delta != null && rank?.before?.label && rank.after?.label
      ? `<div class="rank-change"><span>${esc(rank.before.label)}</span>${icon("arrow-right")}<span>${esc(rank.after.label)}</span>${rank.inferred ? "<small>From next ranked start</small>" : ""}</div>`
      : "";
  const targets =
    !inline &&
    (profileHistory.focus?.scout
      ? holdings(g).get(profileHistory.focus.scout.id)?.units
      : wearers(g, profileHistory.focus?.gear));
  const mini = g.units
    .map((u) => portrait(championId(u.character_id), u.tier))
    .join("");
  const units = g.units
    .map((u) => {
      const id = championId(u.character_id);
      const label = esc(catalog.champions[id]?.name ?? u.character_id);
      return `<span class="unit${targets && targets.has(u) ? " found-gear" : ""}">${portrait(id, u.tier) || '<span class="unknown">' + u.tier + "★</span>"}<span>${label}</span>${gear(u)}</span>`;
    })
    .join("");
  const info = [
    "Lv " + g.level,
    g.reroll ? "Reroll" : "",
    g.gold_left == null ? "" : g.gold_left + "g",
    g.total_damage_to_players == null ? "" : g.total_damage_to_players + " dmg",
  ]
    .filter(Boolean)
    .join(" · ");
  const comp = esc(compName(g));
  return `<details class="game" data-board="${esc([inline, player.id, g.mid].join("/"))}">
    <summary>${chip(g.placement)}<span>${inline ? name(player) : comp}<sub>${inline ? comp : gameMeta(g)} ${delta != null ? `<span class="${delta >= 0 ? "up" : "down"}">${signed(delta)} LP</span>` : ""}</sub></span>${icon("chevron-down")}<span class="mini-board">${mini}</span></summary>
    <div class="board">${units}</div>${change}
    <div class="caption"><span>${info}</span>${reviews.button(player, g)}${inline ? "" : historyUI.mark(g.mid, savedGames())}${inline && players.includes(player) ? `<button onclick="profile(${players.indexOf(player)},3)">History ${icon("arrow-up-right")}</button>` : g.comp ? guide(g.comp) : ""}</div>
  </details>`;
}

const historyUI = historyControls({ esc, icon, options });
const marks = [bookmarks(), bookmarks(true)];
const savedGames = () => marks[Number(sample)];
const receiptFilters = [filters(), filters()];
let profileHistory = filters();
let displayedMatches = [];
const PAGE_SIZE = 12;

function paintProfileHistory() {
  const root = dialog.querySelector(".profile-history");
  if (!root || !openProfile) return;
  const player = players.find((p) => p.id === openProfile.id);
  const state = profileHistory;
  const keep = matchFilter(state, savedGames());
  const source = state.run
    ? progress.scope(player, crew, state).games.map(analyzed)
    : player.games;
  const games = source.filter((game) =>
    keep({ mid: game.mid, entries: [{ player, game }] }),
  );
  if (state.offset >= games.length) state.offset = 0;
  const end = Math.min(state.offset + PAGE_SIZE, games.length);
  const rows = root.querySelector(".history-rows");
  rows.innerHTML = games.length
    ? progress.summary(games, player) +
      pager(state.offset, end, games.length) +
      games
        .slice(state.offset, end)
        .map((game) => gameDetails(player, game))
        .join("")
    : historyUI.empty(state);
  if ((state.focus?.gear || state.focus?.scout) && games.length)
    rows.querySelector(".game").open = true;
  for (const button of rows.querySelectorAll("[data-shift]"))
    button.onclick = () => {
      state.offset += Number(button.dataset.shift) * PAGE_SIZE;
      paintProfileHistory();
      dialog.scrollTop = 0;
      rows.querySelector(".pager").focus({ preventScroll: true });
    };
}
function pager(start, end, total) {
  return `<div class="pager" tabindex="-1"><span role="status">${total ? `${start + 1}–${end} of ${total}` : "0 games"}</span>
  <button aria-label="Newer games" data-shift="-1" ${!start ? "disabled" : ""}>${icon("chevron-left")}</button>
  <button aria-label="Older games" data-shift="1" ${end >= total ? "disabled" : ""}>${icon("chevron-right")}</button></div>`;
}
function viewBoardGames(i, group, row) {
  const { key } = players[i][group][row];
  const label =
    group === "builds"
      ? key.name
      : group === "traits"
        ? key
        : catalog.champions[key].name +
          (group === "rolls" ? " 3★" : " · built");
  profile(i, 3, false, { ...filters(), focus: { group, key, label } });
}
function recentMatch(index, slot) {
  const mid = players[index]?.games[slot]?.mid;
  if (mid) showMatch(matchHistory(crew).find((m) => m.mid === mid));
}
document.addEventListener("click", (e) => {
  const button = e.target.closest(".bookmark");
  if (!button) return;
  const mid = button.dataset.mid;
  const saved = savedGames();
  saved.toggle(mid);
  for (const other of document.querySelectorAll(".bookmark")) {
    if (other.dataset.mid !== mid) continue;
    other.setAttribute("aria-pressed", saved.has(mid));
    other.title = saved.has(mid) ? "Remove saved match" : "Save match";
    other.setAttribute("aria-label", other.title);
  }
  if ($("#receipts") && receiptFilters[page].onlySaved) paintReceipts();
  if (profileHistory.onlySaved) paintProfileHistory();
});
function challenge(i) {
  dialog.close();
  b = i === a ? b : a;
  a = i;
  routePage(1);
}

let selectedMatches = [];
function matches() {
  return displayedMatches;
}
function showReceipts() {
  if (page === 1 && pendingPair) return;
  const state = receiptFilters[page];
  const box = $("#receipts");
  if (!players.some((p) => p.id === state.player) && state.player !== "shared")
    state.player = "";
  selectedMatches =
    page === 1
      ? matchHistory([players[a], players[b]].filter(Boolean), true)
      : matchHistory(players);
  if (page === 1 && !selectedMatches.length) return;
  box.innerHTML = `<article><h2>${icon("scroll-text")}Match history</h2><div class="receipt-pages"></div></article>
    <div class="receipt-list">${historyUI.toolbar(state, page === 0 ? players : null)}<div class="grid"></div></div>`;
  historyUI.bind(box.querySelector(".receipt-list"), state, paintReceipts);
  paintReceipts();
}
function paintReceipts() {
  const box = $("#receipts");
  if (!box?.querySelector(".receipt-pages")) return;
  const state = receiptFilters[page];
  const list = selectedMatches.filter(matchFilter(state, savedGames()));
  displayedMatches = list;
  if (state.offset >= list.length) state.offset = 0;
  const start = state.offset;
  const end = Math.min(start + 3, list.length);
  box.querySelector(".receipt-pages").innerHTML = pager(
    start,
    end,
    list.length,
  );
  for (const button of box.querySelectorAll("[data-shift]")) {
    button.onclick = () => {
      state.offset += Number(button.dataset.shift) * 3;
      paintReceipts();
      const next =
        box.querySelector(
          '[data-shift="' + button.dataset.shift + '"]:enabled',
        ) || box.querySelector(".pager");
      next.focus({ preventScroll: true });
    };
  }
  box.querySelector(".grid").innerHTML =
    list
      .slice(start, end)
      .map(
        (m, i) => `<div class="card slip">
    <div class="caption"><span>${gameMeta(m.entries[0].game)}</span>
      ${historyUI.mark(m.mid, savedGames())}
      <button onclick="openReceipt(${i + start})" aria-label="Open match recap">${icon("expand")}</button>
      <button onclick="saveCard(${i + start})" aria-label="Download match card">${icon("image-down")}</button>
      <button onclick="copyReceipt(${i + start},this)" aria-label="Copy match receipt">${icon("copy")}</button></div>
    <h3>${esc(receipt(m))}</h3>
    ${m.entries.map(({ player, game }) => gameDetails(player, game, true)).join("")}</div>`,
      )
      .join("") || historyUI.empty(state);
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
        compName(game) +
        (game.gold_left == null ? "" : " · " + game.gold_left + "g"),
    ),
  ].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
    setTimeout(() => {
      button.innerHTML = icon("copy");
    }, 1600);
  } catch {
    prompt("Copy match receipt", text);
  }
}
const checks = new WeakMap();
let syncProgress = "";
function syncRows() {
  return roster
    .map((p, i) => {
      const last = p.games[0];
      const state = checks.get(p);
      const label = state?.busy
        ? "Checking…"
        : state?.message ||
          (p.source === "Import" ? "Local import" : "Saved history");
      const stamp = state?.time ? " · " + timeLabel(state.time) : "";
      const meta = last
        ? `${p.games.length} ${p.games.length === 1 ? "game" : "games"} · Latest ${dateLabel(last.endedAt || last.time)}`
        : "No games yet";
      return `<div class="sync-player">
      ${avatar(p)}<div><strong>${esc(p.id)}</strong>
      <sub>${meta}</sub><span class="check-note ${state?.issue ? "issue" : state?.busy ? "pending" : ""}">${esc(label + stamp)}</span></div>
      <button class="sync-one" aria-label="${state?.issue ? "Retry" : "Sync"} ${esc(p.id)}" onclick="sync(${i})" ${state?.busy ? "disabled" : ""}>${state?.issue ? "Retry" : "Sync"}</button>
      <button class="remove-one" aria-label="Remove ${esc(p.id)}" onclick="removePlayer(${i})">${icon("trash-2")}</button>
    </div>`;
    })
    .join("");
}
function syncSummary() {
  const issues = roster.filter((p) => checks.get(p)?.issue).length;
  if (issues)
    return `<button class="check-issues" onclick="manage()">${issues} ${issues === 1 ? "player needs" : "players need"} attention ${icon("chevron-right")}</button>`;
  return esc(syncStatus);
}
function paintChecks() {
  const list = $("#syncPlayers");
  if (list) {
    const focus = list.contains(document.activeElement)
      ? document.activeElement.getAttribute("aria-label")
      : null;
    list.innerHTML = syncRows();
    if (focus)
      Array.from(list.querySelectorAll("button"))
        .find((b) => b.getAttribute("aria-label") === focus)
        ?.focus({ preventScroll: true });
  }
  if ($("#syncSquad")) {
    $("#syncSquad").disabled = syncing;
    $("#syncSquad").textContent = syncing ? syncProgress : "Sync squad";
  }
}
function showCheckProgress() {
  paintChecks();
  if ($("#syncBar")) {
    renderSync();
  }
}
function manage() {
  modal(
    "Manage squad",
    `<div class="check-bar"><span>Set 19 · Ranked and normal games</span>${roster.length ? '<button id="syncSquad" class="dark" onclick="syncAll()">Sync squad</button>' : ""}</div>
<form><input required placeholder="Name#TAG" aria-label="Riot ID" maxlength="42" pattern="[^#]+#[^#]+"><select aria-label="Region">${options(
      ["americas", "europe", "asia", "sea"].map((s) => [s, s]),
      "americas",
    )}</select><button class="dark" >Add & sync</button></form>
<details><summary>Import Riot match files</summary>Enter the Riot ID above and the player’s PUUID below. Choose one or more TFT Match-v1 JSON files.<input id="uuid" placeholder="PUUID"><input type="file" multiple accept=".json" id="files"></details>
<p id="msg" role="status"></p><div id="syncPlayers"></div>
<p>Public squad matches sync across devices. Imports, extra players and room settings stay in this browser.</p>
<button class="dark" onclick="toggleDemo()">${sample ? "Show my squad" : "Show demo squad"}</button> <button onclick="share()">Copy squad link</button>`,
  );
  paintChecks();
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
            patch: info.game_version?.match(/\b19\.\d+/)?.[0],
            queue: info.queue_id,
          });
      }
      save(...fields(), games);
      persist();
    } catch {
      $("#msg").textContent =
        "Check your Riot ID, PUUID and standard TFT match files.";
    }
  };
}
const fields = () => [$("form input").value.trim(), $("form select").value];
function persist() {
  storeRoster(roster);
  a = 0;
  b = 1;
  sample = false;
  draw();
  manage();
}
function save(
  id,
  region,
  games,
  source = "Import",
  rating,
  archiveTotal,
  meta = {},
) {
  if (!/^[^#]+#[^#]+$/.test(id) || (source === "Import" && !games.length))
    throw Error("Check Riot ID or recent standard games.");
  const old = roster.find((p) => p.id.toLowerCase() === id.toLowerCase());
  const clean = games.map(
    ({
      mid,
      time,
      endedAt,
      patch,
      before,
      contested,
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
        ![time, queue, placement, level].every(Number.isFinite) ||
        (gold_left != null && !Number.isFinite(gold_left)) ||
        !Number.isInteger(placement) ||
        placement < 1 ||
        placement > 8
      )
        throw Error("Invalid match");
      return {
        mid,
        time,
        patch: typeof patch === "string" ? patch : undefined,
        before: Number.isFinite(before?.score)
          ? { score: before.score, label: String(before.label) }
          : undefined,
        contested: Array.isArray(contested) ? contested.map(String) : undefined,
        endedAt: Number.isFinite(endedAt) ? endedAt : undefined,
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
          items: Math.max(
            u.itemNames?.length ?? 0,
            Array.isArray(u.items) ? u.items.length : Number(u.items) || 0,
          ),
          itemNames: Array.isArray(u.itemNames)
            ? u.itemNames.filter((id) => typeof id === "string").slice(0, 4)
            : undefined,
          character_id: String(u.character_id),
        })),
      };
    },
  );
  const merged = mergeGames(old?.region === region ? old.games : [], clean);
  const oldRank =
    old?.region === region
      ? merged.findIndex((g) => g.mid === old.ratingMid)
      : -1;
  const newRank = merged.findIndex((g) => g.mid === meta.ratingMid);
  const keepRank =
    old?.region === region &&
    (!rating || (oldRank >= 0 && (newRank < 0 || newRank > oldRank)));
  const p = {
    id,
    region,
    source,
    rating: keepRank ? old.rating : rating,
    ratingMid: keepRank ? old.ratingMid : meta.ratingMid,
    after: {
      ...(old?.region === region ? old.after : {}),
      ...meta.after,
      ...(rating && meta.ratingMid ? { [meta.ratingMid]: rating } : {}),
    },
    archiveTotal:
      archiveTotal ?? (old?.region === region ? old.archiveTotal : 0),
    synced: new Date().toISOString(),
    games: merged,
  };
  if (samePlayerUpdate(old, p)) return;
  if (old) Object.assign(old, p);
  else roster.push(p);
}
const pending = new Map();
function fetchGames(id, region, page = 1) {
  const key = region + "/" + id.toLowerCase() + "/" + page;
  if (!pending.has(key)) {
    const q = new URLSearchParams({ id, region, t: Date.now() });
    if (page > 1) q.set("page", page);
    const req = fetch("/api/sync?" + q, {
      cache: "no-store",
      signal: AbortSignal.timeout(120000),
    })
      .then(async (r) => {
        if (!r.ok) throw Error("Match service unavailable.");
        const data = await r.json();
        if (data.error) throw Error(data.error);
        return data;
      })
      .finally(() => pending.delete(key));
    pending.set(key, req);
  }
  return pending.get(key);
}
function redrawMatches() {
  storeRoster(roster);
  if (sample) return paintChecks();
  const scroll = dialog.scrollTop;
  // An open recap can show the same board as the history behind it.
  const boardKey = (el) => `${dialog.contains(el)}:${el.dataset.board}`;
  const openBoards = [...document.querySelectorAll(".game[open]")];
  const expanded = new Set(openBoards.map(boardKey));
  const reviewing = new Set(
    [...document.querySelectorAll(".game .review-box")].map((box) =>
      boardKey(box.closest(".game")),
    ),
  );
  const active = document.activeElement;
  const liveRecap = dialog.open && dialog.querySelector(".recap-actions");
  const restoreRecap = liveRecap && recapState(active);
  const searchId =
    ["find", "awardQuery", "scoutFind"].includes(active?.id) && active.id;
  const field =
    active?.closest(".history-tools") &&
    (active.closest("dialog") ? "dialog" : "#receipts");
  const caret =
    (searchId || field) && active.type === "search"
      ? [active.selectionStart, active.selectionEnd]
      : null;
  draw(true);

  const race = dialog.querySelector(".race-rule")?.dataset.race;
  if (liveRecap) {
    refreshRecap();
  } else if (dialog.open && race != null) {
    openTitleRace(Number(race));
    dialog.scrollTop = scroll;
  } else if (dialog.open && openProfile) {
    const i = players.findIndex((p) => p.id === openProfile.id);
    if (i !== -1)
      profile(i, openProfile.tab, !!$(".title-archive[open]"), profileHistory);
    else if (
      openProfile.tab === 4 &&
      roster.some((p) => p.id === openProfile.id && !p.games.length)
    )
      openRoom(roster.findIndex((p) => p.id === openProfile.id));
    else dialog.close();
    dialog.scrollTop = scroll;
  }
  if (searchId) {
    const target = document.getElementById(searchId);
    target?.focus({ preventScroll: true });
    if (caret) target?.setSelectionRange(...caret);
  } else if (field) {
    const target = $(
      field +
        " .history-tools " +
        (caret
          ? "input"
          : active.id
            ? "#historyFilter"
            : "." + active.classList[0]),
    );
    target?.focus({ preventScroll: true });
    if (caret) target?.setSelectionRange(...caret);
  }
  for (const el of document.querySelectorAll(".game")) {
    const key = boardKey(el);
    if (expanded.has(key)) el.open = true;
    if (reviewing.has(key) && !el.querySelector(".review-box")) {
      const control = el.querySelector(".review-toggle");
      if (control) reviews.toggle(control);
    }
  }
  if (restoreRecap) restoreRecap(scroll);
  paintChecks();
}
async function updatePlayer(id, region) {
  const initial = roster.find((p) => p.id.toLowerCase() === id.toLowerCase());
  const previous = initial?.games;
  const data = await fetchGames(id, region);
  const { source, games, partial, rating, archive } = data;
  const pages = archivePages(
    archive,
    Math.max(
      data.archiveTotal ?? 0,
      initial?.region === region ? (initial.archiveTotal ?? 0) : 0,
    ),
  );
  const older = [];
  let missing = false;
  for (const page of pages) {
    try {
      const batch = await fetchGames(id, region, page);
      older.push(...batch.games);
    } catch {
      missing = true;
      break;
    }
  }
  // Do not undo removals, imports or region changes made while waiting.
  const current = roster.find((p) => p.id.toLowerCase() === id.toLowerCase());
  if (current !== initial || current?.games !== previous) return null;
  const stale =
    initial?.region === region &&
    previous.length &&
    (!games.length ||
      (games[0].mid !== previous[0].mid && previous[0].time > games[0].time));
  save(
    id,
    region,
    [...older, ...games],
    source ?? "Archive",
    rating,
    missing
      ? undefined
      : Math.max(
          archive?.total ?? 0,
          data.archiveTotal ?? 0,
          initial?.region === region ? (initial.archiveTotal ?? 0) : 0,
        ),
    data,
  );
  if (data.stored === false) return "local copy only";
  if (missing) return "older games pending";
  return stale ? "kept newer saved games" : partial ? "partial update" : "";
}
async function checkedUpdate(id, region) {
  const find = () =>
    roster.find((p) => p.id.toLowerCase() === id.toLowerCase());
  const p = find();
  const before = p?.games;
  const request = { busy: true };
  if (p) checks.set(p, request);
  try {
    const note = await updatePlayer(id, region);
    const current = find();
    if (!current || note === null) return;
    const added = Math.max(0, current.games.length - (before?.length ?? 0));
    checks.set(current, {
      issue: !!note,
      message: note || (added ? `${added} added` : "Checked"),
      time: Date.now(),
    });
    return note;
  } catch (error) {
    if (p && p.games === before && checks.get(p) === request)
      checks.set(p, { issue: true, message: "Check failed", time: Date.now() });
    throw error;
  } finally {
    if (p && checks.get(p) === request) checks.delete(p);
  }
}
async function syncAll(automatic = false) {
  if (syncing) return;
  const targets = roster.filter((p) => !automatic || p.source !== "Import");
  if (!targets.length) return;
  const msg = automatic ? null : $("#msg");
  if (msg) msg.textContent = "Refreshing…";
  syncing = true;
  let painted = roster.map((p) => p.games);
  let count = 0,
    timer;
  function flush() {
    timer = undefined;
    if (
      painted.length !== roster.length ||
      roster.some((p, i) => painted[i] !== p.games) ||
      renderedDay !== new Date().toDateString() ||
      (!syncing && page === 4 && !currentSession)
    ) {
      painted = roster.map((p) => p.games);
      redrawMatches();
      if (syncing) openLinkedView(true);
    } else showCheckProgress();
  }
  const progress = () => `Checking ${count} of ${targets.length}`;
  syncProgress = progress();
  const jobs = targets.map(async (p) => {
    try {
      return await checkedUpdate(p.id, p.region);
    } finally {
      count++;
      syncProgress = progress();
      // Coalesce nearly simultaneous checks, but publish new games before
      // a slower provider or a long archive backfill finishes.
      timer ??= setTimeout(flush, 350);
    }
  });
  showCheckProgress();
  try {
    await Promise.allSettled(jobs);
    syncStatus = "Checked " + timeLabel(Date.now());
    if (msg?.isConnected)
      msg.textContent = roster.some((p) => checks.get(p)?.issue)
        ? "Check individual players below."
        : syncStatus;
  } finally {
    clearTimeout(timer);
    syncing = false;
    flush();
  }
}
async function sync(i) {
  const [id, region] = i < 0 ? fields() : [roster[i].id, roster[i].region];
  const msg = $("#msg");
  msg.textContent = "Syncing " + id + "…";
  const submit = $("form button");
  if (i < 0) submit.disabled = true;
  try {
    const request = checkedUpdate(id, region);
    paintChecks();
    const note = await request;
    syncStatus = "";
    redrawMatches();
    if (msg.isConnected && dialog.open) {
      if (i < 0 && id === fields()[0] && region === fields()[1]) manage();
      $("#msg").textContent = note ? id + " · " + note : "Synced " + id + ".";
    }
  } catch (e) {
    msg.textContent = e.message;
    showCheckProgress();
  } finally {
    if (i < 0) submit.disabled = false;
  }
}
async function share() {
  const url =
    location.origin +
    "/" +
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

function writeRoute(push = false) {
  const session =
    sessionId && currentSession?.rounds.every(linkable) ? sessionId : null;
  const path = dashboardPath({
    page,
    standingsView,
    queue,
    count,
    titleView,
    build: sample ? null : builds.selection(titleView),
    scout: sample || titleView !== "Scouting" ? null : scouting.selection(),
    sessionId: sample ? null : session,
    bingo,
    through: !sample && session ? through : null,
    duel: sample ? null : [players[a], players[b]],
  });
  if (path === location.pathname + location.search + location.hash) return;
  history[push ? "pushState" : "replaceState"](null, "", path);
}
function switchBingo(show) {
  if (bingo === show) return;
  bingo = show;
  through = null;
  bingoUI.reset();
  renderPage();
  writeRoute(true);
  $('.session-switch [aria-pressed="true"]')?.focus({ preventScroll: true });
}
function routePage(i, showBingo = false) {
  bingo = showBingo;
  through = null;
  bingoUI.reset();
  const change = page !== i;
  if (change && page === 2) builds.restore();
  page = i;
  pendingPair = null;
  sessionId = null;
  draw();
  writeRoute(change);
  window.scrollTo(0, 0);
}
function pickSession(index) {
  const group = groupList[index];
  if (!group) return;
  sessionId = group.id;
  through = null;
  bingoUI.reset();
  draw();
  writeRoute();
}
function openLinkedView(waiting = false) {
  if (dialog.open || sample || page !== 0) return;
  const request = decodeRoute(location.search);
  if (request.daily) return five.open(request.daily);
  if (request.match) {
    const match = matchHistory(crew).find((m) => m.mid === request.match);
    if (match) showMatch(match);
    else if (!waiting)
      modal(
        "Match unavailable",
        "<p>This match is missing from your squad’s saved history.</p>",
      );
  }
  if (request.profile) {
    const i = players.findIndex(
      (p) => p.id === request.profile && publicHandle(p),
    );
    const index = crew.findIndex(
      (p) => p.id === request.profile && publicHandle(p),
    );
    if (i >= 0) profile(i, request.tab);
    else if (index >= 0 && !crew[index].games.length && request.tab === 4)
      openRoom(index);
    else if (!waiting)
      modal(
        esc(request.profile),
        index === -1
          ? "<p>This player is missing from your squad.</p>"
          : `<p>No games in this selection.</p><button class="dark" onclick="openRoom(${index})">Visit room</button>`,
      );
  }
}
window.addEventListener("popstate", () => {
  const route = decodeRoute(location.search);
  if (dialog.open) dialog.close();
  page = route.page;
  standingsView = route.standingsView;
  sheet.reset();
  sessionId = route.sessionId;
  bingo = route.bingo;
  through = route.through;
  bingoUI.reset();
  pendingPair = route.duel;
  count = route.count;
  queue = route.queue;
  titleView = route.titleView;
  builds.restore(titleView, route.build);
  scouting.reset(route.scout?.id, route.scout?.scope);
  draw();
  openLinkedView(syncing);
});
function copyProfile(index, tab, button) {
  const player = players[index];
  if (!publicHandle(player) || sample) return;
  const path = dashboardPath({ player, tab, queue, count });
  return copyUrl(new URL(path, location.origin), button);
}
async function copyGameLink(kind, button) {
  bingoUI.pause();
  const url = new URL("/", location.origin);
  const mid = kind === "session" ? currentSession.id : modalEntries.mid;
  if (!publicMid(mid)) return;
  url.searchParams.set(kind, mid);
  if (kind === "session" && bingo) {
    url.searchParams.set("bingo", "1");
    if (through && currentSession.rounds.some((r) => r.mid === through))
      url.searchParams.set("through", through);
  }
  return copyUrl(url, button);
}
async function copyUrl(url, button) {
  try {
    await navigator.clipboard.writeText(url.href);
    const old = button.innerHTML;
    button.disabled = true;
    button.innerHTML =
      icon("check") + (button.hasAttribute("data-copy-board") ? "" : "Copied");
    setTimeout(() => {
      button.innerHTML = old;
      button.disabled = false;
    }, 1600);
  } catch {
    prompt("Copy link", url.href);
  }
}
let archiveView = { ids: new Set(), mode: "all", limit: 12 };
function browseSessions(action, value) {
  const scroll = action === "more" ? dialog.scrollTop : 0;
  const state = archiveView;
  const available = new Set(
    groupList.flatMap((group) => group.scores.map((row) => row.player.id)),
  );
  state.ids = new Set([...state.ids].filter((id) => available.has(id)));
  state.limit = action === "more" ? state.limit + 12 : 12;
  if (action === "person") {
    const id = crew[value].id;
    if (!state.ids.delete(id)) state.ids.add(id);
  }
  if (action === "mode") state.mode = value;
  if (action === "reset") {
    state.ids.clear();
    state.mode = "all";
  }
  modal(
    icon("calendar-search") + "Session archive",
    sessionUI.archive(crew, groupList, state, currentSession?.id),
  );
  const focus =
    action === "person"
      ? dialog.querySelector('[data-person="' + value + '"]')
      : dialog.querySelector(".archive-tools select");
  if (action !== "more") focus?.focus({ preventScroll: true });
  dialog.scrollTop = scroll;
}
function openSessionFromList(button) {
  const index = groupList.findIndex(
    (group) => group.id === button.dataset.session,
  );
  if (index < 0) return browseSessions();
  dialog.close();
  if (["bingo", "near"].includes(archiveView.mode)) bingo = true;
  pickSession(index);
  window.scrollTo(0, 0);
}
dialog.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.repeat) return;
  const target =
    e.key === "ArrowLeft"
      ? ".round-nav button:first-child"
      : e.key === "ArrowRight"
        ? ".round-nav button:last-child"
        : null;
  const button = target && dialog.querySelector(target);
  if (!button || button.disabled) return;
  e.preventDefault();
  button.click();
  dialog.querySelector(target)?.focus({ preventScroll: true });
});
function openRound(i) {
  if (currentSession?.rounds[i]) showMatch(currentSession.rounds[i], i);
}
// A shared link can open from saved history while the other players are
// still syncing. Keep the same match even if a new round changes its index.
function refreshRecap() {
  const { mid, entries } = modalEntries;
  const scope =
    page === 1
      ? crew.filter((p) => entries.some((e) => e.player.id === p.id))
      : crew;
  const match = matchHistory(scope).find((m) => m.mid === mid);
  if (!match) return;
  const round = dialog.querySelector(".round-nav")
    ? currentSession?.rounds.findIndex((m) => m.mid === mid)
    : -1;
  showMatch(match, round >= 0 ? round : null);
}
function recapState(active) {
  const closed = new Set(
    [...dialog.querySelectorAll(".game:not([open])")].map(
      (el) => el.dataset.board,
    ),
  );
  const board = active?.closest(".game")?.dataset.board;
  const focusable = "button, a, summary";
  const inDialog = dialog.contains(active);
  const offset = (el) =>
    el.getBoundingClientRect().top - dialog.getBoundingClientRect().top;
  const anchor = inDialog && board ? offset(active) : null;
  return (scroll) => {
    if (!dialog.open) return;
    for (const game of dialog.querySelectorAll(".game")) {
      if (closed.has(game.dataset.board)) game.open = false;
    }
    if (inDialog) {
      const match = [...dialog.querySelectorAll(focusable)].find(
        (el) =>
          el.closest(".game")?.dataset.board === board &&
          el.tagName === active.tagName &&
          el.className === active.className &&
          el.href === active.href &&
          el.ariaLabel === active.ariaLabel,
      );
      (match ?? dialog.querySelector('button[aria-label="Close"]'))?.focus({
        preventScroll: true,
      });
      // A late squad member can sort above the board being read.
      if (match && anchor != null) {
        dialog.scrollTop += offset(match) - anchor;
        return;
      }
    }
    dialog.scrollTop = scroll;
  };
}
function showMatch(m, round = null) {
  if (!m) return;
  const entries = m.entries.map(({ player, game }) => {
    const p = crew.find((x) => x.id === player.id);
    const detail = stats({ ...p, ...rankReadings(p), games: [game] });
    return { player: detail, game: detail.games[0] };
  });
  modal(
    icon("scroll-text") + "Match recap",
    `${round === null ? "" : `<div class="round-nav"><button aria-label="Previous game" onclick="openRound(${round - 1})" ${!round ? "disabled" : ""}>${icon("chevron-left")}</button>Game ${round + 1} / ${currentSession.rounds.length}<button aria-label="Next game" onclick="openRound(${round + 1})" ${round === currentSession.rounds.length - 1 ? "disabled" : ""}>${icon("chevron-right")}</button></div>`}
    <div class="caption recap-actions"><span>${gameMeta(entries[0].game)}</span>
    ${!sample && linkable(m) ? `<button onclick="copyGameLink('match',this)">${icon("link")} Copy link</button>` : ""}
    ${historyUI.mark(m.mid, savedGames())}<button class="dark" onclick="saveCard(-1)">${icon("image-down")} Save PNG</button></div>
    <h3>${esc(receipt(m))}</h3>${entries.map(({ player, game }) => gameDetails(player, game, true)).join("")}`,
  );
  modalEntries = { ...m, entries };
  for (const detail of dialog.querySelectorAll(".game")) detail.open = true;
}
Object.assign(window, {
  dismissModal: () => {
    clearModalRoute();
    dialog.close();
  },
  playFive: () => five.open(),
  changeBoard,
  togglePodiums,
  toggleTrios: reviews.toggle,
  openReceipt: (i) => showMatch(matches()[i]),
  copyGameLink,
  copyProfile,
  clearPair: () => {
    pendingPair = null;
    draw();
    writeRoute();
  },
  jumpHistory: () => {
    $("#receipts").scrollIntoView({ block: "start" });
    $("#receipts .match-search input")?.focus({ preventScroll: true });
  },
  openRound,
  pickSession,
  browseSessions,
  openSessionFromList,
  openBingo: () => routePage(4, true),
  switchBingo,
  saveSession: () => {
    bingoUI.pause();
    return bingo
      ? downloadBingo(bingoUI.shown(), sample)
      : downloadSession(currentSession, sample);
  },
  openStory: (i) => showMatch(chron.events[i].match),
  sharedBoard: (i) => {
    const x = players[a],
      y = players[b],
      d = rivalry(x, y).matches[i];
    showMatch(matchHistory([x, y], true).find((m) => m.mid === d.a.mid));
  },
  saveCard: (i) =>
    downloadRecap(i === -1 ? modalEntries : matches()[i], compName, sample),
  podiumHistory: (i) =>
    modal(
      icon("history") + "Podium history",
      views.panelHistory(chron.timeline, i, podiumNames),
    ),
  moreStories: () => {
    feedOptions.limit += 10;
    updateActivity();
  },
  storyFilter: (k) => {
    feedOptions.kind = k;
    feedOptions.limit = 10;
    updateActivity();
  },
  chartPeriod: (d) => {
    feedOptions.days = d;
    feedOptions.selection = null;
    mountChart();
  },
  go: routePage,
  order: (k) => {
    direction = sort === k ? -direction : k === "avg" ? 1 : -1;
    sort = k;
    $("#standings .panel").outerHTML = table();
    $('#standings [data-order="' + k + '"]').focus({ preventScroll: true });
  },
  pair: (k, v) => choosePair(k === a ? +v : a, k === b ? +v : b),
  choosePair,
  filterPair: (outcome) => {
    receiptFilters[1] = { ...filters(), outcome };
    showReceipts();
    $("#receipts").scrollIntoView({ block: "start" });
    $("#receipts .result-filter").focus({ preventScroll: true });
  },
  showPlacements: (index, outcome) =>
    profile(index, 3, false, { ...filters(), outcome }),
  profile,
  podiumPlayer,
  openRoom,
  equip,
  goStage,
  showLineup,
  motionToggle: motion.toggle,
  viewAwards,
  filterTitles,
  clearTitleSearch: () => {
    const input = $("#awardQuery");
    input.value = "";
    filterTitles(input);
    input.focus();
  },
  openTitleRace,
  titleGames,
  openScout: (id) => {
    scouting.reset(id);
    titleView = "Scouting";
    routePage(2);
    revealScout();
  },
  openComps: () => {
    builds.reset();
    titleView = "Set 19 builds";
    routePage(2);
    $("#buildLibrary")?.scrollIntoView({ block: "nearest" });
  },
  openItems: (index) => {
    builds.resetEquipment(players[index].id);
    dialog.close();
    titleView = "Item stats";
    routePage(2);
    $("#buildLibrary")?.scrollIntoView({ block: "nearest" });
  },
  pin,
  challenge,
  copyReceipt,
  recentMatch,
  viewBoardGames,
  swap: () => choosePair(b, a),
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
    scouting.reset();
    builds.reset();
    archiveView = { ids: new Set(), mode: "all", limit: 12 };
    receiptFilters[0] = filters();
    receiptFilters[1] = filters();
    dialog.close();
    routePage(page);
  },
});
draw();
if (initialRoute.standingsView !== "overview")
  $(".leader-heading")?.scrollIntoView({ block: "start" });
function revealScout() {
  const unit = $('.scout-row[aria-expanded="true"]');
  if (unit && innerHeight < 520) unit.scrollIntoView({ block: "start" });
  else $(".award-tabs")?.scrollIntoView({ block: "start" });
}
if (initialRoute.scout) revealScout();
if (initialRoute.build) $(".award-tabs")?.scrollIntoView({ block: "start" });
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
      for (const [oldId, region] of list) {
        const id = currentId(oldId);
        if (!roster.some((p) => p.id.toLowerCase() === id.toLowerCase()))
          roster.push({ id, region, games: [] });
      }
      persist();
    }
    history.replaceState(null, "", "/");
  } catch {}
// Show saved results immediately and check for new games on every visit.
openLinkedView(true);
const firstSync = syncAll(true);
if (warmStart) {
  Promise.all([firstSync, snapshotRequest]).then(([, snapshot]) => {
    if (applySnapshot(snapshot)) redrawMatches();
    openLinkedView();
  });
} else firstSync.then(() => openLinkedView());
window.addEventListener("focus", five.updateBadge);
window.addEventListener("pageshow", (e) => {
  if (e.persisted && !sample) syncAll(true);
});
// Check for new games while the page is visible and after a long absence.
let lastPoll = Date.now();
function poll() {
  if (
    document.hidden ||
    sample ||
    syncing ||
    dialog.open ||
    Date.now() - lastPoll < 180000
  )
    return;
  lastPoll = Date.now();
  syncAll(true);
}
setInterval(poll, 30000);
document.addEventListener("visibilitychange", poll);
