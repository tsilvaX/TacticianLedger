import {
  equipmentIndex,
  equipmentRows,
  items,
  referenceLoader,
} from "./equipment.js";
import { catalog } from "./catalog.js";
import { publicHandle } from "./routes.js";
import { placementShape } from "./form.js";

const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const names = new Map(
  catalog.comps.map((comp) => [
    comp,
    normalize(
      [
        comp.name,
        comp.style,
        ...comp.units.map((id) => catalog.champions[id].name),
      ].join(" "),
    ),
  ]),
);
const rate = (row) => (row.n ? row.top / row.n : 0);
const pct = (row) => (row.n ? Math.round(100 * rate(row)) + "%" : "—");
const order = {
  games: (a, b) => b.n - a.n,
  avg: (a, b) => (a.avg ?? 9) - (b.avg ?? 9),
  top: (a, b) => rate(b) - rate(a),
  wins: (a, b) => b.wins - a.wins,
  tier: (a, b) => a.index - b.index,
};

// Each recognized final board contributes once, including two members of
// the squad in one match. Never average player percentages together.
export function compRows(
  players,
  { scope = "squad", min = 1, sort = "games", query = "" } = {},
) {
  const selected = players.filter(
    (p) => !scope.includes("#") || p.id === scope,
  );
  const terms = query.trim().split(/\s+/).map(normalize);
  const rows = [];
  for (const [index, comp] of catalog.comps.entries()) {
    if (scope === "guides" && !comp.listed) continue;
    if (!terms.every((t) => names.get(comp).includes(t))) continue;
    const people = [];
    for (const p of selected) {
      const slot = p.builds.findIndex((b) => b.key === comp);
      if (slot < 0) continue;
      const hits = p.builds[slot].hits;
      people.push({ player: p, slot, hits, ...placementShape(hits) });
    }
    if (scope === "shared" && people.length < 2) continue;
    const summary = placementShape(people.flatMap((r) => r.hits));
    if (scope !== "guides" && summary.n < min) continue;
    people.sort(
      (a, b) =>
        a.avg - b.avg ||
        b.n - a.n ||
        b.wins - a.wins ||
        a.player.id.localeCompare(b.player.id),
    );
    rows.push({ comp, index, people, ...summary });
  }
  return rows.sort(
    (a, b) =>
      order[sort](a, b) ||
      order.games(a, b) ||
      order.avg(a, b) ||
      a.index - b.index,
  );
}

