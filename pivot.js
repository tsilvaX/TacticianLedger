import {
  compile,
  emblemSlug,
  withEmblemPlan,
  planFor,
  choices,
  commonBuys,
  rollBudget,
  initialPlan,
  restore,
  unitName,
} from "./pivot-core.js";
import { normalize } from "./guide-core.js";

const $ = (id) => document.getElementById(id);
const esc = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const key = "pivot.19";
const stack = [];
let data,
  boards,
  boardSource,
  imported,
  importError = false,
  main,
  backup,
  state,
  mode = "owned",
  cost = 0,
  plans,
  visible;
let units = [],
  lineNodes = [],
  active = false,
  cached = true,
  sessionSaved = true;
const mainEl = document.querySelector("main");
const name = (id) => unitName(data.units, id);
const portrait = (id) =>
  `<img width="36" height="36" alt="" decoding="async" src="https://assets.tftacademy.com/champions/champion_icons/${id}.webp" data-unit="${id}">`;
const face = (id) =>
  `<span class="face c${data.units[id].cost}" title="${esc(name(id))}"><span aria-hidden="true">${esc(name(id).slice(0, 2))}</span>${portrait(id)}</span>`;
const tier = (comp) =>
  comp.generated
    ? '<span class="tier generated" title="Your Emblems board" aria-label="Your Emblems board">◇</span>'
    : `<span class="tier t${comp.tier}">${comp.tier}</span>`;
const text = (id, value) => {
  if ($(id).textContent !== String(value)) $(id).textContent = value;
};
function buttonState(b, pressed) {
  if (b.getAttribute("aria-pressed") !== String(pressed))
    b.setAttribute("aria-pressed", pressed);
}
const noResults = (value) => `<div class="empty">${value}</div>`;
const html = new WeakMap();
function fill(id, value) {
  const root = $(id);
  if (html.get(root) === value) return;
  const focused = root.contains(document.activeElement)
    ? document.activeElement
    : null;
  const index = focused
    ? [...root.querySelectorAll("button")].indexOf(focused)
    : -1;
  root.innerHTML = value;
  html.set(root, value);
  if (index >= 0)
    root.querySelectorAll("button")[index]?.focus({ preventScroll: true });
}
document.addEventListener(
  "error",
  (e) => {
    const im = e.target,
      id = im.dataset?.unit;
    if (!id || !data?.units[id]) return;
    if (!im.dataset.retried) {
      im.dataset.retried = "1";
      im.src =
        "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/" +
        id +
        ".png";
    } else im.remove();
  },
  true,
);
function page(n) {
  mainEl.dataset.page = String(n);
  for (const btn of $("mobile").children)
    buttonState(btn, btn.dataset.page === String(n));
}
$("mobile").onclick = (e) => {
  if (e.target.matches("button")) page(e.target.dataset.page);
};
$("source").onclick = () => document.querySelector("dialog").showModal();

