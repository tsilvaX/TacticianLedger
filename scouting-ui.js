import { items } from "./equipment.js";
import { catalog } from "./catalog.js";
import { scoutRows, breakdown, spotlight, scoutFilter } from "./scouting.js";

const pct = (v) => (v == null ? "—" : Math.round(v * 100) + "%");
const avg = (r) => (r.n ? r.avg.toFixed(2) : "—");
const initial = {
  query: "",
  scope: "",
  min: 1,
  order: "games",
  mode: "all",
  expanded: "",
  limit: 16,
};
const titles = {
  open: "Open",
  contested: "Contested",
  unknown: "Unknown",
  "": "All boards",
};

export function scoutingUI({
  icon,
  portrait,
  name,
  avatar,
  esc,
  gear,
  chip,
  options,
  gameMeta,
  showGames,
  openMatch,
  openItem,
  copy,
  canShare,
  onChange,
}) {
  let state = { ...initial };
  let cached;
  function rows(players, scope = "") {
    if (cached?.players !== players)
      cached = { players, all: scoutRows(players) };
    return scope
      ? scoutRows(players.filter((p) => p.id === scope))
      : cached.all;
  }
  function teaser(players) {
    const row = spotlight(rows(players));
    if (!row) return "";
    const n = row.contested.n;
    const caption = n ? "Most contested" : "Most itemized";
    const note = n
      ? n + " of " + row.known + " known boards"
      : row.n + " boards · " + pct(row.rate) + " top 4";
    return `<button class="scout-teaser" onclick="openScout('${row.id}')">${portrait(row.id)}<span><sub>${caption}</sub><b>${esc(row.champion.name)}</b></span><span class="comp-rate">${note}</span><span>Scout ${icon("chevron-right")}</span></button>`;
  }
  function reset(id = "", scope = "") {
    state = { ...initial, expanded: id, pinned: id, scope };
  }
  function controls(players) {
    const choices = [
      ["", "Entire squad"],
      ...players.map((p) => [esc(p.id), esc(p.id)]),
    ];
    if (state.scope && !players.some((p) => p.id === state.scope))
      choices.push([esc(state.scope), esc(state.scope) + " · No games"]);
    return `<div id="scout">
    <div class="comp-tools">
      <div class="match-search">${icon("search")}<input type="search" id="scoutFind" maxlength="64" autocomplete="off" aria-label="Search champions" value="${esc(state.query)}" placeholder="Search champions"></div>
      <select aria-label="Scouting player" id="scoutScope">${options(choices, esc(state.scope))}</select>
      <select aria-label="Minimum boards" id="scoutMin">${options(
        [
          [1, "Any sample"],
          [3, "3+ boards"],
          [5, "5+ boards"],
          [10, "10+ boards"],
          [20, "20+ boards"],
        ],
        state.min,
      )}</select>
      <select aria-label="Scouting filter" id="scoutMode">${options([["all", "All champions"], ["compare", "2+ open & contested"], ...(!state.scope ? [["friends", "Squad contests"]] : [])], state.mode)}</select>
      <select aria-label="Sort champions" id="scoutSort">${options(
        [
          ["games", "Most played"],
          ["contested", "Most contested"],
          ["pressure", "Contest rate"],
          ["avg", "Best average"],
          ["top", "Top 4 rate"],
          ["change", "Biggest drop"],
        ],
        state.order,
      )}</select>
    </div>
    <div class="scout-info"><span role="status"></span><details><summary>How it works</summary><p>A champion counts once per player’s final board with 2+ items. Contested means someone else in that lobby also put 2+ items on that champion. Open means nobody else did. Boards without lobby data count only toward overall stats. Change is contested average minus open average, so lower is better. Small samples can swing quickly.</p></details></div>
    <div class="scout-results"></div></div>`;
  }
  function rateBar(row) {
    return `<span class="scout-rate" title="Contested boards out of boards with lobby data"><span>${pct(row.pressure)}<small>${row.known ? row.contested.n + "/" + row.known : "No data"}</small></span><i style="--fill:${pct(row.pressure ?? 0)}"></i></span>`;
  }
  function shift(row) {
    const d = row.change;
    if (d == null) return '<span class="scout-shift">—</span>';
    const delta = Number(d.toFixed(2));
    return (
      '<span class="scout-shift ' +
      (delta < 0 ? "better" : delta > 0 ? "worse" : "") +
      '">' +
      (delta > 0 ? "+" : "") +
      delta.toFixed(2) +
      "</span>"
    );
  }
  function split(row, key) {
    const subset = row[key];
    return (
      '<span class="scout-split"><small>' +
      titles[key] +
      "</small>" +
      avg(subset) +
      "<sub>" +
      subset.n +
      " played</sub></span>"
    );
  }
  function summary(row) {
    const expanded = row.id === state.expanded;
    return `<button class="scout-row" data-scout-unit="${row.id}" aria-expanded="${expanded}">
      <span class="scout-champ">${portrait(row.id)}<span>${esc(row.champion.name)}<sub>${row.champion.cost} cost${row.id === state.pinned ? " · Pinned" : ""}</sub></span></span>
      <span>${row.n}<small> boards</small></span><span>${avg(row)}<small> avg.</small></span><span>${pct(row.rate)}<small> top 4</small></span>
      ${rateBar(row)}${split(row, "open")}${split(row, "contested")}${shift(row)}${icon(expanded ? "chevron-up" : "chevron-down")}
    </button>`;
  }
  function ownerRow(row, i) {
    const sample = (status) => {
      const n =
        status === "unknown" ? row.unknown : status ? row[status].n : row.n;
      const title = titles[status];
      if (!n) return "<span>—</span>";
      const value = row[status]?.avg;
      const extra =
        value != null ? "<small>" + value.toFixed(2) + " avg.</small>" : "";
      return `<button data-owner-row="${i}" data-status="${status}" title="${title} · ${esc(row.player.id)} · ${n} boards" aria-label="View ${n} ${title.toLowerCase()} for ${esc(row.player.id)}"><span>${n}${extra}</span>${icon("chevron-right")}</button>`;
    };
    return `<div class="scout-owner"><span>${avatar(row.player)}<b>${name(row.player)}</b></span>
      ${sample("")}<span>${avg(row)}</span><span>${pct(row.rate)}</span>${sample("open")}${sample("contested")}${sample("unknown")}</div>`;
  }
  function detail(row) {
    const { owners, popular, meetings } = breakdown(row);
    const who = owners.map(ownerRow).join("");
    const builds = popular
      .map(
        ([id, n]) =>
          `<button data-item="${id}" title="Inspect ${esc(items[id][0])} on ${esc(row.champion.name)}">${gear({ itemNames: [id] })}${esc(items[id][0])}<b>×${n}</b>${icon("arrow-up-right")}</button>`,
      )
      .join("");
    const meeting = (m) =>
      `<button data-meeting="${esc(m.mid)}"><span>${gameMeta(m.sides[0].game)}</span>${m.sides.map((e) => "<strong>" + chip(e.game.placement) + name(e.player) + "</strong>").join("")}${icon("arrow-up-right")}</button>`;
    return `<div class="scout-detail">
      <div class="scout-caption"><b>${esc(row.champion.name)} · 2+ items</b><span>${row.wins} ${row.wins === 1 ? "win" : "wins"} · ${row.known}/${row.n} with contest data</span>
        ${canShare(state.scope) ? "<button data-copy-unit>" + icon("link") + "Copy link</button>" : ""}
      </div>
      <div class="scout-owner scout-labels"><span>Player</span><span>Boards</span><span>Avg.</span><span>Top 4</span><span>Open</span><span>Contested</span><span>Unknown</span></div>
      ${who}
      ${builds ? '<div class="scout-gear"><span>Frequent items</span>' + builds + "</div>" : ""}
      ${meetings.length ? `<details class="scout-races" open><summary>Squad contests · ${meetings.length}</summary><div>${meetings.map(meeting).join("")}</div></details>` : ""}
    </div>`;
  }
  function mount(root, players) {
    if (!root) return;
    const get = (s) => root.querySelector(s),
      list = get(".scout-results");
    let data = rows(players, state.scope);
    function paint() {
      const result = scoutFilter(data, state);
      const expanded = result.find((r) => r.id === state.expanded);
      // Keep a linked champion in the first row during a late sync.
      const pinned = result.findIndex((r) => r.id === state.pinned);
      if (pinned > 0) result.unshift(...result.splice(pinned, 1));
      const shown = result.slice(0, state.limit);
      get('[role="status"]').textContent =
        result.length +
        (result.length === 1 ? " champion" : " champions") +
        " · 2+ items · Lower avg. is better";
      const missing =
        state.expanded && !expanded
          ? '<div class="scout-missing">No ' +
            esc(catalog.champions[state.expanded]?.name) +
            " boards in this selection.</div>"
          : "";
      list.innerHTML =
        missing +
        (shown.length
          ? `<div class="panel">
        <div class="scout-row scout-heading"><span>Champion</span><span>Boards</span><span>Avg.</span><span>Top 4</span><span>Contest rate</span><span>Open avg.</span><span>Contested avg.</span><span>Change</span></div>
        ${shown.map((row) => '<div class="scout-entry">' + summary(row) + (row === expanded ? detail(row) : "") + "</div>").join("")}
      </div>${shown.length < result.length ? '<button class="more" data-show-more>More champions · ' + (result.length - shown.length) + " left " + icon("chevron-down") + "</button>" : ""}`
          : '<div class="scout-missing">No champions match these filters. <button data-clear>Reset filters</button></div>');
    }
    function update() {
      const scope = get("#scoutScope").value;
      if (state.scope !== scope) {
        state.scope = scope;
        data = rows(players, scope);
        const mode = get("#scoutMode");
        if (scope && state.mode === "friends") mode.value = "all";
        const friends = mode.querySelector('[value="friends"]');
        if (scope) friends?.remove();
        else if (!friends) mode.add(new Option("Squad contests", "friends"));
      }
      Object.assign(state, {
        query: get("#scoutFind").value,
        mode: get("#scoutMode").value,
        min: +get("#scoutMin").value,
        order: get("#scoutSort").value,
        expanded: "",
        pinned: "",
        limit: 16,
      });
      onChange();
      paint();
    }
    get("#scoutFind").oninput = update;
    for (const select of root.querySelectorAll("select"))
      select.onchange = update;
    list.onclick = (e) => {
      const button = e.target.closest("button");
      if (!button) return;
      const d = button.dataset;
      if (d.scoutUnit) {
        const y = button.getBoundingClientRect().top;
        const opened = state.expanded === d.scoutUnit;
        // Replace only the detail, keeping the selected row anchored.
        const old = get('.scout-row[aria-expanded="true"]');
        if (old) {
          old.nextElementSibling.remove();
          old.setAttribute("aria-expanded", "false");
          old.lastElementChild.outerHTML = icon("chevron-down");
        }
        state.expanded = opened ? "" : d.scoutUnit;
        if (!opened) {
          button.setAttribute("aria-expanded", "true");
          button.lastElementChild.outerHTML = icon("chevron-up");
          button.insertAdjacentHTML(
            "afterend",
            detail(data.find((r) => r.id === state.expanded)),
          );
        }
        const dest = opened
          ? y
          : Math.max(
              innerWidth > 760 ? 56 : 10,
              Math.min(y, innerHeight - 400),
            );
        window.scrollBy(0, button.getBoundingClientRect().top - dest);
        onChange();
      } else if (d.showMore != null) {
        const n = list.querySelectorAll("[data-scout-unit]").length;
        state.limit += 16;
        paint();
        list
          .querySelectorAll("[data-scout-unit]")
          [n]?.focus({ preventScroll: true });
      } else if (d.clear != null) {
        reset();
        onChange();
        root.outerHTML = controls(players);
        mount(document.querySelector("#scout"), players);
        document.querySelector("#scoutFind").focus();
      } else if (d.copyUnit != null) copy(state.expanded, state.scope, button);
      else if (d.meeting) openMatch(d.meeting);
      else if (d.item) openItem(state.expanded, d.item, state.scope);
      else if (d.ownerRow != null) {
        const owner = breakdown(data.find((r) => r.id === state.expanded))
          .owners[+d.ownerRow];
        const status = d.status;
        showGames(
          players.indexOf(owner.player),
          { id: state.expanded, status },
          catalog.champions[state.expanded].name +
            " · " +
            (status ? titles[status] : "2+ items"),
        );
      }
    };
    paint();
  }
  return {
    teaser,
    controls,
    mount,
    reset,
    selection: () =>
      state.expanded ? { id: state.expanded, scope: state.scope } : null,
  };
}
