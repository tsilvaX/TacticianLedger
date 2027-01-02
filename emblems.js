import {
  candidates,
  normalizeTree,
  generate,
  editBoard,
  replacements,
  position,
  buildsFor,
  teamCode,
  JAZZ,
  KDA,
} from "./tree-core.js";
const $ = (id) => document.getElementById(id);
const main = document.querySelector("main");
const esc = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const press = (node, on) => node.setAttribute("aria-pressed", on);
const assets = "https://assets.tftacademy.com/";
const img = (type, id, alt, lazy = false) =>
  `<img alt="${esc(alt)}" src="${assets}${type}/${id}.webp" decoding="async" ${lazy ? 'loading="lazy"' : ""} draggable="false"/>`;
const portrait = (id, lazy = false) =>
  `<span class="portrait c${units[id].cost}">${img("champions/champion_icons", id, units[id].name, lazy)}</span>`;
const badge = (id) =>
  img("items", data.emblems[id].id, data.bands[id].name + " Emblem");
const traitImg = (id) => img("traits", id, data.bands[id].name);
const traitName = (id) => esc(data.bands[id].name);
const name = (id) => esc(units[id].name);
let data,
  units,
  keys,
  state,
  worker,
  computing = false,
  requestId = 0,
  timer,
  plans = [],
  edits = [],
  layouts = [],
  selected = 0,
  ninth = -1,
  current,
  slots = [],
  picked = -1,
  trait = "",
  poolType = "",
  copyTimers = new Map();
// A fresh link from a friend always wins over the current tab's plan.
const sessionKey = "ledger.emblems.19";
function previousPlan() {
  try {
    return sessionStorage.getItem(sessionKey) || "";
  } catch {
    return "";
  }
}
let params = new URLSearchParams(location.search || previousPlan());
// Bench and scouting flags stay local to the tab, including on shared boards.
let owned, contested;
function readBench() {
  owned = new Map();
  contested = new Set();
  try {
    const bench = JSON.parse(sessionStorage.getItem("pivot.19"));
    if (!bench) return;
    for (const [id, count] of Object.entries(bench.owned ?? {}))
      if (Number.isInteger(count) && count > 0 && count <= 27)
        owned.set(id, count);
    if (Array.isArray(bench.contested)) contested = new Set(bench.contested);
  } catch {}
}
readBench();
window.addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  readBench();
  if (canChoose()) draw(false, slots);
});
function fieldStatus(plan) {
  const missing = plan.ids.filter((id) => !owned.has(id));
  const gold = missing.reduce((sum, id) => sum + units[id].cost, 0);
  return (
    plan.ids.length -
    missing.length +
    "/" +
    plan.ids.length +
    " held · " +
    gold +
    "g to field"
  );
}

const incoming = {
  level: params.get("level"),
  tank: params.get("tank"),
  carry: params.get("carry"),
  emblems: params.getAll("e"),
  avoid: params.getAll("skip"),
  collab: params.getAll("collab"),
};
const bounded = (value, max, def = 0) =>
  Number.isInteger(value) && value >= 0 && value < max ? value : def;
let initial = true,
  rememberGrid = params.get("grid");
let defaultSlots = [];
document.addEventListener(
  "error",
  (e) => {
    const im = e.target;
    if (im.tagName !== "IMG") return;
    im.replaceWith(
      Object.assign(document.createElement("span"), {
        className: "fallback",
        textContent: im.alt.slice(0, 2),
      }),
    );
  },
  true,
);