function notice() {
  if (!data) return;
  const old = Date.now() - data.checked > 86400000;
  text("source", `${cached || old ? "Saved · " : ""}Patch ${data.patch} ⓘ`);
  $("source").classList.toggle("warn", cached || old);
  text(
    "stamp",
    `TFT Academy · Patch ${data.patch} · ${data.comps.length} boards · Checked ${new Date(data.checked).toLocaleString()}${cached ? " · Saved data" : ""}`,
  );
  $("notice").hidden = sessionSaved && !importError;
  if (!sessionSaved)
    text("notice", "Tab storage unavailable. Reloading will clear your plan.");
  else if (importError)
    text(
      "notice",
      "Couldn’t import that Emblems board. Your plan is unchanged.",
    );
}
function store() {
  try {
    sessionStorage.setItem(key, JSON.stringify(state));
  } catch {
    sessionSaved = false;
    notice();
  }
  $("undo").disabled = !stack.length;
}
function change(fn) {
  const before = structuredClone(state);
  fn();
  if (JSON.stringify(before) === JSON.stringify(state)) return;
  stack.push(before);
  if (stack.length > 100) stack.shift();
  store();
  render();
}
function undo() {
  if (!stack.length) return;
  const before = stack.pop();
  state = restore(before, withEmblemPlan(data, before.imported));
  store();
  render();
}
$("undo").onclick = undo;
function clearSearch() {
  $("query").value = $("find").value = "";
  $("avoid").checked = false;
  $("sort").value = "fit";
  cost = 0;
  mode = "owned";
  filterUnits();
}
$("reset").onclick = () => {
  clearSearch();
  change(() => {
    state = initialPlan();
  });
  render();
  page(0);
  $("pool").scrollTop = $("matches").scrollTop = $("shopping").scrollTop = 0;
};
function adjust(id, n, flag = false, buy = false) {
  if (!id || !Object.hasOwn(data.units, id)) return;
  change(() => {
    if (flag) {
      state.contested = state.contested.includes(id)
        ? state.contested.filter((x) => x !== id)
        : [...state.contested, id];
      return;
    }
    const have = state.owned[id] || 0;
    if (buy) {
      if (state.gold !== null) {
        if (state.gold < data.units[id].cost) return;
        state.gold -= data.units[id].cost;
      }
      state.slug = main.comp.slug;
    }
    const count = Math.max(0, Math.min(27, have + n));
    if (count) state.owned[id] = count;
    else delete state.owned[id];
  });
}
function setUpPool() {
  units = Object.keys(data.units)
    .filter((id) => data.units[id].cost > 0)
    .sort(
      (a, b) =>
        data.units[a].cost - data.units[b].cost ||
        name(a).localeCompare(name(b)),
    );
  const costs = [...new Set(units.map((id) => data.units[id].cost))];
  $("costs").innerHTML = [0, ...costs]
    .map(
      (n) =>
        `<button data-cost="${n}" class="c${n}" title="${n ? n + " gold" : "All units"}">${n || "All"}</button>`,
    )
    .join("");
  $("pool").innerHTML =
    costs
      .map(
        (n) =>
          `<div class="pool-band c${n}"><b>${n}g</b><div>${units
            .filter((id) => data.units[id].cost === n)
            .map(
              (id) =>
                `<button data-id="${id}" title="${esc(name(id))} · ${n}g · ${esc(data.units[id].role)}">${face(id)}<span>${esc(name(id))}</span><em hidden></em></button>`,
            )
            .join("")}</div></div>`,
      )
      .join("") + noResults("No matching units");
  filterUnits();
}
function filterUnits() {
  const word = normalize($("find").value);
  let total = 0;
  for (const btn of $("costs").children)
    buttonState(btn, Number(btn.dataset.cost) === cost);
  for (const group of $("pool").querySelectorAll(".pool-band")) {
    let shown = 0;
    for (const btn of group.querySelectorAll("button")) {
      const id = btn.dataset.id;
      btn.hidden =
        (cost && cost !== data.units[id].cost) ||
        !normalize(name(id)).includes(word);
      if (!btn.hidden) shown++;
    }
    group.hidden = !shown;
    total += shown;
  }
  $("pool").lastElementChild.hidden = !!total;
  $("pool").scrollTop = 0;
}
function inventory() {
  const risk = mode === "contested";
  for (const btn of $("tool").children)
    buttonState(btn, btn.dataset.mode === mode);
  text(
    "hint",
    risk
      ? "Mark units being held by other players. Tap again to clear."
      : "Tap +1   ·   Shift + tap +3   ·   Right-click −1",
  );
  for (const btn of $("pool").querySelectorAll("button")) {
    const id = btn.dataset.id,
      n = state.owned[id] || 0,
      flag = state.contested.includes(id);
    const stamp = n + ":" + flag + ":" + mode;
    if (btn.dataset.stamp === stamp) continue;
    btn.dataset.stamp = stamp;
    btn.classList.toggle("held", !!n);
    btn.classList.toggle("flag", flag);
    btn.setAttribute(
      "aria-label",
      `${risk ? "Flag" : "Add"} ${name(id)}, ${n} owned${flag ? ", contested" : ""}`,
    );
    const badge = btn.lastElementChild;
    badge.hidden = !n;
    badge.textContent = n;
  }
  const ids = risk ? state.contested : Object.keys(state.owned);
  fill(
    "tray",
    ids.length
      ? ids
          .map(
            (id) =>
              `<button class="${risk ? "flag" : "held"}" data-remove="${id}" aria-label="${risk ? "Unflag" : "Remove one"} ${esc(name(id))}" title="${esc(name(id))} · ${risk ? "Unflag" : "Remove one"}">${face(id)}<em>${risk ? "×" : state.owned[id]}</em></button>`,
          )
          .join("")
      : `<span>${risk ? "No contested units" : "Select your board and bench below"}</span>`,
  );
}
$("find").oninput = filterUnits;
$("find").onkeydown = (e) => {
  if (e.key === "Enter") {
    const btn = $("pool").querySelector("button:not([hidden])");
    if (btn) {
      adjust(btn.dataset.id, e.shiftKey ? 3 : 1, mode === "contested");
      $("find").select();
    }
  }
};
$("tool").onclick = (e) => {
  if (e.target.dataset.mode) {
    mode = e.target.dataset.mode;
    inventory();
  }
};
$("tray").onclick = (e) =>
  adjust(e.target.closest("button")?.dataset.remove, -1, mode === "contested");
