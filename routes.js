import { squad } from "./stats.js";

const pages = ["standings", "rivals", "awards", "activity", "sessions"];
export const awardTabs = [
  "Exclusive",
  "Shared",
  "Records",
  "Set 19 builds",
  "Item stats",
];
const awardNames = ["exclusive", "shared", "records", "builds", "items"];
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

export function decodeRoute(search) {
  const q = new URLSearchParams(search);
  const sessionId = publicMid(q.get("session"));
  const match = publicMid(q.get("match"));
  const profile = byHandle(q.get("player"));
  const page =
    match || profile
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
  return {
    page,
    queue,
    count,
    sessionId,
    match,
    profile,
    tab: tab >= 0 ? tab : 4,
    titleView,
    duel,
  };
}

// Only public roster aliases and Riot match IDs belong in a URL.
// Never serialize locally imported boards, saved searches or custom player IDs.
export function dashboardPath({
  page = 0,
  queue = 0,
  count = 20,
  titleView,
  sessionId,
  duel,
  player,
  tab = 4,
}) {
  const q = new URLSearchParams();
  if (page === 4) q.set("session", publicMid(sessionId) ?? "latest");
  else if (page > 0 && pages[page]) q.set("view", pages[page]);
  if (page === 2 && awardTabs.indexOf(titleView) > 0)
    q.set("list", awardNames[awardTabs.indexOf(titleView)]);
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