function populate() {
  units = Object.fromEntries(data.units.map((u) => [u.id, u]));
  keys = Object.keys(data.emblems).sort((a, b) =>
    data.bands[a].name.localeCompare(data.bands[b].name),
  );
  $("emblems").innerHTML =
    keys
      .map(
        (id) =>
          `<button data-add="${id}" title="Add ${traitName(id)} Emblem" aria-label="Add ${traitName(id)} Emblem">${badge(id)}<span>${traitName(id)}</span><b></b></button>`,
      )
      .join("") + "<p hidden>No matching emblems.</p>";
  filter();
  $("roster").replaceChildren();
  if ($("pool").open) {
    populateRoster();
    poolButtons();
  }
}
function populateRoster() {
  $("roster").innerHTML = [...data.units]
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name))
    .map(
      (u) =>
        `<button data-unit="${u.id}" title="${name(u.id)} · ${u.cost}g">${portrait(u.id)}${name(u.id)}</button>`,
    )
    .join("");
}
function inputs() {
  const picked = state.emblems;
  $("picks").innerHTML =
    picked
      .map(
        (id, i) =>
          `<button data-remove="${i}" aria-label="Remove ${traitName(id)}" title="Remove ${traitName(id)}">${badge(id)}<span>×</span></button>`,
      )
      .join("") +
    Array.from(
      { length: Math.max(0, 3 - picked.length) },
      () => '<span class="slot">+</span>',
    ).join("") +
    (picked.length < 3 ? '<span class="tree-label">The Trait Tree</span>' : "");
  $("total").textContent = picked.length + "/6";
  $("clear").disabled = !picked.length;
  for (const b of $("emblems").querySelectorAll("button")) {
    const n = picked.filter((t) => t === b.dataset.add).length;
    b.disabled = picked.length >= 6;
    b.lastElementChild.textContent = n || "";
    press(b, n > 0);
  }
  for (const id of ["tank", "carry"]) {
    const list = candidates(data, state.level, id);
    $(id).innerHTML =
      '<option value="">Auto</option>' +
      list
        .map(
          (u) =>
            `<option value="${u.id}" ${state.avoid.includes(u.id) ? "disabled" : ""}>${name(u.id)}${state.avoid.includes(u.id) ? " · excluded" : ""}</option>`,
        )
        .join("");
    $(id).value = state[id];
  }
  for (const b of document.querySelectorAll("[data-pool]"))
    b.querySelector("b").textContent = state[b.dataset.pool].length;
  for (const b of $("level").children)
    press(b, +b.dataset.level === (ninth >= 0 ? 9 : state.level));
}
function filter() {
  const needle = clean($("find").value);
  let n = 0;
  for (const btn of $("emblems").querySelectorAll("button")) {
    btn.hidden = !clean(data.bands[btn.dataset.add].name).includes(needle);
    if (!btn.hidden) n++;
  }
  $("emblems").lastElementChild.hidden = n > 0;
}
function poolButtons() {
  const needle = clean($("units-query").value);
  for (const btn of $("roster").children) {
    const id = btn.dataset.unit;
    btn.hidden = !clean(units[id].name).includes(needle);
    press(btn, state[poolType].includes(id));
    btn.disabled =
      poolType === "avoid" &&
      (state.carry === id ||
        state.tank === id ||
        (state.avoid.length >= 6 && !state.avoid.includes(id)));
  }
}
function openPool(key) {
  poolType = key;
  if (!$("roster").childElementCount) populateRoster();
  $("pool").querySelector("h2").textContent =
    key === "avoid" ? "Exclude units" : "This lobby’s Collab units";
  $("pool").querySelector("p").textContent =
    key === "avoid"
      ? "Skip up to six units. Unlock a fixed carry or tank before excluding it."
      : "Mark the champions with Collab in this lobby. The planner counts only the ones on your board.";
  $("units-query").value = "";
  poolButtons();
  $("pool").showModal();
  $("units-query").focus();
}
$("units-query").oninput = poolButtons;
$("roster").onclick = (e) => {
  const id = e.target.closest("[data-unit]")?.dataset.unit;
  if (!id) return;
  const current = state[poolType];
  state[poolType] = current.includes(id)
    ? current.filter((x) => x !== id)
    : [...current, id];
  poolButtons();
  schedule();
};
$("remove-pool").onclick = () => {
  state[poolType] = [];
  poolButtons();
  schedule();
};
for (const b of document.querySelectorAll("[data-pool]"))
  b.onclick = () => openPool(b.dataset.pool);
$("find").oninput = filter;
$("find").onkeydown = (e) => {
  if (e.key === "Enter") {
    const first = $("emblems").querySelector("button:not([hidden])");
    if (first) {
      first.click();
      $("find").select();
    }
  }
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && picked !== -1) {
    picked = -1;
    drawGrid();
  }
  if (
    e.key === "/" &&
    !e.target.matches("input, select") &&
    !document.querySelector("dialog[open]")
  ) {
    e.preventDefault();
    $("find").focus();
    $("find").select();
  }
});
$("emblems").onclick = (e) => {
  const id = e.target.closest("button")?.dataset.add;
  if (!id || state.emblems.length >= 6) return;
  state.emblems.push(id);
  schedule();
};
$("picks").onclick = (e) => {
  const spot = e.target.closest("button")?.dataset.remove;
  if (spot != null) {
    state.emblems.splice(+spot, 1);
    schedule();
  }
};
$("clear").onclick = () => {
  state.emblems = [];
  schedule();
};
$("reset").onclick = () => {
  initial = false;
  if (location.search) history.replaceState(null, "", "/emblems");
  try {
    sessionStorage.removeItem(sessionKey);
  } catch {}
  state = normalizeTree(data);
  ninth = -1;
  $("find").value = "";
  filter();
  schedule();
};
for (const id of ["carry", "tank"])
  $(id).onchange = (e) => {
    state[id] = e.target.value;
    schedule();
  };