export function compLibrary({
  esc,
  icon,
  portrait,
  avatar,
  name,
  chip,
  dateLabel,
  options,
  download,
  copyBuild,
  canShare,
  onRouteChange,
  gear,
  viewEquipment,
}) {
  const defaults = {
    scope: "squad",
    sort: "games",
    query: "",
    min: 1,
    expanded: null,
    pinned: null,
    reference: null,
    contains: null,
  };
  const comps = { ...defaults };
  const equipment = { ...defaults, category: "", trios: false, limit: 20 };
  const resetEquipment = (scope = "squad") =>
    Object.assign(equipment, defaults, {
      scope,
      category: "",
      trios: false,
      limit: 20,
    });
  const active = (view) => (view === "Item stats" ? equipment : comps);
  function restore(view, build) {
    for (const state of [comps, equipment]) {
      if (state.pinned) {
        if (state === equipment) resetEquipment();
        else Object.assign(state, defaults);
      }
    }
    if (!build) return;
    const state = active(view);
    if (state === equipment) {
      resetEquipment();
      state.trios = build.key.split("|").length === 4;
    } else Object.assign(state, defaults);
    state.pinned = build;
    state.scope = build.scope;
    state.reference = build.compare ? build.key : null;
  }
  function teaser(players) {
    const [best] = compRows(players);
    if (!best) return "";
    return `<button class="comp-teaser" onclick="openComps()">
      ${portrait(best.comp.carry)}
      <span><sub>Most played comp</sub><b>${esc(best.comp.name)}</b></span>
      <span class="comp-rate">${best.n} ${best.n === 1 ? "game" : "games"} · ${pct(best)} top 4</span>
      <span>Compare comps ${icon("chevron-right")}</span>
    </button>`;
  }
  function controls(players, showItems = false) {
    const state = showItems ? equipment : comps;
    const scopes = [
      ["squad", showItems ? "All players" : "Squad comps"],
      ["shared", "2+ players"],
      ...(showItems ? [] : [["guides", "All active guides"]]),
      ...players.map((p) => [p.id, p.id]),
    ];
    if (!scopes.some(([key]) => key === state.scope)) {
      if (state.pinned) scopes.push([state.scope, state.scope + " · No games"]);
      else state.scope = "squad";
    }
    return `<div class="comp-tools${showItems ? " item-tools" : ""}" data-items="${showItems}">
      <div class="match-search">${icon("search")}<input id="find" type="search" aria-label="${showItems ? "Search item stats" : "Search builds"}" maxlength="80" placeholder="${showItems ? "Champion or item" : "Champion or comp"}" value="${esc(state.query)}"></div>
      <select id="compScope" aria-label="${showItems ? "Item users" : "Comp pool"}">${options(
        scopes.map(([v, t]) => [esc(v), esc(t)]),
        esc(state.scope),
      )}</select>
      ${
        showItems
          ? `<select id="itemKind" aria-label="Item type">${options(
              [
                ["", "All items"],
                ["artifacts", "Artifacts"],
                ["radiants", "Radiants"],
              ],
              state.category,
            )}</select>`
          : ""
      }
      <select id="compMin" aria-label="Minimum ${showItems ? "item" : "comp"} games">${options(
        [1, 3, 5, 10].map((n) => [n, n === 1 ? "Any sample" : n + "+ games"]),
        state.min,
      )}</select>
      <select id="compSort" aria-label="Sort ${showItems ? "items" : "comps"}">${options(
        [
          ["games", "Most played"],
          ["avg", "Best average"],
          ["top", "Top 4 rate"],
          ["wins", "Most wins"],
          ...(showItems ? [] : [["tier", "Guide order"]]),
        ],
        state.sort,
      )}</select>
    </div>
    <div class="comp-meta"><span role="status" id="compTotal"></span>
    ${
      showItems
        ? `<div class="kit-switch" role="group" aria-label="Group items">
      <button data-kit="one" aria-pressed="${!state.trios}">Single items</button><button data-kit="three" aria-pressed="${state.trios}">Exact trios</button>
    </div>`
        : `<a target="_blank" rel="noopener" href="https://tftacademy.com/tierlist/comps">TFT Academy · ${esc(catalog.version)} ${icon("external-link")}</a>`
    }</div>
    <div id="buildFocus"></div><div id="library"></div>`;
  }
  const metrics = (r) =>
    `<strong>${r.n || "—"}</strong><strong>${r.n ? r.avg.toFixed(2) : "—"}</strong><strong title="${r.top} of ${r.n}">${pct(r)}</strong><strong>${r.n ? r.wins : "—"}</strong>`;
  const loadReference = referenceLoader();
  const samples = new WeakMap();
  async function compareItem(button, row) {
    const target = button.closest(".kit-detail").nextElementSibling;
    const show = target.hidden || target.dataset.retry === "true";
    delete target.dataset.retry;
    target.hidden = !show;
    equipment.reference = show ? row.key : null;
    samples.delete(target);
    if (equipment.pinned && equipment.pinned.compare !== show) {
      equipment.pinned.compare = show;
      onRouteChange();
    }
    button.setAttribute("aria-expanded", show);
    button.textContent = show ? "Hide MetaTFT" : "Compare with MetaTFT";
    if (!show) return;
    target.textContent = "Checking MetaTFT…";
    try {
      const sample = await loadReference(row);
      if (!target.isConnected || target.hidden) return;
      const source = `<a href="https://www.metatft.com/units/${encodeURIComponent(row.holder)}" target="_blank" rel="noopener noreferrer">MetaTFT ${icon("external-link")}</a>`;
      const basis = row.gear.length === 3 ? "Exact trio" : "One copy";
      const notes = `Ranked Plat+ · All comps · 3 days · ${esc(sample.patch)} · ${basis}`;
      const updated = "Updated " + esc(dateLabel(sample.updated));
      const stamp = `<span class="reference-time">${updated}</span>`;
      if (!sample.n) {
        target.innerHTML = `<div class="no-sample">${source}<span>No matching sample published</span><span>${notes}</span>${stamp}</div>`;
        return;
      }
      const { n, avg, top, wins } = sample;
      samples.set(target, sample);
      target.innerHTML = `<div class="comp-line reference-result">
          <span>${source}<span class="reference-notes">${notes}</span></span>${stamp}
          <strong class="${n < 100 ? "small-sample" : ""}" title="${n < 100 ? "Small sample · " : ""}${n} games">${n.toLocaleString("en-US")}</strong>
          <strong>${avg.toFixed(2)}</strong><strong title="${top} of ${n}">${((100 * top) / n).toFixed(1)}%</strong>
          <strong title="${wins == null ? "Win count unavailable" : ((100 * wins) / n).toFixed(1) + "% win rate"}">${wins?.toLocaleString("en-US") ?? "—"}</strong>
        </div>`;
    } catch {
      if (!target.isConnected || target.hidden) return;
      target.textContent =
        "MetaTFT unavailable. Squad results are still available.";
      button.textContent = "Retry MetaTFT";
      target.dataset.retry = "true";
    }
  }
  function detail(row, players, state) {
    const { comp, people } = row;
    const label = comp?.name ?? row.champion + " · " + row.label;
    const link = comp?.listed
      ? `<a target="_blank" rel="noopener" href="/anvil?comp=${encodeURIComponent(comp.slug)}">${icon("anvil")}Open in Anvil</a>`
      : "<span>Archived guide</span>";
    const share =
      canShare() &&
      people.every(({ player }) => publicHandle(player)) &&
      (!state.scope.includes("#") || people.length);
    const actions = `<div class="build-actions">
      ${!comp && row.gear.length === 1 ? `<button class="related-kits" title="See exact trios on this champion with this item">${icon("layers")}View trios</button>` : ""}
      ${share ? `<button class="copy-build" title="Copy link to this result using your friend’s saved history">${icon("link")}Copy link</button>` : ""}
      ${people.length ? `<button class="comp-export" type="button" aria-label="Save ${esc(label)} stats as PNG">${icon("image-down")}Save PNG</button>` : ""}
      ${comp ? link : '<button class="compare-unit" aria-expanded="false">Compare with MetaTFT</button>'}
    </div>`;
    const header = comp
      ? `<div class="comp-guide"><div class="board">${comp.units.map((id) => portrait(id)).join("")}</div>${actions}</div>`
      : `<div class="comp-guide kit-detail"><span>${esc(label)} <span>· ${row.top} of ${row.n} top 4</span></span>${actions}</div>
      <div class="item-reference" role="status" hidden></div>`;
    return `${header}
    ${
      people
        .map(({ player, slot, hits, ...result }) => {
          const index = players.indexOf(player);
          const title = `${name(player)} · ${result.n} ${result.n === 1 ? "game" : "games"} on ${esc(label)}`;
          return `<div class="comp-line comp-person">
        <button class="comp-player" title="${title}" aria-label="View history for ${title}" ${comp ? `onclick="viewBoardGames(${index},'builds',${slot})"` : `data-kit-player="${index}"`}>${avatar(player)}<b>${name(player)}</b>${icon("chevron-right")}</button>
        <div class="comp-places" role="group" aria-label="Last five placements, newest first">${hits
          .slice(0, 5)
          .map((game) => {
            const desc = `${name(player)} · #${game.placement} · ${dateLabel(game.endedAt ?? game.time)}`;
            return `<button title="${desc}" aria-label="Open match for ${desc}" onclick="recentMatch(${index},${player.games.indexOf(game)})">${chip(game.placement)}</button>`;
          })
          .join("")}</div>
        ${metrics(result)}
      </div>`;
        })
        .join("") || "<p>No matching squad boards in this selection.</p>"
    }`;
  }
  function rowLabel(row) {
    const { comp, gear: keys } = row;
    if (comp)
      return `${portrait(comp.carry)}<span><b>${esc(comp.name)}</b>
              <sub>${comp.listed ? esc(comp.tier) + " tier" : "Archived"} · ${esc(comp.style)}</sub></span>`;
    return `${portrait(row.holder)}<span class="kit-label"><b>${esc(row.champion)}</b>
    <span>${gear({ itemNames: keys })}<span class="kit-name" title="${esc(row.label)}">${esc(row.label)}</span></span></span>`;
  }
  function mount(root, players) {
    if (!root) return;
    const list = root.querySelector("#library"),
      find = root.querySelector("#find");
    const scope = root.querySelector("#compScope"),
      sort = root.querySelector("#compSort"),
      min = root.querySelector("#compMin");
    const total = root.querySelector("#compTotal");
    const kind = root.querySelector("#itemKind");
    const state = kind ? equipment : comps;
    const focus = root.querySelector("#buildFocus");
    const index = kind ? equipmentIndex(players) : null;
    const key = (r) => r?.key ?? r?.comp.slug;
    function unpin() {
      if (!state.pinned) return;
      state.pinned = null;
      onRouteChange();
    }
    function showTrios(row) {
      unpin();
      state.trios = true;
      state.contains = { holder: row.holder, item: row.gear[0] };
      min.value = "1";
      state.min = 1;
      kind.value = "";
      find.value = "";
      switches();
      update();
      focus.querySelector("button").focus({ preventScroll: true });
      root.scrollIntoView({ block: "start" });
    }
    function switches() {
      for (const button of root.querySelectorAll("[data-kit]")) {
        button.setAttribute(
          "aria-pressed",
          String((button.dataset.kit === "three") === state.trios),
        );
      }
    }
    function paint() {
      const guides = state.scope === "guides";
      const { pinned, contains } = state;
      min.disabled = guides;
      min.value = String(guides ? 1 : state.min);
      if (contains) {
        const label =
          catalog.champions[contains.holder].name +
          " trios with " +
          items[contains.item][0];
        focus.innerHTML = `<button title="Clear trio filter">${esc(label)} ${icon("x")}</button>`;
      } else if (pinned) {
        const range = ["queue", "count"]
          .map((id) => document.getElementById(id).selectedOptions[0].text)
          .join(" · ");
        focus.innerHTML = `<button>${icon("arrow-left")}All results</button><span>${esc(range)}</span>`;
      } else focus.replaceChildren();
      let all = kind
        ? equipmentRows(index, state)
        : compRows(players, pinned ? { ...state, min: 0 } : state);
      if (pinned) {
        const allowed =
          pinned.scope === "squad" ||
          players.some((p) => p.id === pinned.scope && publicHandle(p));
        all = allowed ? all.filter((r) => key(r) === pinned.key) : [];
      }
      const rows = kind ? all.slice(0, state.limit) : all;
      const n = rows.reduce((total, r) => total + r.n, 0);
      total.textContent = kind
        ? `${all.length} ${all.length === 1 ? "result" : "results"} · Final boards`
        : `${rows.length} ${rows.length === 1 ? "comp" : "comps"} · ${n} estimated ${n === 1 ? "board" : "boards"}`;
      const expanded = state.expanded === null ? key(rows[0]) : state.expanded;
      let empty = `No ${kind ? "items" : "comps"} match these filters.`;
      if (pinned && !rows.length) {
        if (!pinned.key)
          empty = "This build link is invalid or no longer available.";
        else {
          const [id, ...keys] = pinned.key.split("|");
          const label = kind
            ? catalog.champions[id].name +
              " · " +
              keys.map((k) => items[k][0]).join(" + ")
            : catalog.comps.find((c) => c.slug === id).name;
          empty = `No matching boards for ${esc(label)} in this selection.`;
        }
      }
      list.innerHTML = rows.length
        ? `<div class="panel comp-table"><div class="comp-line comp-head"><span>${kind ? "Holder & items" : "Comp"}</span><span>Players</span><span>Games</span><span>Avg.</span><span>Top 4</span><span>Wins</span></div>
        ${rows
          .map((r, i) => {
            const people = r.people;
            const shown = expanded === key(r);
            return `<div class="comp-entry" data-slug="${esc(key(r))}">
            <button class="comp-line comp-summary" aria-expanded="${shown}" data-index="${i}" aria-controls="build-${i}">
              <span>${icon("chevron-right")}${rowLabel(r)}</span>
              <span class="comp-squad">${people.length ? people.length + (people.length === 1 ? " player" : " players") : "—"}</span>
              ${metrics(r)}
            </button>
            <div class="comp-detail" id="build-${i}" ${shown ? "" : "hidden"}>${shown ? detail(r, players, state) : ""}</div></div>`;
          })
          .join(
            "",
          )}</div>${all.length > rows.length ? `<button class="kit-more">Show more · ${rows.length} of ${all.length} ${icon("chevron-down")}</button>` : ""}`
        : `<div class="history-empty">${empty}<button class="comp-clear">Reset</button></div>`;
      if (state.reference && state.reference === expanded) {
        const button = list.querySelector(".compare-unit");
        if (button)
          compareItem(
            button,
            rows.find((row) => row.key === expanded),
          );
      }
      list.onclick = (e) => {
        if (e.target.closest(".kit-more")) {
          const first = state.limit;
          state.limit += 20;
          paint();
          list
            .querySelector('[data-index="' + first + '"]')
            ?.focus({ preventScroll: true });
          return;
        }
        const action = e.target.closest(
          "[data-kit-player], .compare-unit, .comp-export, .copy-build, .related-kits",
        );
        if (action) {
          const row =
            rows[
              action.closest(".comp-entry").querySelector(".comp-summary")
                .dataset.index
            ];
          const reference = action
            .closest(".comp-detail")
            .querySelector(".item-reference");
          if (action.matches(".compare-unit")) compareItem(action, row);
          else if (action.matches(".related-kits")) showTrios(row);
          else if (action.matches(".copy-build"))
            copyBuild(
              {
                key: key(row),
                scope: state.scope.includes("#") ? state.scope : "squad",
                compare: !!reference && !reference.hidden,
              },
              action,
            );
          else if (action.matches(".comp-export"))
            download(row, samples.get(reference));
          else viewEquipment(+action.dataset.kitPlayer, row);
          return;
        }
        if (e.target.closest(".comp-clear")) {
          unpin();
          if (kind) {
            resetEquipment();
            kind.value = "";
            switches();
          } else Object.assign(state, defaults);
          scope.value = state.scope;
          sort.value = state.sort;
          find.value = "";
          paint();
          find.focus();
          return;
        }
        const button = e.target.closest(".comp-summary");
        if (!button) return;
        const priorY = button.getBoundingClientRect().top;
        const target = button.nextElementSibling;
        const reveal = target.hidden;
        const current = list.querySelector(".comp-summary[aria-expanded=true]");
        if (current) {
          current.setAttribute("aria-expanded", "false");
          current.nextElementSibling.hidden = true;
        }
        const row = rows[button.dataset.index];
        state.expanded = reveal ? key(row) : "";
        if (reveal) {
          button.setAttribute("aria-expanded", "true");
          if (!target.childElementCount) {
            target.innerHTML = detail(row, players, state);
          }
          target.hidden = false;
          const ref = target.querySelector(".item-reference");
          state.reference = ref && !ref.hidden ? row.key : null;
          const newY = button.getBoundingClientRect().top;
          const y = Math.max(
            12,
            Math.min(
              priorY,
              window.innerHeight -
                target.offsetHeight -
                button.offsetHeight -
                16,
            ),
          );
          if (newY !== y) window.scrollBy(0, newY - y);
        }
      };
    }
    function update() {
      unpin();
      state.reference = null;
      if (kind) {
        state.limit = 20;
        state.category = kind.value;
      }
      state.query = find.value;
      state.scope = scope.value;
      state.sort = sort.value;
      state.expanded = null;
      paint();
    }
    focus.onclick = (e) => {
      if (!e.target.closest("button")) return;
      state.contains = null;
      update();
      find.focus({ preventScroll: true });
    };
    if (kind) {
      kind.onchange = update;
      for (const button of root.querySelectorAll("[data-kit]"))
        button.onclick = () => {
          state.trios = button.dataset.kit === "three";
          state.contains = null;
          switches();
          update();
        };
    }
    scope.onchange = () => {
      if (scope.value === "guides") sort.value = "tier";
      else if (sort.value === "tier") sort.value = "games";
      update();
    };
    min.onchange = () => {
      state.min = +min.value;
      update();
    };
    sort.onchange = update;
    find.onfocus = () => {
      if (find.getBoundingClientRect().top < 0)
        find.scrollIntoView({ block: "start" });
    };
    find.oninput = update;
    paint();
  }
  return {
    teaser,
    controls,
    mount,
    restore,
    selection: (view) => active(view).pinned,
    resetEquipment,
    reset: () => {
      Object.assign(comps, defaults);
      resetEquipment();
    },
  };
}
