import { squad } from "./stats.js";
import { catalog } from "./catalog.js";
import { items } from "./equipment.js";

const pages = ["standings", "rivals", "awards", "activity", "sessions"];
const boards = ["form", "together"];
export const awardTabs = [
  "Exclusive",
  "Shared",
  "Records",
  "Set 19 builds",
  "Item stats",
  "Scouting",
];
const awardNames = [
  "exclusive",
  "shared",
  "records",
  "builds",
  "items",
  "scout",
];
const tabs = ["titles", "boards", "stats", "history", "room"];
const handles = ["thorns", "homeless", "oink", "kotori"];
const queues = new Map([
  [1100, "ranked"],
  [1090, "normal"],
]);
const samples = [5, 10, 20, 50, 100, 200, 0, "today", "week", "patch"];

export const publicMid = (value) => (/^NA1_\d+$/.test(value) ? value : null);
export function publicHandle(p) {
  if (!p || p.region !== "americas" || p.source === "Import") return null;
  return handles[squad.indexOf(p.id)] ?? null;
}
const byHandle = (handle) => squad[handles.indexOf(handle)] ?? null;

// Build links contain only catalog IDs and, optionally, a public alias.
// Keep repeated items. The order of the three slots is immaterial.
function buildKey(view, value) {
  if (typeof value !== "string" || !value || value.length > 512) return "";
  if (view === "Set 19 builds")
    return catalog.comps.some((c) => c.slug === value) ? value : "";
  if (view !== "Item stats") return "";
  const [holder, ...gear] = value.split("|");
  if (
    !Object.hasOwn(catalog.champions, holder) ||
    ![1, 3].includes(gear.length) ||
    !gear.every((id) => Object.hasOwn(items, id))
  )
    return "";
  return [holder, ...gear.sort()].join("|");
}
function readBuild(q, view) {
  if (!q.has("build")) return null;
  const key = buildKey(view, q.get("build").replaceAll(".", "|"));
  const scope = q.has("for") ? byHandle(q.get("for")) : "squad";
  // An expired link must not silently expand an unrelated leader.
  if (
    !key ||
    !scope ||
    q.getAll("build").length !== 1 ||
    q.getAll("for").length > 1
  )
    return { key: "", scope: "squad", compare: false };
  return {
    key,
    scope,
    compare: view === "Item stats" && q.get("compare") === "1",
  };
}

export function decodeRoute(search) {
  const q = new URLSearchParams(search);
  const sessionId = publicMid(q.get("session"));
  const match = publicMid(q.get("match"));
  const profile = byHandle(q.get("player"));
  const daily =
    !match &&
    !profile &&
    (q.get("daily") === "today" || /^\d{4}-\d{2}-\d{2}$/.test(q.get("daily")))
      ? q.get("daily")
      : null;
  const page =
    match || profile || daily
      ? 0
      : sessionId || q.get("session") === "latest"
        ? 4
        : Math.max(0, pages.indexOf(q.get("view")));
  const count = samples.find((n) => String(n) === q.get("games")) ?? 20;
  const queue =
    [...queues.keys()].find((n) => queues.get(n) === q.get("queue")) ?? 0;
  const pair = (q.get("pair") ?? "").split(".").map(byHandle);
  const duel =
    page === 1 &&
    pair.length === 2 &&
    pair.every(Boolean) &&
    pair[0] !== pair[1]
      ? pair
      : null;
  const tab = tabs.indexOf(q.get("tab"));
  const titleView =
    awardTabs[awardNames.indexOf(q.get("list"))] ?? awardTabs[0];
  const bingo = page === 4 && q.get("bingo") === "1";
  const unit = q.get("unit");
  const scope = q.has("for") ? byHandle(q.get("for")) : "";
  return {
    scout:
      page === 2 &&
      titleView === "Scouting" &&
      scope !== null &&
      q.getAll("unit").length === 1 &&
      q.getAll("for").length <= 1 &&
      Object.hasOwn(catalog.champions, unit)
        ? { id: unit, scope }
        : null,
    page,
    standingsView:
      page === 0 && !match && !profile && boards.includes(q.get("board"))
        ? q.get("board")
        : "overview",
    queue,
    count,
    sessionId,
    bingo,
    through: bingo ? publicMid(q.get("through")) : null,
    daily,
    match,
    profile,
    tab: tab >= 0 ? tab : 4,
    titleView,
    build:
      page === 2 && ["Set 19 builds", "Item stats"].includes(titleView)
        ? readBuild(q, titleView)
        : null,
    duel,
  };
}

// Never serialize locally imported boards, saved searches or custom player IDs.
export function dashboardPath({
  page = 0,
  standingsView,
  queue = 0,
  count = 20,
  titleView,
  build,
  scout,
  sessionId,
  bingo,
  through,
  duel,
  player,
  tab = 4,
}) {
  const q = new URLSearchParams();
  if (page === 0 && !player && boards.includes(standingsView))
    q.set("board", standingsView);
  if (page === 4) q.set("session", publicMid(sessionId) ?? "latest");
  else if (page > 0 && pages[page]) q.set("view", pages[page]);
  if (page === 4 && bingo) {
    q.set("bingo", "1");
    if (publicMid(through)) q.set("through", through);
  }
  if (page === 2 && awardTabs.indexOf(titleView) > 0)
    q.set("list", awardNames[awardTabs.indexOf(titleView)]);
  if (
    page === 2 &&
    titleView === "Scouting" &&
    scout &&
    Object.hasOwn(catalog.champions, scout.id)
  ) {
    const handle = handles[squad.indexOf(scout.scope)];
    if (!scout.scope || handle) {
      q.set("unit", scout.id);
      if (handle) q.set("for", handle);
    }
  }
  if (page === 2 && build) {
    const key = buildKey(titleView, build.key);
    const handle = handles[squad.indexOf(build.scope)];
    if (key && (handle || build.scope === "squad")) {
      q.set("build", key.replaceAll("|", "."));
      if (handle) q.set("for", handle);
      if (titleView === "Item stats" && build.compare) q.set("compare", "1");
    }
  }
  if (page === 1 && duel?.length === 2 && duel.every(publicHandle))
    q.set("pair", duel.map(publicHandle).join("."));
  if (page === 0 && publicHandle(player)) {
    q.set("player", publicHandle(player));
    if (tabs[tab] && tab !== 4) q.set("tab", tabs[tab]);
  }
  if (queues.has(queue)) q.set("queue", queues.get(queue));
  if (samples.includes(count) && count !== 20) q.set("games", String(count));
  return q.size ? "/?" + q : "/";
}