$("costs").onclick = (e) => {
  if (e.target.dataset.cost) {
    const n = Number(e.target.dataset.cost);
    cost = n === cost ? 0 : n;
    filterUnits();
  }
};
$("pool").onclick = (e) =>
  adjust(
    e.target.closest("button")?.dataset.id,
    e.shiftKey ? 3 : 1,
    mode === "contested",
  );
$("pool").oncontextmenu = (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  e.preventDefault();
  adjust(btn.dataset.id, -1);
};
function makeLines() {
  $("matches").replaceChildren();
  $("backup").innerHTML =
    '<option value="">Auto · next comp</option>' +
    boards
      .map(
        ({ comp }) =>
          `<option value="${comp.slug}">${comp.tier || "Emblems"} · ${esc(comp.title)}</option>`,
      )
      .join("");

  lineNodes = boards.map((b) => {
    const btn = document.createElement("button");
    btn.dataset.slug = b.comp.slug;
    btn.className = "line";
    btn.innerHTML = `<span class="title">${tier(b.comp)}<b>${esc(b.comp.title)}</b><small>${esc(b.comp.style)}</small></span><span class="held-total"></span><strong></strong><span class="faces">${b.rows.map((r) => face(r.id)).join("")}</span>`;
    $("matches").append(btn);
    return {
      btn,
      faces: btn.querySelectorAll(".face"),
      held: btn.querySelector(".held-total"),
      price: btn.querySelector("strong"),
    };
  });
  $("matches").insertAdjacentHTML(
    "beforeend",
    noResults('No matching boards. <button id="clear">Clear filters</button>'),
  );
}
function compare() {
  visible = choices(plans, {
    sort: $("sort").value,
    query: $("query").value,
    avoid: $("avoid").checked,
  });
  main = plans.find((p) => p.comp.slug === state.slug) || visible[0];
  backup =
    plans.find((p) => p !== main && p.comp.slug === state.backup) ||
    visible.find((p) => p !== main);
  text("total", visible.length);
  $("matches").querySelector(".empty").hidden = !!visible.length;
  if (
    main?.comp.generated &&
    state.slug &&
    visible.includes(main) &&
    $("sort").value === "fit"
  ) {
    visible.splice(visible.indexOf(main), 1);
    visible.unshift(main);
  }
  const positions = new Map(visible.map((p, i) => [p, i]));
  for (const p of plans) {
    const { btn, faces, held, price } = lineNodes[p.index];
    if (btn.hidden === positions.has(p)) btn.hidden = !positions.has(p);
    if (btn.hidden) continue;
    btn.style.order = positions.get(p);
    buttonState(btn, main === p);
    // Avoid rewriting hundreds of titles, badges and accessible labels
    // while typing in the comp search or changing unrelated units.
    const node = lineNodes[p.index];
    const prior = node.plan;
    if (prior === p) continue;
    node.plan = p;
    if (!prior || prior.ready !== p.ready)
      held.textContent = p.ready + " / " + p.slots;
    if (!prior || prior.cost !== p.cost) price.textContent = p.cost + "g";
    btn.setAttribute(
      "aria-label",
      `${p.comp.title}, ${p.comp.generated ? p.comp.style : "tier " + p.comp.tier}, ${p.ready} of ${p.slots} held, ${p.cost} gold to buy, ${p.disputed} contested`,
    );
    p.rows.forEach((r, i) => {
      const earlier = prior?.rows[i];
      if (
        earlier &&
        earlier.have === r.have &&
        earlier.need === r.need &&
        earlier.risk === r.risk
      )
        return;
      const f = faces[i];
      f.classList.toggle("held", !!r.have);
      f.classList.toggle("flag", r.risk);
      f.classList.toggle("carry", r.carry);
      f.title =
        name(r.id) +
        (r.carry ? " · Carry" : "") +
        " · " +
        r.have +
        "/" +
        r.need +
        (r.risk ? " · Contested" : "");
    });
  }
  text("follow", state.slug ? "Pinned ×" : "Auto");
  buttonState($("follow"), !!state.slug);
  $("follow").title = state.slug
    ? "Unpin and follow the first comp"
    : "Following the first comp. Click to pin.";
  $("follow").disabled = !main;
  for (const id of ["selected", "goal", "shopping", "open-anvil"])
    $(id).hidden = !main;
  for (const id of ["budget", "backup"])
    document.querySelector("." + id).hidden = !main;
  $("no-plan").hidden = !!main;
  if (!main) return;
  const custom = main.comp.generated;
  $("open-anvil").href = custom
    ? "/emblems?" + state.imported + "#solution"
    : "/anvil?comp=" + encodeURIComponent(main.comp.slug);
  $("open-anvil").target = custom ? "_self" : "_blank";
  text("open-anvil", custom ? "Emblems ↩︎" : "Anvil ↗");
  const goal = document.querySelector('[data-goal="guide"]');
  const label = custom ? "Plan ★" : "Guide ★";
  if (goal.textContent !== label) goal.textContent = label;
  fill(
    "selected",
    tier(main.comp) +
      `<div><b>${esc(main.comp.title)}</b><small>${esc(main.comp.style)} · ${main.ready}/${main.slots} held${state.targets[main.comp.slug] ? " · Custom" : ""}${main.disputed ? " · <span class='warn'>" + main.disputed + " contested</span>" : ""}${!positions.has(main) ? " · Outside filters" : ""}</small></div>`,
  );
  for (const opt of $("backup").options) {
    if (opt.disabled !== (opt.value === main.comp.slug))
      opt.disabled = opt.value === main.comp.slug;
  }
  $("backup").value =
    backup && state.backup === backup.comp.slug ? state.backup : "";
  $("swap").disabled = !backup;
  const shared = commonBuys(main, backup);
  fill(
    "shared",
    backup
      ? `<div class="backup-title"><b>${esc(backup.comp.title)}</b><span>${backup.ready}/${backup.slots} · ${backup.cost}g</span></div><div class="keepers">${shared.length ? "Buy for both" + shared.map((r) => `<button data-buy="${r.id}" title="Buy ${esc(name(r.id))} · ${r.left} needed on both" aria-label="Buy ${esc(name(r.id))} for both">${face(r.id)}${r.left > 1 ? "×" + r.left : ""}</button>`).join("") : "No outstanding buys in common"}</div>`
      : "Select another comp to compare shared buys.",
  );
  fill(
    "shopping",
    main.rows
      .map(
        (r) => `<div class="buy ${r.left ? "" : "done"}">
 ${face(r.id)}
 <span class="buy-unit"><b>${esc(name(r.id))} </b><small>${r.carry ? "Carry" : r.id === main.comp.tank ? "Main tank" : r.core ? (custom ? "Secondary" : "Core") : esc(data.units[r.id].role)}${r.risk ? ' · <span class="warn">Contested</span>' : ""}</small></span>
 <select class="star-picker" data-target="${r.id}" aria-label="Target for ${esc(name(r.id))}" title="Target per slot · ${r.stars.length} slot${r.stars.length === 1 ? "" : "s"}" data-custom="${r.custom != null}">
 <option value="">${r.custom == null ? r.stars.map((n) => n + "★").join("+") : "Default"}</option>
 ${[1, 2, 3, 0].map((n) => `<option value="${n}" ${r.custom === n ? "selected" : ""}>${n ? n + "★" : "Later"}</option>`).join("")}
 </select>
 <span class="copies">${r.need ? r.have + "/" + r.need : "—"}<small>${r.left ? r.cost * r.left + "g left" : r.need ? "Ready" : "Later"}</small></span>
 <button title="Correct owned copies without changing gold" data-less="${r.id}" aria-label="Remove a copy of ${esc(name(r.id))}" ${!r.have ? "disabled" : ""}>−</button>
 <button data-buy="${r.id}" aria-label="Buy ${esc(name(r.id))} for ${r.cost} gold" ${!r.left ? "disabled" : ""}>${r.left ? "Buy " + r.cost + "g" : r.need ? "✓" : "—"}</button>
 </div>`,
      )
      .join(""),
  );
  budget();
}
function budget() {
  if (!main) return;
  $("roll").disabled = state.gold === null || state.gold < 2;
  const remaining = rollBudget(state.gold, main.cost);
  const desc =
    remaining === null
      ? "Enter gold for rolls"
      : remaining.short
        ? remaining.short + "g short"
        : remaining.rolls + " rolls after buys";
  fill(
    "cash",
    `<b>${main.missing} ${main.missing === 1 ? "copy" : "copies"} · ${main.cost}g</b><span class="${remaining?.short ? "warn" : ""}">${desc}</span>`,
  );
  for (const btn of $("list").querySelectorAll("button[data-buy]")) {
    const row = main.rows.find((r) => r.id === btn.dataset.buy);
    btn.disabled = !row?.left || (state.gold !== null && state.gold < row.cost);
  }
}
function render() {
  if (boardSource !== data || imported !== state.imported) {
    boardSource = data;
    imported = state.imported;
    boards = compile(withEmblemPlan(data, imported));
    makeLines();
  }
  inventory();
  plans = boards.map((b) => planFor(b, state));
  for (const btn of $("goal").children)
    buttonState(btn, state.goal === btn.dataset.goal);
  $("gold").value = state.gold ?? "";
  compare();
}
for (const id of ["query", "sort", "avoid"])
  $(id).oninput = () => {
    $("matches").scrollTop = 0;
    compare();
  };