$("about").onclick = () => $("help").showModal();
document.querySelector(".jump").onclick = () => $("solution").scrollIntoView();
document.querySelector(".back").onclick = () => $("input").scrollIntoView();
function schedule() {
  state = normalizeTree(data, state);
  inputs();
  clearTimeout(timer);
  $("busy").textContent = "Solving…";
  if ($("subs").open) $("subs").close();
  $("buy-plan").removeAttribute("href");
  $("buy-plan").setAttribute("aria-disabled", "true");
  $("replace").disabled = $("code").disabled = $("share").disabled = true;
  main.setAttribute("aria-busy", true);
  const seq = ++requestId;
  const solve = () => {
    if (seq !== requestId) return;
    if (computing) {
      worker?.terminate();
      worker = null;
    }
    try {
      worker ??= new Worker("/tree-worker.js", { type: "module" });
      worker.onmessage = (e) => finish(e.data.seq, e.data.plans);
      worker.onerror = () => {
        if (seq === requestId) {
          worker.terminate();
          worker = null;
          finish(seq, generate(data, state));
        }
      };
      computing = true;
      worker.postMessage({ seq, state, data });
    } catch {
      finish(seq, generate(data, state));
    }
  };
  timer = setTimeout(solve, 55);
}
function finish(seq, result) {
  if (seq !== requestId) return;
  computing = false;
  plans = result;
  selected = initial ? bounded(+params.get("line"), plans.length) : 0;
  if (initial && state.level === 8 && params.has("add"))
    ninth = bounded(+params.get("add"), 3, -1);
  if (state.level === 7) ninth = -1;
  edits = plans.map(() => []);
  layouts = [];
  if (initial && params.has("team") && plans.length) {
    const ids = params.get("team").split(".");
    const retained = (params.get("wear") || "").split("").map((n) => ids[+n]);
    const result = editBoard(data, state, ids, retained);
    if (result) {
      const original = plans[selected];
      const same =
        original.ids.join(".") === result.base.ids.join(".") &&
        original.holders.every(
          (h, i) => h.unit === result.base.holders[i].unit,
        ) &&
        (!ids[8] || original.extensions.some((p) => p.ids[8] === ids[8]));
      if (!same) {
        edits[selected].push({ base: original, ninth, label: "Edited board" });
        plans[selected] = result.base;
      }
      ninth = result.ninth;
    } else rememberGrid = null;
  }
  $("busy").textContent = "";
  main.setAttribute("aria-busy", false);
  $("no-board").hidden = !!plans.length;
  $("replace").disabled =
    $("code").disabled =
    $("share").disabled =
      !plans.length;
  for (const node of document.querySelectorAll(
    ".board-panel,.trait-panel,#details",
  ))
    node.hidden = !plans.length;
  if (plans.length) {
    draw();
    if (
      initial &&
      location.hash === "#solution" &&
      matchMedia("(max-width:740px)").matches
    )
      $("solution").scrollIntoView();
  } else $("lines").replaceChildren();
  initial = false;
}
function canChoose() {
  return main.getAttribute("aria-busy") === "false" && !!plans.length;
}
$("level").onclick = (e) => {
  const n = +e.target.dataset.level;
  if (!n) return;
  const level = n === 7 ? 7 : 8;
  if (n === (ninth >= 0 ? 9 : state.level)) return;
  ninth = n === 9 ? 0 : -1;
  if (level === state.level) {
    if (canChoose()) draw(true);
    else inputs();
    return;
  }
  state.level = level;
  state.tank = state.carry = "";
  schedule();
};
$("lines").onclick = (e) => {
  const i = e.target.closest("[data-line]")?.dataset.line;
  if (i == null || !canChoose()) return;
  if (+i === selected) return;
  // Comparing suggestions must not reset hand-placed hexes or the chosen ninth.
  layouts[selected] = { slots: slots.slice(), ninth };
  selected = +i;
  const saved = layouts[selected];
  if (ninth >= 0) ninth = saved?.ninth >= 0 ? saved.ninth : 0;
  draw(false, saved?.ninth === ninth ? saved.slots : undefined);
};
$("next").onclick = (e) => {
  const spot = e.target.closest("[data-addition]")?.dataset.addition;
  if (spot == null || !canChoose()) return;
  ninth = ninth === +spot ? -1 : +spot;
  draw(true);
};
function draw(keepGrid = false, layout) {
  const custom = keepGrid && !$("restore").disabled;
  const base = plans[selected];
  current = base.extensions[ninth] || base;
  picked = -1;
  trait = "";
  defaultSlots = position(data, current);
  if (layout) slots = layout.slice();
  else if (custom) {
    slots = slots.map((id) => (current.ids.includes(id) ? id : ""));
    const addition = current.ids[8];
    if (addition && !slots.includes(addition)) {
      const goal = defaultSlots.indexOf(addition);
      // Add to the nearest free hex without moving the user's eight units.
      const dist = (i) =>
        Math.abs((i % 7) - (goal % 7)) +
        Math.abs(Math.floor(i / 7) - Math.floor(goal / 7)) * 2;
      const free = slots.map((id, i) => (id ? -1 : i)).filter((i) => i >= 0);
      slots[free.sort((a, b) => dist(a) - dist(b))[0]] = addition;
    }
  } else slots = defaultSlots.slice();
  if (initial && rememberGrid) {
    const indices = rememberGrid.split(".").map(Number);
    if (
      indices.length === current.ids.length &&
      new Set(indices).size === indices.length &&
      indices.every((i) => bounded(i, 28, -1) !== -1)
    ) {
      slots.fill("");
      indices.forEach((at, i) => (slots[at] = current.ids[i]));
    }
  }
  for (const b of $("level").children)
    press(b, +b.dataset.level === current.ids.length);
  $("lines").innerHTML = plans
    .map((plan, i) => {
      const p =
        plan.extensions[
          ninth >= 0
            ? selected === i
              ? ninth
              : Math.max(0, layouts[i]?.ninth ?? 0)
            : -1
        ] || plan;
      const choice = state.carry && plans.length > 1 ? p.ids[1] : p.ids[0];
      return `<button data-line="${i}" aria-pressed="${i === selected}">${portrait(choice)}<span><b>${name(choice)}</b><small>${p.active} traits · ${p.price}g</small></span></button>`;
    })
    .join("");
  $("title").innerHTML =
    name(current.ids[0]) + " <span>+</span> " + name(current.ids[1]);
  $("price").textContent = current.price + "g";
  const edit = edits[selected].at(-1);
  document.querySelector(".edit-line").hidden = !edit;
  $("edit-label").textContent = edit?.label || "";
  $("undo-edit").textContent = edit?.slots ? "Undo swap" : "Original board";
  drawGrid();
  drawTraits();
  drawItems();
  drawNext();
}
let dragOrigin = null;
function drawGrid() {
  dragOrigin = null;
  pointTo("");
  const list = current.ids;
  $("grid").innerHTML = Array.from(
    { length: 4 },
    (_, row) =>
      '<div class="hex-row">' +
      slots
        .slice(row * 7, row * 7 + 7)
        .map((id, col) => {
          const n = row * 7 + col;
          if (!id)
            return `<button class="hex empty" data-cell="${n}" aria-label="Empty row ${row + 1} column ${col + 1}"></button>`;
          const u = units[id],
            i = list.indexOf(id),
            held = current.holders.find((h) => h.unit === id);
          const label = [
            u.name,
            current.stars[i] + "★",
            u.role,
            held ? data.bands[held.trait].name + " Emblem" : "",
            ...u.traits.map((id) => data.bands[id].name),
          ]
            .filter(Boolean)
            .join(" · ");
          return `<button draggable="true" class="hex piece c${u.cost} ${i === 0 ? "main-carry" : i === 1 ? "main-tank" : ""}" data-cell="${n}" data-id="${id}" aria-pressed="${picked === n}" aria-label="${esc(label)}" title="${esc(label)}">
     <span class="hex-art">${img("champions/champion_icons", id, u.name)}</span>
     <span class="stars s${current.stars[i]}">${"★".repeat(current.stars[i])}</span>
     <span class="hex-label${u.name.length > 8 ? " long" : ""}">${name(id)}</span>
     ${held ? `<span class="hex-emblem">${badge(held.trait)}</span>` : ""}
   </button>`;
        })
        .join("") +
      "</div>",
  ).join("");
  $("move-note").textContent =
    picked < 0
      ? owned.size
        ? fieldStatus(current)
        : matchMedia("(pointer: fine)").matches
          ? "Drag or click two hexes"
          : "Tap two hexes to swap"
      : "Select a destination · Esc to cancel";
  $("restore").disabled = slots.every((id, i) => id === defaultSlots[i]);
  if (picked < 0) {
    const buy = new URL("/pivot", location.origin);
    const exact = new URL(urlForPlan(true));
    if (current.secondary)
      exact.searchParams.set("secondary", current.secondary);
    buy.searchParams.set("buy", exact.searchParams.toString());
    $("buy-plan").href = buy.href;
    $("buy-plan").removeAttribute("aria-disabled");
    const link = new URL(urlForPlan());
    try {
      sessionStorage.setItem(sessionKey, link.search);
    } catch {}
    if (location.search && !initial && link.search !== location.search)
      history.replaceState(null, "", link.href);
  }
  highlight();
  const note = [];
  const active = (id) => current.traits.some((t) => t.id === id && t.active);
  if (active("DA_Manager19"))
    note.push("Move your carry to the Manager spotlight if safe.");
  if (active("DA_OceanSong19"))
    note.push("Place a Beach Pop instrument next to your carry.");
  if (active("DA_DemonVision19"))
    note.push("Leave a front hex for the Infernal Idol.");
  if (slots.includes("DA_Amumu19")) note.push("Keep Amumu isolated for Emo.");
  $("note").textContent = note.join(" ");
  $("note").hidden = !note.length;
}
const board = $("grid");
// Tie the portrait, item row, emblem and contributing traits together
// without changing a pinned trait or rebuilding the board on pointer moves.
let pointed = "";
function pointTo(id) {
  if (id === pointed) return;
  pointed = id;
  for (const row of document.querySelectorAll(
    "#grid .piece, #details [data-for], #traits [data-trait]",
  )) {
    const match =
      id &&
      (row.dataset.id === id ||
        row.dataset.for === id ||
        (row.dataset.trait &&
          current.traits
            .find((t) => t.id === row.dataset.trait)
            ?.members.some((m) => m.id === id)));
    row.classList.toggle("related", !!match);
  }
}
function traceUnit(e) {
  if (dragOrigin || !canChoose() || e.pointerType === "touch") return;
  const row = e.target.closest(".piece, [data-for]");
  pointTo(row?.dataset.id || row?.dataset.for || "");
}
main.addEventListener("pointerover", traceUnit);
main.addEventListener("focusin", traceUnit);
main.addEventListener("pointerleave", () => pointTo(""));
main.addEventListener("focusout", () => pointTo(""));

