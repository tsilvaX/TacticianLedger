import { inScout } from "./scouting.js";
import { items, wore } from "./equipment.js";
import { catalog } from "./catalog.js";
import { championId } from "./titles.js";
import { readJSON, remember } from "./storage.js";

const normalized = (value) =>
  String(value)
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
const index = new WeakMap();

function searchable(game) {
  if (!index.has(game)) {
    const fields = [
      game.mid,
      game.patch,
      game.comp?.name,
      game.comp?.style,
      ...(game.traits ?? []).map((t) => t.name),
      ...game.units.flatMap((u) => [
        catalog.champions[championId(u.character_id)]?.name ?? u.character_id,
        ...(u.itemNames ?? []).map((key) => items[key]?.[0] ?? key),
      ]),
    ];
    index.set(game, fields.filter(Boolean).map(normalized).join(" "));
  }
  return index.get(game);
}

const pairOutcomes = [
  ["both", "Both top 4"],
  ["split", "Split"],
  ["neither", "Both bot 4"],
];
export const results = [
  ["", "All results"],
  ["wins", "Wins"],
  ["top", "Top 4"],
  ["bot", "Bot 4"],
  ["stars", "3★ units"],
  ["reroll", "Rerolls"],
  ...Array.from({ length: 8 }, (_, i) => [String(i + 1), "Placed #" + (i + 1)]),
];
function qualifies(g, outcome) {
  switch (outcome) {
    case "":
      return true;
    case "wins":
      return g.placement === 1;
    case "top":
      return g.placement <= 4;
    case "bot":
      return g.placement > 4;
    case "stars":
      return g.units.some((u) => u.tier >= 3);
    case "reroll":
      return g.reroll;
    default:
      return g.placement === +outcome;
  }
}

export function filters() {
  return {
    query: "",
    outcome: "",
    onlySaved: false,
    player: "",
    offset: 0,
    focus: null,
  };
}

// A shared game must satisfy all criteria on a single player's board.
// Retain every board in that lobby for the actual comparison.
export function matchFilter(state, saved) {
  const words = state.query.trim().split(/\s+/).map(normalized).filter(Boolean);
  const pair = pairOutcomes.some(([key]) => key === state.outcome);
  return ({ mid, entries }) => {
    if (pair) {
      if (entries.length !== 2) return false;
      const top = entries.filter((e) => e.game.placement <= 4).length;
      if (["neither", "split", "both"][top] !== state.outcome) return false;
    }
    if (state.onlySaved && !saved.has(mid)) return false;
    if (state.player === "shared" && entries.length < 2) return false;
    return entries.some(({ player, game }) => {
      if (
        state.player &&
        state.player !== "shared" &&
        state.player !== player.id
      )
        return false;
      if (!pair && !qualifies(game, state.outcome)) return false;
      if (
        state.focus &&
        !(state.focus.scout
          ? inScout(game, state.focus.scout)
          : state.focus.gear
            ? wore(game, state.focus.gear)
            : state.focus.mids
              ? state.focus.mids.has(mid)
              : player[state.focus.group]
                  ?.find((r) => r.key === state.focus.key)
                  ?.hits.includes(game))
      )
        return false;
      if (!words.length) return true;
      const text = normalized(player.id) + " " + searchable(game);
      return words.every((word) => text.includes(word));
    });
  };
}
export function bookmarks(demo = false) {
  const key = "savedGames19";
  const ids = new Set(
    demo
      ? []
      : readJSON(
          key,
          [],
          (v) => Array.isArray(v) && v.every((id) => typeof id === "string"),
        ),
  );
  return {
    has: (mid) => ids.has(mid),
    toggle(mid) {
      if (!ids.delete(mid)) ids.add(mid);
      if (!demo) remember(key, JSON.stringify([...ids]));
    },
  };
}

export function historyControls({ esc, icon, options }) {
  function mark(mid, saved) {
    const on = saved.has(mid);
    const label = on ? "Remove saved match" : "Save match";
    return `<button class="bookmark" data-mid="${esc(mid)}" aria-pressed="${on}" aria-label="${label}" title="${label}">${icon("bookmark")}</button>`;
  }
  function toolbar(state, roster) {
    return `<div class="history-tools">
      ${roster ? `<select id="historyFilter" aria-label="Filter match history">${options([["", "All games"], ["shared", "Shared games"], ...roster.map((p) => [esc(p.id), esc(p.id)])], esc(state.player))}</select>` : ""}
      <div class="match-search">${icon("search")}<input type="search" aria-label="Search matches" placeholder="Unit, item, comp or player" maxlength="100" value="${esc(state.query)}"></div>
      <select class="result-filter" aria-label="Match result">${options(roster === null ? [results[0], ...pairOutcomes, ...results.slice(1)] : results, state.outcome)}</select>
      <button class="saved-only" aria-pressed="${state.onlySaved}" title="Saved matches in the selected games">${icon("bookmark")}Saved</button>
      ${state.focus ? `<button class="history-focus" aria-label="Clear ${esc(state.focus.label)} filter">${esc(state.focus.label)} ${icon("x")}</button>` : ""}
    </div>`;
  }
  function bind(root, state, update) {
    const find = (s) => root.querySelector(s);
    function change(changes) {
      Object.assign(state, changes, { offset: 0 });
      find(".saved-only").setAttribute("aria-pressed", state.onlySaved);
      update();
    }
    const player = find("#historyFilter");
    if (player) player.onchange = () => change({ player: player.value });
    find(".match-search input").oninput = (e) =>
      change({ query: e.target.value });
    find(".result-filter").onchange = (e) =>
      change({ outcome: e.target.value });
    find(".saved-only").onclick = () => change({ onlySaved: !state.onlySaved });
    const focus = find(".history-focus");
    if (focus)
      focus.onclick = () => {
        focus.remove();
        change({ focus: null });
      };
    root.addEventListener("click", (e) => {
      if (!e.target.closest(".reset-history")) return;
      if (player) player.value = "";
      find(".match-search input").value = "";
      find(".result-filter").value = "";
      focus?.remove();
      change(filters());
      find(".match-search input").focus({ preventScroll: true });
    });
  }
  function empty(state) {
    return `<div class="history-empty">${state.onlySaved ? "No saved matches in this selection." : "No matches in this selection."} <button class="reset-history">Clear filters</button></div>`;
  }
  return { mark, toolbar, bind, empty };
}