$("query").onkeydown = (e) => {
  if (e.key === "Enter" && visible.length)
    lineNodes[visible[0].index].btn.click();
};
$("matches").onclick = (e) => {
  if (e.target.id === "clear") {
    $("query").value = "";
    $("avoid").checked = false;
    compare();
    return;
  }
  const slug = e.target.closest("[data-slug]")?.dataset.slug;
  if (slug) {
    change(() => {
      state.slug = slug;
      if (state.backup === slug) state.backup = "";
    });
    $("shopping").scrollTop = 0;
    page(2);
  }
};
$("follow").onclick = () =>
  change(() => (state.slug = state.slug ? "" : main.comp.slug));
$("goal").onclick = (e) => {
  if (e.target.dataset.goal)
    change(() => {
      state.goal = e.target.dataset.goal;
      delete state.targets[main.comp.slug];
    });
};
$("backup").onchange = () => change(() => (state.backup = $("backup").value));
$("swap").onclick = () =>
  change(() => {
    state.slug = backup.comp.slug;
    state.backup = main.comp.slug;
  });
$("gold").oninput = (e) => {
  const v = e.target.value;
  state.gold =
    v === "" ? null : Math.max(0, Math.min(999, Math.floor(Number(v))));
  if (v !== "" && String(state.gold) !== v) e.target.value = state.gold;
  budget();
  store();
};
$("roll").onclick = () =>
  change(() => {
    if (state.gold >= 2) state.gold -= 2;
  });