function endDrag() {
  board.querySelector(".drop")?.classList.remove("drop");
  dragOrigin?.classList.remove("dragging");
  dragOrigin = null;
}
board.ondragstart = (e) => {
  const piece = e.target.closest(".piece");
  if (!piece || !canChoose()) {
    e.preventDefault();
    return;
  }
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", units[piece.dataset.id].name);
  dragOrigin = piece;
  requestAnimationFrame(() => {
    if (dragOrigin === piece) piece.classList.add("dragging");
  });
};
board.ondragover = (e) => {
  if (!dragOrigin || !canChoose()) return;
  const to = e.target.closest("[data-cell]");
  const active = board.querySelector(".drop");
  if (active !== to) {
    active?.classList.remove("drop");
    to?.classList.add("drop");
  }
  if (!to) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
};
board.ondragend = endDrag;
board.ondrop = (e) => {
  e.preventDefault();
  const cell = e.target.closest("[data-cell]");
  if (!dragOrigin || !cell || !canChoose()) return endDrag();
  picked = +dragOrigin.dataset.cell;
  endDrag();
  moveTo(+cell.dataset.cell);
};
board.onclick = (e) => {
  const cell = e.target.closest("[data-cell]");
  if (!cell || !canChoose()) return;
  moveTo(+cell.dataset.cell);
};
function moveTo(n) {
  if (picked >= 0) {
    [slots[picked], slots[n]] = [slots[n], slots[picked]];
    picked = -1;
  } else if (slots[n]) picked = n;
  else return;
  drawGrid();
  $("grid")
    .querySelector('[data-cell="' + n + '"]')
    .focus({ preventScroll: true });
}
$("mirror").onclick = () => {
  if (!canChoose()) return;
  slots = slots.map((_, i) => slots[i + 6 - 2 * (i % 7)]);
  picked = -1;
  drawGrid();
};
$("restore").onclick = () => {
  if (!canChoose()) return;
  slots = defaultSlots.slice();
  picked = -1;
  drawGrid();
};
function highlight() {
  const ids = current.traits
    .find((t) => t.id === trait)
    ?.members.map((m) => m.id);
  for (const el of $("grid").querySelectorAll(".piece"))
    el.classList.toggle("dim", !!ids && !ids.includes(el.dataset.id));
  for (const el of document.querySelectorAll("[data-trait]"))
    press(el, el.dataset.trait === trait);
  if (!trait) {
    $("members").textContent = "Select a trait to highlight its holders.";
    return;
  }
  const t = current.traits.find((t) => t.id === trait);
  $("members").innerHTML =
    `<b>${traitName(trait)}${trait === KDA ? " · stars" : ""}</b> ${t.members.map((m) => name(m.id) + (m.emblem ? " + emblem" : "") + (trait === KDA ? " (" + m.amount + "★)" : "")).join(" · ")}`;
}
function drawTraits() {
  $("active").textContent = current.active + " active traits";
  $("jazz").textContent = current.traits.some((t) => t.id === JAZZ && t.active)
    ? current.active + " for Jazz"
    : "Non-unique";
  const tag = (t) =>
    `<button data-trait="${t.id}" class="${t.boosted ? "boosted" : ""}" title="${traitName(t.id)} · ${t.next ? "Next at " + t.next : "Max threshold"}">${traitImg(t.id)}<span>${traitName(t.id)}</span><b>${t.count}${t.id === KDA ? "★" : ""}${t.next ? " / " + t.next : ""}</b></button>`;
  $("traits").innerHTML = current.traits
    .filter((t) => t.active)
    .map(tag)
    .join("");
  const partial = current.traits.filter((t) => !t.active);
  $("missed").hidden = !partial.length;
  $("missed").firstElementChild.textContent =
    "Inactive traits (" + partial.length + ")";
  $("partials").innerHTML = partial.map(tag).join("");
  highlight();
}
document.querySelector(".trait-panel").onclick = (e) => {
  const id = e.target.closest("[data-trait]")?.dataset.trait;
  if (id) {
    trait = id === trait ? "" : id;
    highlight();
  }
};
function drawItems() {
  const held = current.holders;
  $("used").textContent = held.length ? held.length + " equipped" : "";
  $("holders").innerHTML = held.length
    ? held
        .map((h) => {
          const t = current.traits.find((t) => t.id === h.trait),
            recommended = data.emblems[h.trait].preferred.includes(h.unit);
          return `<button class="holder" data-for="${h.unit}" data-show="${h.trait}" title="Highlight ${traitName(h.trait)}">${badge(h.trait)}<span><b>${traitName(h.trait)}</b><small class="${t.active ? "" : "warn"}">${t.active ? t.count + (h.trait === KDA ? "★" : "") + " active" : "Needs " + (t.next - t.count) + " more"}</small></span><span class="arrow">→</span>${portrait(h.unit)}<span><b>${name(h.unit)}</b><small>${recommended ? "Academy pick" : "Role fit"}</small></span></button>`;
        })
        .join("")
    : "<p>Pick an emblem to find a holder and activate its trait.</p>";
  $("items").innerHTML = buildsFor(data, current)
    .map((row) => {
      const u = units[row.id];
      const icons = [row.emblem, ...row.items]
        .filter(Boolean)
        .map((id) => {
          const label =
            data.gear[id] ??
            data.bands[held.find((h) => h.unit === row.id).trait].name +
              " Emblem";
          return `<button class="gear ${id === row.emblem ? "special" : ""}" data-item="${id}" data-gear="${esc(label)}" aria-label="${esc(label)}" title="${esc(label)}">${img("items", id, label)}</button>`;
        })
        .join("");
      return `<div class="build" data-for="${u.id}">${portrait(u.id)}<span><b>${name(u.id)}</b><small>${row.label} · ${current.stars[current.ids.indexOf(u.id)]}★</small></span>${icons}</div>`;
    })
    .join("");
  const first = $("items").querySelector(".gear:not(.special)");
  showRecipe(first);
}
$("holders").onclick = (e) => {
  const id = e.target.closest("[data-show]")?.dataset.show;
  if (id) {
    trait = id === trait ? "" : id;
    highlight();
  }
};
function showRecipe(b) {
  for (const el of $("items").querySelectorAll("button")) press(el, el === b);
  const parts = data.recipes?.[b.dataset.item];
  const recipe = parts
    ? parts
        .map(
          (id) =>
            `<span title="${esc(data.components[id])}">${img("items", id, data.components[id])}</span>`,
        )
        .join(" + ")
    : "Emblem slot";
  $("item-info").innerHTML = `<b>${esc(b.dataset.gear)}</b>${recipe}`;
}
$("items").onclick = (e) => {
  const b = e.target.closest("[data-gear]");
  if (b) showRecipe(b);
};
function drawNext() {
  const base = plans[selected];
  $("late-title").textContent =
    state.level === 7 ? "Reroll targets" : "Level 9 options";
  $("late-note").textContent =
    state.level === 7 ? "Three-cost pair" : "Keep all eight";
  if (state.level === 7) {
    $("next").innerHTML =
      base.ids
        .slice(0, 2)
        .map(
          (id) =>
            `<div class="reroll">${portrait(id)}<b>${name(id)} ★★★</b><span>9 copies · 27g</span></div>`,
        )
        .join("") +
      "<p>Roll at 7 for this pair. Both 3★ targets cost 54g before shop refreshes.</p>";
    return;
  }
  $("next").innerHTML = base.extensions
    .map((choice, i) => {
      const id = choice.ids.at(-1);
      const gains = choice.gains.map(
        (t) => traitName(t) + " " + choice.traits.find((r) => r.id === t).step,
      );
      return `<button data-addition="${i}" aria-pressed="${ninth === i}">${portrait(id)}<span><b>${name(id)}</b><small>${gains.join(" · ") || "No new breakpoint"}</small></span><span>${ninth === i ? "Remove" : "+" + units[id].cost + "g"}</span></button>`;
    })
    .join("");
}
// Each suggested line has its own swap history. Keep the user's hexes
// intact when the replacement changes role, and offer a fresh layout via Restore.
let replacing = -1,
  options = [],
  shown = [];
function locked(i) {
  return (i === 0 && state.carry) || (i === 1 && state.tank);
}
function showOptions(index) {
  replacing = index;
  const out = current.ids[index];
  $("sub-title").textContent = "Replace " + units[out].name;
  for (const btn of $("outgoing").children)
    press(btn, +btn.dataset.out === index);
  options = replacements(data, state, current, index);
  $("sub-info").textContent = [
    index < 2
      ? "Same-cost " + (index ? "tanks" : "carries") + " only."
      : "All other units keep their hexes.",
    "Cost compares one copy. Select a row to swap.",
  ].join(" ");
  // Create portraits and breakpoint chips once per slot. A search or a
  // filter change only toggles the rows that changed visibility.
  const results = $("sub-results");
  results.innerHTML =
    options.map(optionRow).join("") +
    "<p hidden>No matching units. Try another slot or clear the filters.</p>";
  options.forEach((o, i) => {
    const u = units[o.id];
    o.row = results.children[i];
    o.terms = [u.name, ...u.traits.map((t) => data.bands[t].name)].map(clean);
  });
  sortOptions();
}
function sortOptions() {
  const choices = options.slice();
  if ($("sub-sort").value === "traits")
    choices.sort((a, b) => b.active - a.active);
  if ($("sub-sort").value === "cost") choices.sort((a, b) => a.price - b.price);
  if ($("sub-sort").value === "owned")
    choices.sort(
      (a, b) =>
        Number(owned.has(b.id)) - Number(owned.has(a.id)) ||
        Number(contested.has(a.id)) - Number(contested.has(b.id)),
    );
  const results = $("sub-results");
  const empty = results.lastElementChild;
  choices.forEach((o, i) => {
    if (results.children[i] !== o.row)
      results.insertBefore(o.row, results.children[i] || empty);
  });
  filterOptions();
}
function filterOptions() {
  const term = clean($("sub-search").value);
  const protect = $("protect").checked;
  const results = $("sub-results");
  for (const o of options) {
    const hide =
      (protect && o.offline.length > 0) ||
      !o.terms.some((s) => s.includes(term));
    if (hide !== o.row.hidden) o.row.hidden = hide;
  }
  shown = [...results.querySelectorAll("button:not([hidden])")];
  results.lastElementChild.hidden = !!shown.length;
  $("sub-total").textContent =
    shown.length + (shown.length === 1 ? " option" : " options");
  requestAnimationFrame(() => {
    results.scrollTop = 0;
  });
}
function optionRow(o) {
  const out = units[current.ids[replacing]];
  const u = units[o.id];
  const delta = o.price - current.price;
  const cost =
    delta === 0 ? "Even" : (delta > 0 ? "+" : "−") + Math.abs(delta) + "g";
  const changes = o.changes.map(({ id, before, after }) => {
    const gain = after > before;
    const value =
      before && after ? before + " → " + after : Math.max(before, after);
    return `<span class="${gain ? "gain" : "loss"}">${gain ? "+" : "−"} ${traitName(id)} ${value}</span>`;
  });
  if (!changes.length) changes.push("<span>Same breakpoints</span>");
  if (contested.has(o.id)) changes.push('<span class="loss">Contested</span>');
  if (owned.has(o.id))
    changes.push('<span class="gain">' + owned.get(o.id) + " owned</span>");
  for (const h of o.moved)
    changes.push(
      `<span class="transfer">${badge(h.trait)}${traitName(h.trait)} → ${name(h.unit)}</span>`,
    );
  if (o.offline.length)
    changes.push(
      `<span class="offline">Inactive · ${o.offline.map(traitName).join(", ")}</span>`,
    );
  return `<button data-in="${o.id}" title="Replace ${esc(out.name)} with ${name(o.id)}">
      <span class="sub-unit">${portrait(o.id, true)}<span><b>${name(o.id)}</b><small>${u.cost}g · ${esc(u.role.split(" ").at(-1))}</small></span></span>
      <span class="sub-count">${current.active} → <b class="${o.active === current.active ? "" : o.active > current.active ? "gain" : "loss"}">${o.active}</b></span>
      <span class="sub-diff">${changes.join("")}</span>
      <span class="sub-price">${cost}</span>
    </button>`;
}
$("replace").onclick = () => {
  if (!canChoose()) return;
  const tapped = current.ids.indexOf(slots[picked]);
  const index = tapped >= 0 && !locked(tapped) ? tapped : 2;
  $("outgoing").innerHTML = current.ids
    .map(
      (id, i) =>
        `<button data-out="${i}" ${locked(i) ? "disabled" : ""} title="${name(id)}${locked(i) ? " · Locked" : ""}">${portrait(id)}<span>${locked(i) ? "Locked" : name(id)}</span></button>`,
    )
    .join("");
  $("sub-search").value = "";
  $("owned-first").hidden = !owned.size;
  if (!owned.size && $("sub-sort").value === "owned")
    $("sub-sort").value = "fit";
  $("protect").checked = false;
  $("protect").disabled = !state.emblems.length;
  showOptions(index);
  $("subs").showModal();
  if (matchMedia("(pointer: fine)").matches) $("sub-search").focus();
};
$("outgoing").onclick = (e) => {
  const btn = e.target.closest("[data-out]");
  if (!btn || btn.disabled) return;
  $("sub-search").value = "";
  showOptions(+btn.dataset.out);
};
$("sub-sort").oninput = sortOptions;
$("sub-search").oninput = $("protect").oninput = filterOptions;
$("sub-search").onkeydown = (e) => {
  if (e.isComposing) return;
  const first = shown[0];
  if (!first) return;
  if (e.key === "ArrowDown") {
    e.preventDefault();
    first.focus();
  }
  if (e.key === "Enter" && shown.length === 1 && clean(e.target.value)) {
    e.preventDefault();
    first.click();
  }
};
$("sub-results").onkeydown = (e) => {
  if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
  e.preventDefault();
  const i = shown.indexOf(e.target);
  if (e.key === "ArrowUp") (shown[i - 1] || $("sub-search")).focus();
  else shown[i + 1]?.focus();
};
$("sub-results").onclick = (e) => {
  const id = e.target.closest("[data-in]")?.dataset.in;
  const option = options.find((o) => o.id === id);
  if (!option || !canChoose()) return;
  const result = editBoard(
    data,
    state,
    option.ids,
    current.holders.map((h) => h.unit),
  );
  if (!result) return;
  const old = current.ids[replacing];
  const stack = edits[selected];
  stack.push({
    base: plans[selected],
    ninth,
    slots: slots.slice(),
    label: units[old].name + " → " + units[id].name,
  });
  plans[selected] = result.base;
  ninth = result.ninth;
  $("subs").close();
  draw(
    false,
    slots.map((value) => (value === old ? id : value)),
  );
};
$("undo-edit").onclick = () => {
  if (!canChoose()) return;
  const before = edits[selected].pop();
  if (!before) return;
  plans[selected] = before.base;
  ninth = before.ninth;
  draw(false, before.slots);
};