$("shopping").onchange = (e) => {
  const id = e.target.dataset.target;
  if (!id) return;
  const value = e.target.value;
  change(() => {
    state.slug = main.comp.slug;
    const current = (state.targets[state.slug] ??= {});
    if (value === "") delete current[id];
    else current[id] = +value;
    if (!Object.keys(current).length) delete state.targets[state.slug];
  });
  $("shopping")
    .querySelector('[data-target="' + id + '"]')
    ?.focus({ preventScroll: true });
};
$("list").onclick = (e) => {
  const btn = e.target.closest("button");
  if (btn?.dataset.buy) adjust(btn.dataset.buy, 1, false, true);
  if (btn?.dataset.less) adjust(btn.dataset.less, -1);
};
document.addEventListener("keydown", (e) => {
  if (
    !data ||
    document.querySelector("dialog").open ||
    e.target.matches("input,select")
  )
    return;
  if (e.key === "/") {
    e.preventDefault();
    page(0);
    $("find").focus();
    $("find").select();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    undo();
  }
});

function apply(catalog, live) {
  if (
    !catalog?.comps?.length ||
    !Number.isFinite(catalog.checked) ||
    !catalog.comps.every(
      (c) =>
        /^[a-z0-9-]+$/.test(c.slug) &&
        /^[SABCDX]$/.test(c.tier) &&
        c.board.every(
          (p) => catalog.units[p.id] && [1, 2, 3].includes(p.stars),
        ),
    ) ||
    !Object.keys(catalog.units).every((id) => /^\w+$/.test(id))
  )
    throw Error("Invalid board data");
  if (data && (catalog.checked < data.checked || (!live && !cached))) return;
  cached = !live;
  if (
    data &&
    JSON.stringify([data.units, data.comps]) ===
      JSON.stringify([catalog.units, catalog.comps])
  ) {
    data = boardSource = catalog;
    notice();
    return;
  }
  const first = !data;
  if (!state) {
    try {
      state = JSON.parse(sessionStorage.getItem(key));
    } catch {}
  }
  data = catalog;
  state = restore(state, withEmblemPlan(data, state?.imported));
  const params = new URLSearchParams(location.search);
  if (first && params.has("buy")) {
    const library = withEmblemPlan(data, params.get("buy"));
    if (library.imported) {
      stack.push(structuredClone(state));
      const previous = state.slug;
      // Moving hexes does not change the player's per-unit shopping goals.
      if (
        new URLSearchParams(state.imported).get("team") !==
        new URLSearchParams(library.imported).get("team")
      )
        delete state.targets[emblemSlug];
      state = restore(state, library);
      state.slug = emblemSlug;
      if (previous && previous !== emblemSlug) state.backup = previous;
      else if (state.backup === emblemSlug) state.backup = "";
      store();
      if (sessionSaved) history.replaceState(null, "", "/pivot");
      page(2);
    } else importError = true;
  }
  setUpPool();
  mainEl.hidden = $("mobile").hidden = $("reset").disabled = false;
  page(mainEl.dataset.page);
  render();
  notice();
}
async function request(path) {
  const res = await fetch(path, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw Error("Could not refresh guides");
  return res.json();
}
let last = 0;
async function refresh() {
  if (active || (document.hidden && data)) return;
  active = true;
  last = Date.now();
  try {
    const catalog = await request("/api/guide");
    apply(catalog, true);
    try {
      localStorage.setItem(key + ".catalog", JSON.stringify(catalog));
    } catch {}
  } catch {
    cached = true;
    notice();
  } finally {
    active = false;
  }
}
async function start() {
  try {
    const sources = [key + ".catalog", "anvil.v1.catalog"]
      .map((k) => JSON.parse(localStorage.getItem(k)))
      .filter(Boolean);
    if (sources.length)
      apply(sources.sort((a, b) => b.checked - a.checked)[0], false);
  } catch {}
  const load = refresh();
  if (!data)
    try {
      apply(await request("/guide-data/catalog.json"), false);
    } catch {}
  await load;
  if (!data) {
    $("notice").innerHTML =
      'Boards unavailable. <button id="retry">Retry</button>';
    $("retry").onclick = start;
  }
}
const check = () => {
  if (Date.now() - last >= 300000) refresh();
};
document.addEventListener("visibilitychange", check);
setInterval(check, 60000);
start();