function urlForPlan(exact = false) {
  const link = new URL("/emblems", location.origin),
    q = link.searchParams;
  for (const id of state.emblems) q.append("e", id);
  q.set("level", state.level);
  for (const role of ["carry", "tank"])
    if (state[role]) q.set(role, state[role]);
  for (const id of state.avoid) q.append("skip", id);
  for (const id of state.collab) q.append("collab", id);
  if (exact || edits[selected].length) {
    q.set("team", current.ids.join("."));
    if (current.holders.length)
      q.set(
        "wear",
        current.holders.map((h) => current.ids.indexOf(h.unit)).join(""),
      );
  }
  if (selected) q.set("line", selected);
  if (ninth >= 0) q.set("add", ninth);
  if (!$("restore").disabled)
    q.set("grid", current.ids.map((id) => slots.indexOf(id)).join("."));
  return link.href;
}
async function copy(button, text, reason) {
  if (!text || !canChoose()) return;
  const label = $(button).lastElementChild;
  try {
    await navigator.clipboard.writeText(text);
    label.textContent = "Copied";
  } catch {
    window.prompt(reason, text);
  }
  clearTimeout(copyTimers.get(button));
  copyTimers.set(
    button,
    setTimeout(
      () =>
        (label.textContent =
          button === "code" ? "Copy team code" : "Copy link"),
      1600,
    ),
  );
}
$("share").onclick = () => copy("share", urlForPlan(), "Copy this board link");
$("code").onclick = () =>
  copy("code", teamCode(data, current.ids), "Copy for TFT Team Planner");
let latest = 0,
  checking = false;
function accept(next, live) {
  if (
    !next?.units?.length ||
    !next.bands ||
    !next.emblems ||
    !next.gear ||
    !Number.isFinite(next.checked)
  )
    throw Error("Invalid data");
  if (
    data &&
    (next.checked < data.checked ||
      (!live && next.checked === data.checked && data !== next))
  )
    return;
  const changed =
    !data ||
    JSON.stringify({ ...next, checked: 0 }) !==
      JSON.stringify({ ...data, checked: 0 });
  // A delayed catalog response must not discard a swap or custom layout.
  if (changed && data && canChoose()) {
    params = new URL(urlForPlan(true)).searchParams;
    rememberGrid = params.get("grid");
    initial = true;
  }
  data = next;
  $("about").textContent = (live ? "" : "Saved · ") + data.patch + " ⓘ";
  $("stamp").textContent =
    "TFT Academy · " +
    data.patch +
    " · " +
    Object.keys(data.emblems).length +
    " emblems · " +
    new Date(data.checked).toLocaleString() +
    (live ? "" : " · Saved data");
  if (!changed) return;
  state = normalizeTree(data, state ?? incoming);
  populate();
  main.hidden = $("reset").disabled = false;
  $("loading").hidden = true;
  schedule();
}
async function read(path) {
  const r = await fetch(path, { signal: AbortSignal.timeout(11000) });
  if (!r.ok) throw Error("No data");
  return r.json();
}
async function refresh() {
  if (checking) return;
  checking = true;
  latest = Date.now();
  try {
    accept(await read("/api/emblems"), true);
  } catch {
    if (data) accept(data, false);
  } finally {
    checking = false;
  }
}
async function start() {
  const update = refresh();
  try {
    accept(await read("/tree-data.json"), false);
  } catch {}
  await update;
  if (!data) {
    $("loading").innerHTML = "Data unavailable. <button>Retry</button>";
    $("loading").firstElementChild.onclick = start;
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() - latest > 1800000) refresh();
});
start();
