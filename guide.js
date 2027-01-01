import { setupLayout } from "./guide-layout.js";
import {
  compareTrios,
  holderGrid,
  guideSwaps,
  sharedOffer,
  offerPath,
  tierOrder,
  artifactMatches,
  normalize,
  average,
  lineup,
  coreUnits,
  academyFit,
  recommendations,
  builds,
  matchItems,
} from "./guide-core.js";

const $ = (id) => document.getElementById(id);
const esc = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const stamp = (date) =>
  new Date(date).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const count = (value) => value.toLocaleString("en-US");
const svg = (path) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const star = svg(
  "m12 2 3.1 6.5 7.1 1-5.1 5 1.2 7.1-6.3-3.4-6.3 3.4 1.2-7.1-5.1-5 7.1-1Z",
);
const linkIcon = svg(
  "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
);
const external = svg("M14 4h6v6M20 4 9 15M10 5H4v15h15v-6");
const tier = (t) => `<b class="tier t${t}">${t}</b>`;
const option = (key, label, selected) =>
  `<option value="${key}" ${selected === key ? "selected" : ""}>${esc(label)}</option>`;
const link = (url, label) =>
  `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${external}</a>`;
const info = (label, body = "") =>
  `data-tip="${esc(label)}" data-note="${esc(body)}"`;
const acUrl = "https://tftacademy.com/tierlist/";
const assets = "https://assets.tftacademy.com/";
const cacheKey = "anvil.v1.";
function recall(key) {
  try {
    return JSON.parse(localStorage.getItem(cacheKey + key));
  } catch {
    return null;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(cacheKey + key, JSON.stringify(value));
  } catch {}
}

let catalog,
  comp,
  stats = {},
  focus = "",
  inspected = "",
  selected = "",
  offers = [],
  kind = "ornns",
  pinned = false,
  normal = false;
let trioList, fromFinder;
// Ignore identical live responses so keyboard focus and scroll positions survive.
const lastMarkup = new WeakMap();
function fill(id, html) {
  const node = $(id);
  if (lastMarkup.get(node) === html) return;
  node.innerHTML = html;
  lastMarkup.set(node, html);
}
const cachedPins = recall("pins");
const pins = new Set(Array.isArray(cachedPins) ? cachedPins : []);
let incoming = new URLSearchParams(location.search);
let pendingSlug = "";
let wanted = incoming.get("comp") || recall("comp") || "set-19-ionic-spazz";
const boards = () => lineup(catalog, comp);
const units = () => coreUnits(catalog, comp);
const specials = (type = kind) =>
  Object.keys(catalog.items)
    .filter((k) => catalog.items[k].type === type && catalog.items[k].tier)
    .sort((a, b) => catalog.items[a].order - catalog.items[b].order);
const name = (id) => catalog.units[id].name;
const itemName = (key) => catalog.items[key].name;
const shortItem = (key) => itemName(key).replace(/^Radiant /, "");
const holderLabel = (id) => name(id) + " · " + catalog.units[id].role;
function img(id, isUnit = false, lazy = false) {
  const path = isUnit ? "champions/champion_icons/" : "items/";
  const label = isUnit ? name(id) : itemName(id);
  return `<img src="${assets + path + id}.webp" alt="${esc(label)}" decoding="async" ${lazy ? 'loading="lazy"' : ""} data-id="${id}" data-unit="${isUnit}">`;
}
document.addEventListener(
  "error",
  (event) => {
    const im = event.target;
    if (im.tagName !== "IMG" || !im.dataset.id) return;
    if (!im.dataset.failed) {
      im.dataset.failed = "yes";
      im.src =
        "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-" +
        (im.dataset.unit === "true" ? "champion/" : "item/") +
        im.dataset.id +
        ".png";
    } else {
      im.replaceWith(
        Object.assign(document.createElement("b"), {
          className: "missing",
          textContent: im.alt.replace(/^Radiant /, "").slice(0, 3),
        }),
      );
    }
  },
  true,
);
const cost = (id) => `c${catalog.units[id].cost}`;
const portrait = (id, lazy = false) =>
  `<span class="portrait ${cost(id)}">${img(id, true, lazy)}</span>`;
const gear = (keys) =>
  keys
    .map((id) => `<span class="item" ${info(itemName(id))}>${img(id)}</span>`)
    .join("");

// Keep a holder fixed while comparing offers against their equipped items.
let locks = [];
let lockedUnit = "";
const lockIcon = svg("M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4M12 14v3");
function clearLocks() {
  locks = [];
  lockedUnit = "";
  if ($("lockDialog").open) $("lockDialog").close();
}
function toggleLock(key, index = -1) {
  if (index >= 0) locks.splice(index, 1);
  else {
    if (!trioList?.player || catalog.items[key]?.type !== "craftables") return;
    if (locks.length === 2) return openLocks();
    locks.push(key);
  }
  if (!locks.length) inspected = lockedUnit;
  lockedUnit = locks.length ? trioList.player.id : "";
  renderRanking();
  if ($("lockDialog").open) {
    $("lockQuery").value = "";
    if (locks.length === 2) $("lockDialog").close();
    else {
      paintLocks();
      $("lockQuery").focus();
    }
  }
}
function lockSlots() {
  return locks
    .map(
      (k, i) =>
        `<button class="item equipped" data-unlock="${i}" aria-label="Unlock ${esc(itemName(k))}" title="Remove ${esc(itemName(k))}">${img(k)}<span>×</span></button>`,
    )
    .join("");
}
function gearChoices(keys) {
  return keys
    .map((k) =>
      catalog.items[k].type === "craftables"
        ? `<button class="item keep" data-keep="${k}" aria-label="Lock ${esc(itemName(k))}" ${info(itemName(k), "Keep this item in every trio")}>${img(k)}</button>`
        : gear([k]),
    )
    .join("");
}
function paintLocks() {
  const pool = Object.keys(catalog.items)
    .filter((k) => catalog.items[k].type === "craftables")
    .sort((a, b) => itemName(a).localeCompare(itemName(b)));
  const results = matchItems(catalog.items, pool, $("lockQuery").value);
  $("lockTitle").textContent =
    name(trioList.player.id) + " · Items already built";
  $("lockState").innerHTML =
    `<span class="gear">${lockSlots()}</span><span>${locks.length === 2 ? "Remove a lock to change items" : "Keep up to two items in every trio"}</span>`;
  $("unlockAll").disabled = !locks.length;
  $("craftGrid").innerHTML =
    results
      .map(
        (k) =>
          `<button data-keep="${k}" ${locks.length === 2 ? "disabled" : ""} title="${esc(itemName(k))}">${img(k)}<span>${esc(itemName(k))}</span></button>`,
      )
      .join("") || "<span>No matching items</span>";
}
function openLocks() {
  if (!trioList?.player) return;
  $("tip").hidden = true;
  $("lockQuery").value = "";
  paintLocks();
  $("lockDialog").showModal();
  $("lockQuery").focus();
}
$("lockQuery").oninput = paintLocks;
$("lockQuery").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    $("craftGrid").querySelector("button:enabled")?.click();
  }
};
$("lockDialog").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const { keep, unlock } = button.dataset;
  if (keep) toggleLock(keep);
  if (unlock !== undefined) toggleLock(null, +unlock);
});
$("lockDialog").onclose = () =>
  $("base").querySelector("[data-lock]")?.focus({ preventScroll: true });
$("unlockAll").onclick = unlockAll;
function unlockAll() {
  inspected = lockedUnit;
  clearLocks();
  renderRanking();
}
$("applyLocks").onclick = () => $("lockDialog").close();

const ranked = () =>
  [...catalog.comps].sort(
    (a, b) => tierOrder.indexOf(a.tier) - tierOrder.indexOf(b.tier),
  );

const finder = $("finder"),
  finderDialog = $("finderDialog");
const compact = matchMedia("(max-width:1100px)");
let artifacts = [],
  artifactKeys = [],
  listRows = [],
  finderTimer;
function mountFinder() {
  if (compact.matches) finderDialog.append(finder);
  else {
    if (finderDialog.open) finderDialog.close();
    document.querySelector("main").prepend(finder);
  }
}
compact.addEventListener("change", mountFinder);
mountFinder();
$("compactComp").onclick = () => finderDialog.showModal();
$("exitFinder").onclick = () => finderDialog.close();
finderDialog.addEventListener("click", (e) => {
  if (e.target === finderDialog) finderDialog.close();
});
$("fold").onclick = () => {
  const folded = !$("artifactBody").hidden;
  $("artifactBody").hidden = folded;
  $("fold").setAttribute("aria-expanded", String(!folded));
  save("folded", folded);
};
if (recall("folded")) {
  $("artifactBody").hidden = true;
  $("fold").setAttribute("aria-expanded", "false");
}

function indexCatalog() {
  artifactKeys = specials("ornns");
  artifacts = artifacts.filter((k) => artifactKeys.includes(k));
  // Keep each search result mounted while filtering and switching comps.
  listRows = ranked().map((c) => ({
    c,
    query: normalize(
      [c.title, c.style, ...c.board.map((p) => name(p.id))].join(" "),
    ),
    matches: artifactMatches(catalog, c, artifactKeys),
  }));
  $("comps").innerHTML =
    listRows
      .map(
        ({ c }) => `<div class="entry">
    <button class="open" data-comp="${c.slug}">
      ${tier(c.tier)}${portrait(c.carry, true)}
      <span><b>${esc(c.title)}</b><small></small></span>
    </button>
    <button class="icon pin" data-pin="${c.slug}">${star}</button>
  </div>`,
      )
      .join("") + '<p class="empty" id="noComps" hidden></p>';
  listRows.forEach((r, i) => {
    r.el = $("comps").children[i];
    r.open = r.el.querySelector(".open");
    r.pin = r.el.querySelector(".pin");
  });
  $("legend").innerHTML = [...tierOrder]
    .map((t) => {
      const group = artifactKeys.filter((key) => catalog.items[key].tier === t);
      if (!group.length) return "";
      return `<div class="tierline">${tier(t)}<div>${group
        .map((key) => {
          const hits = listRows.filter((r) =>
            r.matches.some((m) => m.key === key),
          );
          const holders = [
            ...new Set(
              hits.flatMap((r) =>
                r.matches.filter((m) => m.key === key).map((m) => name(m.id)),
              ),
            ),
          ];
          const label = t + " · " + itemName(key);
          const note =
            hits.length +
            " comps" +
            (holders.length ? " · " + holders.join(", ") : "");
          return `<button class="item" data-artifact="${key}" aria-label="${esc("Find comps for " + itemName(key))}" ${info(label, note)}>${img(key)}</button>`;
        })
        .join("")}</div></div>`;
    })
    .join("");
  updateFinder();
}

function renderList(scroll = false) {
  const q = normalize($("query").value);
  let shown = 0,
    current;
  for (const { c, query, el, open, pin, hits } of listRows) {
    const starred = pins.has(c.slug);
    el.hidden =
      (pinned && !starred) ||
      !query.includes(q) ||
      (!!artifacts.length && !hits.length);
    if (el.hidden) continue;
    shown++;
    const active = c.slug === comp?.slug;
    if (active) current = el;
    el.classList.toggle("current", active);
    open.setAttribute("aria-pressed", active);
    pin.classList.toggle("saved", starred);
    pin.setAttribute("aria-label", (starred ? "Unpin " : "Pin ") + c.title);
  }
  $("count").textContent = shown;
  $("pins").classList.toggle("saved", pinned);
  $("pins").setAttribute("aria-pressed", pinned);
  $("noComps").hidden = shown > 0;
  $("noComps").textContent = pinned
    ? "No pinned comps match."
    : "No matching comps.";
  if (
    scroll &&
    current &&
    current.offsetTop + current.offsetHeight > $("comps").clientHeight
  )
    $("comps").scrollTop =
      current.offsetTop + current.offsetHeight - $("comps").clientHeight;
}

function revealItem(id, data, key) {
  if (!key) return;
  const box = $(id);
  const button = box.querySelector("[data-" + data + '="' + key + '"]');
  if (!button || box.scrollHeight <= box.clientHeight) return;
  const r = button.getBoundingClientRect(),
    parent = box.getBoundingClientRect();
  if (r.top < parent.top || r.bottom > parent.bottom)
    box.scrollTop += r.top - parent.top - 4;
}
function narrowArtifacts() {
  const text = $("artifactQuery").value;
  const matching = matchItems(catalog.items, artifactKeys, text);
  if (text) revealItem("legend", "artifact", matching[0]);
  $("resetArtifacts").disabled = !text && !artifacts.length;
  for (const el of $("legend").querySelectorAll("[data-artifact]")) {
    const key = el.dataset.artifact;
    el.classList.toggle(
      "dim",
      !matching.includes(key) && !artifacts.includes(key),
    );
    el.setAttribute("aria-pressed", artifacts.includes(key));
  }
  return matching;
}
function updateFinder() {
  narrowArtifacts();
  $("filterCount").textContent = artifacts.length
    ? artifacts.length + "/4"
    : "";
  $("compactComp").querySelector("small").textContent = artifacts.length
    ? "(" + artifacts.length + ")"
    : "";
  for (const r of listRows) {
    const hits = (r.hits = r.matches.filter((m) => artifacts.includes(m.key)));
    const { c, open } = r;
    if (artifacts.length && !hits.length) continue;
    const holder = hits[0]?.id || c.carry;

    const groups = new Map();
    for (const match of hits) {
      if (!groups.has(match.id)) groups.set(match.id, []);
      groups.get(match.id).push(match);
    }
    const subtitle = open.querySelector("small");
    const previous = open.querySelector(".portrait");
    if (previous.dataset.id !== holder) {
      previous.outerHTML = portrait(holder, true);
      open.querySelector(".portrait").dataset.id = holder;
    }
    subtitle.innerHTML = hits.length
      ? [...groups]
          .map(
            ([id, pairs]) =>
              `<span class="route">${pairs.map((h) => img(h.key)).join("")}<span>${esc(name(id))}</span></span>`,
          )
          .join("")
      : esc(c.style);
    open.dataset.tip = c.tier + " · " + c.title;
    open.dataset.note = hits.length
      ? hits
          .map((h) => itemName(h.key) + " → " + name(h.id) + " (" + h.fit + ")")
          .join(" · ")
      : c.style;
    open.setAttribute("aria-label", c.title + " · " + open.dataset.note);
  }
  renderList();
}
function applyFilter(next) {
  clearTimeout(finderTimer);
  $("finderMessage").hidden = true;
  if (next.length > 4) {
    $("finderMessage").textContent = "Choose up to four artifacts.";
    $("finderMessage").hidden = false;
    finderTimer = setTimeout(() => ($("finderMessage").hidden = true), 2200);
    return;
  }
  artifacts = next;
  $("artifactQuery").value = "";
  $("comps").scrollTop = 0;
  if (!next.length) $("legend").scrollTop = 0;
  updateFinder();
}
$("resetArtifacts").onclick = () => applyFilter([]);
$("legend").onclick = (e) => {
  const key = e.target.closest("[data-artifact]")?.dataset.artifact;
  if (key)
    applyFilter(
      artifacts.includes(key)
        ? artifacts.filter((k) => k !== key)
        : [...artifacts, key],
    );
};
$("artifactQuery").oninput = narrowArtifacts;
$("artifactQuery").onkeydown = (e) => {
  if (e.key !== "Enter") return;
  const found = narrowArtifacts();
  if (found.length === 1) applyFilter([...new Set([...artifacts, found[0]])]);
};
function openResult(slug) {
  const match = listRows.find((r) => r.c.slug === slug)?.hits[0];
  if (match) {
    kind = "ornns";
    offers = [...artifacts];
    $("find").value = "";
  }
  if (finderDialog.open) finderDialog.close();
  choose(slug, false, match);
}

function renderBoard() {
  $("tiers").dataset.kind = "";
  $("headline").innerHTML =
    `${tier(comp.tier)}<h2>${esc(comp.title)}</h2><small>${esc(comp.style)}</small><span class="guide-actions">${link(acUrl + "comps/" + comp.slug, "TFT Academy")}<button class="icon" data-share-offer aria-label="Copy comp and offers link" title="Copy comp and offers link">${linkIcon}</button></span>`;
  const byHex = new Map(comp.board.map((p) => [p.hex, p]));
  $("levels").innerHTML =
    (comp.levels || [])
      .map(
        (p) =>
          `<span ${info(name(p.id), "TFT Academy · Level " + p.level + " option")}>Lv ${p.level} ${portrait(p.id)}</span>`,
      )
      .join("") || "Priority by unit";
  $("board").innerHTML = Array.from(
    { length: 4 },
    (_, r) =>
      `<div class="row">${Array.from({ length: 7 }, (_, i) => {
        const p = byHex.get(r * 7 + i);
        if (!p) return '<div class="cell vacant"></div>';
        const { id, gear: items, stars } = p;
        const label = holderLabel(id);
        return `<div class="cell ${cost(id)} ${focus === id ? "marked" : ""}">
      <button class="token" data-focus="${id}" ${catalog.units[id].cost ? "" : "disabled"} aria-label="${esc(label)}" ${info(label, items.map(itemName).join(" · "))}>
        <span class="hex">${img(id, true)}</span>
        <span class="stars n${stars}">${"★".repeat(stars || 0)}</span>
        <b>${esc(name(id))}</b>
      </button>
      <div class="gear">${gear(items)}</div>
    </div>`;
      }).join("")}</div>`,
  ).join("");
}

function options(selectedId, all = false) {
  return (
    (all ? option("", "Auto holder", selectedId) : "") +
    boards()
      .map(({ id }) => option(id, name(id), selectedId))
      .join("")
  );
}
function mark() {
  for (const el of document.querySelectorAll(".token"))
    el.closest(".cell").classList.toggle("marked", el.dataset.focus === focus);
}
function fitNote(x) {
  const text =
    x.fit === "Guide"
      ? "TFT Academy comp guide"
      : x.fit === "Academy"
        ? "TFT Academy recommendation"
        : x.fit === "Stats"
          ? "MetaTFT stats only"
          : "No Academy match";
  return (
    text +
    (x.row
      ? " · " +
        average(x.row).toFixed(2) +
        " avg · " +
        count(x.row[0]) +
        " games"
      : " · No single-item sample")
  );
}
function renderUnits() {
  fill(
    "priorities",
    units()
      .map(({ id }) => {
        const picks = recommendations(
          catalog,
          comp,
          stats,
          Object.keys(catalog.items).filter((k) => catalog.items[k].tier),
          id,
        );
        return `<div class="unit ${id === focus ? "focused" : ""}">
      <button class="player" data-focus="${id}" aria-pressed="${focus === id}" ${info(holderLabel(id), "Click to focus this champion")}>${portrait(id)}<span>${esc(name(id))}<small>${esc(catalog.units[id].role)}</small></span></button>
      ${["ornns", "radiants"]
        .map((type) => {
          const list = picks.filter(
            (x) => catalog.items[x.key].type === type && x.fit,
          );
          const expert = list.filter((x) => x.fit !== "Stats");
          const top = (
            expert.length
              ? expert
              : list.sort((a, b) => average(a.row) - average(b.row))
          ).slice(0, 5);
          return `<div class="suggest">${
            top
              .map((x) => {
                const label =
                  itemName(x.key) + " on " + name(id) + ", tier " + x.tier;
                return `<button class="item" data-recommend="${x.key}" data-for="${id}" aria-label="${esc(label)}" ${info(x.tier + " · " + itemName(x.key), fitNote(x))}>${img(x.key)}${tier(x.tier)}</button>`;
              })
              .join("") || "—"
          }</div>`;
        })
        .join("")}
    </div>`;
      })
      .join(""),
  );
}

function renderTiers() {
  for (const el of document.querySelectorAll("[data-type]"))
    el.setAttribute("aria-pressed", el.dataset.type === kind);
  const keys = specials();
  const matches = matchItems(catalog.items, keys, $("find").value);
  if ($("find").value) revealItem("tiers", "key", matches[0]);
  if ($("tiers").dataset.kind === kind) {
    for (const el of $("tiers").querySelectorAll("[data-key]")) {
      el.classList.toggle("dim", !matches.includes(el.dataset.key));
      el.setAttribute("aria-pressed", offers.includes(el.dataset.key));
    }
    return;
  }
  $("tiers").dataset.kind = kind;
  const onBoard = boards();
  $("tiers").innerHTML = [...tierOrder]
    .map((t) => {
      const items = keys.filter((k) => catalog.items[k].tier === t);
      if (!items.length) return "";
      return `<div class="tierline">${tier(t)}<div>${items
        .map((k) => {
          const active = offers.includes(k);
          const holders = catalog.items[k].holders.map(name);
          const boardFit = onBoard
            .filter((p) => academyFit(catalog, comp, p, k))
            .map((p) => name(p.id));
          const note = boardFit.length
            ? "On board · " + boardFit.join(", ")
            : holders.length
              ? "TFT Academy · " + holders.join(", ")
              : "TFT Academy";
          return `<button class="item ${matches.includes(k) ? "" : "dim"}" data-key="${k}" aria-label="${esc(itemName(k))}" aria-pressed="${active}" ${info(itemName(k), note)}>${img(k)}</button>`;
        })
        .join("")}</div></div>`;
    })
    .join("");
}
const swapDialog = $("swapDialog");
const swapIcon = svg("M3 7h17l-4-4M21 17H4l4 4");
let swaps = [],
  swapTarget;
function renderSwaps() {
  // A late response can change the automatic holder behind the dialog.
  // Keep this comparison and its lock buttons on the champion that opened it.
  const { player, key } = swapTarget;
  const data = stats[player.id];
  const min = +$("min").value;
  swaps = guideSwaps(catalog, data, player, key, { min, locked: locks });
  const id = player.id;
  const icons = (keys) =>
    keys
      .map(
        (k) =>
          `<span class="item" title="${esc(itemName(k))}">${img(k)}</span>`,
      )
      .join("");
  fill(
    "swapContext",
    `${portrait(id)}<b>${esc(name(id))}</b>${swapIcon}${icons([key])}<b>${esc(itemName(key))}</b><small>${esc(comp.title)}</small>`,
  );
  const reasons = {
    locked: "Item locked",
    sample: "Below " + min,
    special: "Special pair",
  };
  const active = $("swapRows").contains(document.activeElement)
    ? document.activeElement.dataset.swap
    : null;
  const html = swaps
    .map(({ out, gear, keep, row, blocked }, i) => {
      const label = out ? icons([out]) + esc(itemName(out)) : "Guide build";
      const action = !out
        ? ""
        : blocked
          ? `<small>${reasons[blocked]}</small>`
          : `<button data-swap="${i}" aria-label="Lock ${esc(keep.map(itemName).join(" and "))}">${lockIcon}Lock pair</button>`;
      const metrics = row
        ? `<b data-stat="Avg">${average(row).toFixed(2)}</b>
      <span data-stat="Top 4">${((100 * row[2]) / row[0]).toFixed(1)}%</span>
      <span data-stat="Games" class="${row[0] < Math.max(100, min) ? "thin" : ""}">${count(row[0])}</span>
      <span class="swap-action">${action}</span>`
        : '<span class="swap-missing">No published sample</span>';
      return `<div class="swap-line"><span class="swap-out">${label}</span>
      <span class="gear">${icons(gear)}</span>${metrics}</div>`;
    })
    .join("");
  fill(
    "swapRows",
    html || `<p class="empty">${esc(issues[id] || "Checking MetaTFT…")}</p>`,
  );
  if (active)
    $("swapRows")
      .querySelector(`[data-swap="${active}"]`)
      ?.focus({ preventScroll: true });
  const cached = data && (issues[id] || Date.now() - data.updated > 86400000);
  $("swapNotes").textContent =
    `MetaTFT · Ranked Plat+ · All comps · 3 days · ${catalog.patch}` +
    (data ? " · " + (cached ? "Cached · " : "") + stamp(data.updated) : "") +
    " · All published samples. Lock pair keeps the other two items in your trio list.";
}
function openSwaps() {
  if (!$("base").querySelector("[data-swaps]") || swapDialog.open) return;
  swapTarget = { player: trioList.player, key: trioList.key };
  $("tip").hidden = true;
  renderSwaps();
  swapDialog.showModal();
  swapDialog.scrollTop = 0;
}
$("swapRows").onclick = (e) => {
  const button = e.target.closest("[data-swap]");
  if (!button) return;
  const option = swaps[+button.dataset.swap];
  if (!option?.row || option.blocked || !option.keep) return;
  locks = [...option.keep];
  lockedUnit = swapTarget.player.id;
  inspected = lockedUnit;
  swapDialog.close();
  renderRanking();
  $("builds").focus({ preventScroll: true });
};
const compareDialog = $("offerCompare");
let comparisonKeys = [];
let comparisonView = "offers";
function openComparison(grid = false, shared = null) {
  if (compareDialog.open || !comp || (!offers.length && !selected)) return;
  // Late unit responses may change the ranking. Keep the dialog's shortcuts
  // and click targets in their original positions while it is open.
  comparisonKeys = shared
    ? [...offers]
    : offers.length
      ? rankOffers(focus).map((row) => row.key)
      : [selected];
  comparisonView = lockedUnit
    ? "offers"
    : shared?.singles
      ? "items"
      : grid || comparisonKeys.length === 1
        ? "units"
        : "offers";
  $("singleMode").disabled = $("gridMode").disabled = !!lockedUnit;
  $("gridMode").title = lockedUnit
    ? "Remove item locks to compare different champions"
    : "Compare all key units (M)";
  $("singleMode").title = lockedUnit
    ? $("gridMode").title
    : "One copy of the item on each key unit";
  const fixed = lockedUnit || focus;
  $("compareUnit").innerHTML = options(fixed, true);
  $("compareUnit").disabled = !!lockedUnit;
  for (const [source, target] of [
    ["sort", "compareOrder"],
    ["min", "compareMin"],
  ]) {
    $(target).innerHTML = $(source).innerHTML;
    $(target).value = $(source).value;
  }
  $("compareAll").checked = $("all").checked;
  if (shared) {
    $("compareMin").value = shared.min;
    $("compareOrder").value = shared.sort;
    $("compareAll").checked = shared.all;
  }
  $("compareLocks").textContent = locks.length
    ? "Locked · " + locks.map(shortItem).join(" + ")
    : "";
  $("compareComp").textContent = comp.title + " · " + catalog.patch;
  $("tip").hidden = true;
  renderComparison();
  compareDialog.showModal();
  compareDialog.scrollTop = 0;
}
function switchComparison(view) {
  if (view !== "offers" && lockedUnit) return;
  comparisonView = view;
  renderComparison();
}
$("offerMode").onclick = () => switchComparison("offers");
$("gridMode").onclick = () => switchComparison("units");
$("singleMode").onclick = () => switchComparison("items");
$("shareGrid").innerHTML = linkIcon;
$("shareGrid").onclick = () => copyOffer($("shareGrid"), comparisonSettings());
$("holderGrid").onkeydown = (e) => {
  const move = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  }[e.key];
  if (!move || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
  const cell = e.target.closest("td");
  if (!cell) return;
  e.preventDefault();
  const table = cell.closest("table");
  table.rows[cell.parentElement.rowIndex + move[0]]?.cells[
    cell.cellIndex + move[1]
  ]
    ?.querySelector("button")
    ?.focus();
};

function comparisonSource(ids) {
  const times = [];
  let cached = false;
  for (const id of new Set(ids)) {
    const data = stats[id];
    if (!data || data.unit !== id || data.patch !== catalog.patch) continue;
    times.push(data.updated);
    cached ||= !!issues[id] || Date.now() - data.updated > 86400000;
  }
  $("compareFoot").textContent =
    "MetaTFT · Ranked Plat+ · 3 days · All comps" +
    (times.length
      ? " · " + (cached ? "Cached · " : "") + stamp(Math.min(...times))
      : "");
  $("compareFoot").classList.toggle("thin", cached);
}

function gridCell(
  { key, player, fit, best, single, reason },
  { min, singles },
) {
  const id = player.id;
  const holder = itemName(key) + " on " + name(id);
  const showFit = fit ? `<span class="grid-fit">${fit}</span>` : "";
  const notes =
    fit === "Guide"
      ? "Academy guide or alternative"
      : fit
        ? "TFT Academy recommendation"
        : "";
  let label, body;
  if (best || single) {
    const row = single || best.row;
    const avg = average(row).toFixed(2);
    const pct = ((100 * row[2]) / row[0]).toFixed(1) + "%";
    const games = count(row[0]);
    label =
      (single ? "One copy" : best.gear.map(itemName).join(" + ")) +
      " · " +
      avg +
      " avg · " +
      pct +
      " top 4 · " +
      games +
      " games";
    if (best?.out.length)
      label += " · Replaces " + best.out.map(itemName).join(" + ");
    const pair = single
      ? ""
      : `<span class="grid-pair">${best.gear
          .slice(1)
          .map((k) => img(k))
          .join("")}</span>`;
    body = `${pair}<span class="grid-stats"><strong>${avg}</strong><span>${pct}</span><span class="${row[0] < 100 ? "thin" : ""}">${games}</span></span>`;
  } else {
    label = {
      sample: "Below " + min,
      partners: "Special partners only",
      data: issues[id] || "Loading…",
      missing: singles ? "No sample" : "No trio",
    }[reason];
    body = `<span class="grid-empty">${reason === "missing" ? "—" : esc(label)}</span>`;
  }
  const description = esc([holder, notes, label].filter(Boolean).join(" · "));
  return `<button class="grid-cell" data-compare-key="${key}" data-holder="${id}" title="${description}" aria-label="${description}">${showFit}${body}</button>`;
}
function renderGrid(settings) {
  const rows = holderGrid(catalog, comp, stats, comparisonKeys, settings);
  const grid = $("holderGrid");
  const prev = grid.contains(document.activeElement)
    ? document.activeElement.dataset
    : null;
  const measure = settings.singles ? "One copy" : "Top trio";
  const headers = comparisonKeys
    .map(
      (k) =>
        `<th scope="col" title="${esc(itemName(k))}"><span class="grid-item"><span>${img(k)}${tier(catalog.items[k].tier)}</span><b>${esc(shortItem(k))}</b></span></th>`,
    )
    .join("");
  const body = rows
    .map(
      ({
        player,
        cells,
      }) => `<tr><th scope="row"><span class="grid-champ">${portrait(player.id)}${esc(name(player.id))}</span></th>
    ${cells.map((cell) => `<td>${gridCell(cell, settings)}</td>`).join("")}</tr>`,
    )
    .join("");
  fill(
    "holderGrid",
    `<div class="grid-key"><span>${measure} · Avg · Top 4 · Games</span><span>— No sample</span><span>Guide = comp build or alternative · Academy = unit recommendation</span></div>
    <table aria-label="${measure} by champion and offer"><thead><tr><th scope="col">Holder</th>${headers}</tr></thead><tbody>${body}</tbody></table>`,
  );
  if (prev)
    grid
      .querySelector(
        `[data-holder="${prev.holder}"][data-compare-key="${prev.compareKey}"]`,
      )
      ?.focus({ preventScroll: true });
  comparisonSource(rows.map((r) => r.player.id));
}
function comparisonSettings() {
  return {
    singles: comparisonView === "items",
    sort: $("compareOrder").value,
    min: +$("compareMin").value,
    all: $("compareAll").checked,
    locked: locks,
  };
}
function renderComparison() {
  const holder = $("compareUnit").value;
  const gridMode = comparisonView !== "offers";
  const singles = comparisonView === "items";
  $("compareHeading").textContent = singles ? "Compare items" : "Compare trios";
  $("compareOrder").hidden = singles;
  $("compareAll").parentElement.hidden = singles;
  $("offerMode").setAttribute("aria-pressed", !gridMode);
  $("gridMode").setAttribute("aria-pressed", comparisonView === "units");
  $("singleMode").setAttribute("aria-pressed", singles);
  $("compareUnit").hidden = gridMode;
  $("comparisonRows").hidden = gridMode;
  compareDialog.querySelector(".compare-head").hidden = gridMode;
  $("holderGrid").hidden = !gridMode;
  $("shareGrid").hidden = !gridMode;
  const settings = comparisonSettings();
  if (gridMode) return renderGrid(settings);
  if (holder) requestUnit(holder);
  const ranked = rankOffers(holder);
  const rows = compareTrios(
    catalog,
    comp,
    stats,
    comparisonKeys.map((key) => ranked.find((row) => row.key === key)),
    holder,
    settings,
  );
  const reasons = {
    holder: "Choose a holder to inspect this item",
    sample: `No matching trio with ${settings.min}+ games`,
    partners: "Only special partners published",
    locks: "No match with locked items",
    missing: "No published trio",
  };
  const previous = $("comparisonRows").contains(document.activeElement)
    ? document.activeElement.dataset.compareKey
    : null;
  const icons = (keys) =>
    keys
      .map((k) => `<span title="${esc(itemName(k))}">${img(k)}</span>`)
      .join("");
  fill(
    "comparisonRows",
    rows
      .map(({ key, player, best, reason, total }) => {
        const id = player?.id || "";
        if (id && !holder) requestUnit(id);
        const start = `<span class="compare-offer">${tier(catalog.items[key].tier)}${icons([key])}<b>${esc(shortItem(key))}</b></span>
      <span class="compare-name">${id ? portrait(id) + esc(name(id)) : "No match"}</span>`;
        const button = `<button type="button" class="comparison" data-compare-key="${key}" data-holder="${id}" ${id ? "" : "disabled"} title="Open trios · ${esc(itemName(key))}${id ? " on " + esc(name(id)) : ""}">`;
        if (!best) {
          const text =
            reason === "data"
              ? issues[id] || "Checking MetaTFT…"
              : reasons[reason];
          return (
            button +
            start +
            `<span class="compare-none">${esc(text)}</span></button>`
          );
        }
        const { gear: keys, out, row } = best;
        const swap = out.length
          ? out.map(shortItem).join(" + ")
          : player.gear.length
            ? "None"
            : "No guide build";
        return (
          button +
          start +
          `<span class="compare-items">${icons(keys)}<small>${total} ${total === 1 ? "trio" : "trios"}</small></span>
      <span class="compare-out">${esc(swap)}</span>
      <span class="compare-avg"><b>${average(row).toFixed(2)}</b></span>
      <span class="compare-top">${((100 * row[2]) / row[0]).toFixed(1)}%</span>
      <span class="compare-size ${row[0] < 100 ? "thin" : ""}">${count(row[0])}</span></button>`
        );
      })
      .join(""),
  );
  if (previous)
    $("comparisonRows")
      .querySelector(`[data-compare-key="${previous}"]`)
      ?.focus({ preventScroll: true });
  comparisonSource(rows.map((r) => r.player?.id));
}
$("compareOffers").onclick = () => openComparison();
compareDialog.onchange = renderComparison;
$("holderGrid").onclick = $("comparisonRows").onclick = (e) => {
  const button = e.target.closest("button");
  if (!button || !button.dataset.holder) return;
  const key = button.dataset.compareKey;
  const id = button.dataset.holder;
  $("min").value = $("compareMin").value;
  $("sort").value = $("compareOrder").value;
  $("all").checked = $("compareAll").checked;
  compareDialog.close();
  resetChoice(key);
  inspected = id;
  focus = comparisonView === "offers" ? $("compareUnit").value : id;
  if (!offers.length) offers = [key];
  if (!focus) fromFinder = { key, id };
  update();
  $("builds").focus({ preventScroll: true });
  if (matchMedia("(max-width:780px)").matches) $("trios").scrollIntoView();
};

function rankOffers(scope) {
  const all = recommendations(
    catalog,
    comp,
    stats,
    offers.length ? offers : specials(),
    scope,
  );
  if (fromFinder && !scope) {
    const pick = all.find((x) => x.key === fromFinder.key);
    const hit = pick?.holders.find((x) => x.id === fromFinder.id && x.fit);
    if (hit) Object.assign(pick, hit);
  }
  return all;
}
function renderRanking() {
  const picked = offers.length > 0;
  const all = rankOffers(focus);
  const top = picked ? all : all.filter((x) => x.fit).slice(0, 4);
  $("compareOffers").hidden = !offers.length && !selected;
  if (compareDialog.open) renderComparison();
  // Ranking and comparing items never imposes an item on the trio list.
  const chosen = selected ? all.find((x) => x.key === selected) : null;
  const id =
    inspected ||
    lockedUnit ||
    chosen?.id ||
    focus ||
    units()[0]?.id ||
    boards()[0].id;
  const key = normal ? "" : chosen?.key || "";
  fill(
    "offerTitle",
    picked
      ? "<span>Your options · </span>" + offers.length + "/4"
      : "Top matches",
  );
  fill("scope", options(focus, true));
  $("clear").disabled =
    !focus && !picked && !selected && !normal && !inspected && !lockedUnit;
  $("choice").style.setProperty("--slots", picked ? top.length : 4);
  fill(
    "ranking",
    top
      .map((x) => {
        const unit = x.fit || focus;
        const holder = unit
          ? `${portrait(x.id)}<b>${esc(name(x.id))}</b>`
          : "No match";
        return `<button class="pick ${x.key === key ? "chosen" : ""}" data-inspect="${x.key}" aria-pressed="${x.key === key}" ${info(itemName(x.key) + (unit ? " · " + name(x.id) : ""), fitNote(x))}>
      <span>${tier(x.tier)}${img(x.key)}<b>${esc(shortItem(x.key))}</b></span>
      <span>${holder}</span>
      <span class="fit ${x.fit.toLowerCase()}">${x.fit || "—"}</span>
      <span>${unit && x.row ? average(x.row).toFixed(2) : "—"}</span>
      <span>${unit && x.row ? count(x.row[0]) : "—"}</span></button>`;
      })
      .join("") ||
      '<p class="empty">No published matches for this unit. Select an item above to check its builds.</p>',
  );
  for (const x of top) if (x.fit) requestUnit(x.id);
  if (!chosen?.fit && !inspected && !lockedUnit && !focus && key) {
    renderBuilds(id, key, true);
  } else {
    requestUnit(id);
    renderBuilds(id, key);
  }
}
function renderBuilds(id, key, noFit = false) {
  const player = boards().find((p) => p.id === id);
  const settings = {
    sort: $("sort").value,
    min: Number($("min").value),
    all: $("all").checked,
    locked: locks,
  };
  const data = stats[id];
  const rows = builds(catalog, data, player, key, settings);
  const canSwap = key && player.gear.length === 3 && !player.gear.includes(key);
  const baseLabel = canSwap
    ? `<button data-swaps title="Compare one-item swaps (S)" aria-label="Compare guide swaps" aria-haspopup="dialog">${swapIcon}Swaps</button>`
    : "<span>Guide build</span>";
  fill(
    "holder",
    (noFit ? option("", "Select unit", "") : "") + options(noFit ? "" : id),
  );
  fill(
    "base",
    noFit
      ? ""
      : `${baseLabel}<div class="gear">${gearChoices(player.gear) || "—"}</div><span class="sub">${esc(player.gear.map(shortItem).join(" · "))}</span>
    <div class="held"><span class="gear">${lockSlots()}</span><button data-lock aria-haspopup="dialog" aria-label="Lock crafted items" title="Keep items already built on ${esc(name(id))}">${lockIcon}${locks.length ? `${locks.length}/2` : "Lock items"}</button></div>`,
  );
  $("regular").hidden = !selected;
  $("regular").setAttribute("aria-pressed", normal);
  $("regular").textContent = normal ? "Back to item" : "Standard builds";
  fill(
    "trioKey",
    key
      ? `${img(key)} ${esc(itemName(key))} <span>×</span>`
      : "No required item",
  );
  $("trioKey").disabled = !key;
  $("regular").disabled = noFit;
  $("trioKey").title = key
    ? "Remove required item"
    : "Select an item to filter";
  let empty = "";
  if (noFit) empty = "No recommended holder. Choose a unit to check the item.";
  else if (!data) empty = issues[id] || "Checking MetaTFT…";
  else if (!rows.length) {
    const low = builds(catalog, data, player, key, { ...settings, min: 1 });
    const extra = builds(catalog, data, player, key, {
      ...settings,
      min: 1,
      all: true,
    });
    empty = low.length
      ? 'Below the game minimum. <button class="link" data-loosen="min">Show smaller samples</button>'
      : extra.length
        ? 'Only special partners found. <button class="link" data-loosen="all">Show all builds</button>'
        : locks.length
          ? 'No published trios with these items. <button class="link" data-unlock-all>Clear locks</button>'
          : "No published trios for this combination.";
  }
  $("totalTrios").textContent = empty ? "" : count(rows.length);
  const identity = [
    comp.slug,
    id,
    key,
    noFit,
    settings.min,
    settings.sort,
    settings.all,
    ...locks,
  ].join("|");
  if (
    trioList?.identity !== identity ||
    trioList?.data !== data ||
    trioList?.player !== player ||
    trioList?.empty !== empty
  ) {
    const same = trioList?.identity === identity;
    const top = same ? $("builds").scrollTop : 0;
    const shown = same ? trioList.cursor : 0;
    trioList = { identity, player, key, rows, data, empty, cursor: 0 };
    const moreSamples =
      settings.min > 1 && data && !noFit
        ? builds(catalog, data, player, key, { ...settings, min: 1 }).length -
          rows.length
        : 0;
    trioList.tail =
      moreSamples > 0
        ? `<button class="more link" data-loosen="min">Include ${count(moreSamples)} smaller sample${moreSamples === 1 ? "" : "s"}</button>`
        : "";
    $("builds").innerHTML = empty ? `<p class="empty">${empty}</p>` : "";
    if (!empty) appendTrios(Math.max(20, shown));
    $("builds").scrollTop = top;
    requestAnimationFrame(scrollCue);
  }
  if (swapDialog.open) renderSwaps();
  const note =
    (issues[id] || Date.now() - data?.updated > 86400000) && data
      ? "Cached · "
      : "";
  fill(
    "attribution",
    `${link("https://www.metatft.com/units/" + id, "MetaTFT")}<span>Ranked · Plat+ · 3 days · All comps</span><span class="${note ? "thin" : ""}">${data ? note + stamp(data.updated) : ""}</span>`,
  );
}

let noticeTimer;
// Append a small batch without rebuilding or moving previously visible trios.
function appendTrios(n = 20) {
  if (!trioList || trioList.empty) return;
  const { rows, player, cursor, tail } = trioList;
  if (cursor >= rows.length) return;
  trioList.cursor = Math.min(cursor + n, rows.length);
  const html = rows
    .slice(cursor, trioList.cursor)
    .map(({ gear: keys, row, out }) => {
      const subtitle = player.gear.length
        ? out.length
          ? out.map(itemName).join(", ")
          : "None"
        : "No guide build";
      const drop =
        out.length === 1
          ? itemName(out[0])
          : out.length > 1
            ? out.length + " items"
            : player.gear.length
              ? "None"
              : "—";
      return `<div tabindex="0" class="build" ${info(keys.map(itemName).join(" + "), "Replaces · " + subtitle)}>
      <div class="gear">${gearChoices(keys)}</div>
      <span class="swap" ${info("Replaces · " + subtitle, keys.map(itemName).join(" + "))}>${out.length > 1 ? `<span class="gear">${gear(out)}</span>` : esc(drop)}</span>
      <b>${average(row).toFixed(2)}</b><span>${((100 * row[2]) / row[0]).toFixed(1)}%</span><span class="${row[0] < 100 ? "thin" : ""}">${count(row[0])}</span>
    </div>`;
    })
    .join("");
  $("builds").insertAdjacentHTML(
    "beforeend",
    html + (trioList.cursor === rows.length ? tail : ""),
  );
}
$("builds").addEventListener(
  "scroll",
  (e) => {
    const region = e.currentTarget;
    scrollCue();
    if (region.scrollHeight - region.scrollTop - region.clientHeight < 300)
      appendTrios();
  },
  { passive: true },
);
function scrollCue() {
  const region = $("builds"),
    badge = $("totalTrios");
  const overflow = region.scrollHeight - region.clientHeight;
  if (
    overflow <= 0 &&
    region.clientHeight &&
    trioList &&
    !trioList.empty &&
    trioList.cursor < trioList.rows.length
  ) {
    appendTrios();
    requestAnimationFrame(scrollCue);
    return;
  }
  badge.classList.toggle("more-below", overflow - region.scrollTop > 3);
}
new ResizeObserver(scrollCue).observe($("builds"));
function message(text) {
  clearTimeout(noticeTimer);
  $("message").textContent = text;
  $("message").hidden = !text;
  noticeTimer = setTimeout(() => ($("message").hidden = true), 3500);
}
function resetChoice(item = "") {
  $("message").hidden = true;
  $("builds").scrollTop = 0;
  inspected = "";
  selected = item;
  fromFinder = null;
  normal = false;
}
function update() {
  $("tip").hidden = true;
  mark();
  renderUnits();
  renderTiers();
  renderRanking();
}
function addOffer(key) {
  if (offers.includes(key)) {
    offers = offers.filter((k) => k !== key);
    if (selected === key) resetChoice();
  } else if (offers.length < 4) {
    offers.push(key);
    resetChoice(key);
  } else return message("Four selected. Deselect an item or clear the offer.");
  $("find").value = "";
  renderTiers();
  renderRanking();
}
function enterItems(str) {
  const parts = str
    .split(/[,;|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const batch = parts.map((s) => matchItems(catalog.items, specials(), s));
  if (!batch.length || batch.some((a) => a.length !== 1)) {
    return message("Use a unique name for each item, separated by commas.");
  }
  const next = [...new Set([...offers, ...batch.flat()])];
  if (next.length > 4) return message("Choose up to four items.");
  offers = next;
  if (offers.length === 4 || parts.length > 1) $("find").blur();
  $("find").value = "";
  resetChoice(batch.length === 1 ? batch[0][0] : "");
  update();
}

function guideNotice(text) {
  const bar = $("guide-notice");
  bar.hidden = !text;
  bar.querySelector("span").textContent = text;
}
function rememberComp() {
  save("comp", wanted);
  history.replaceState(null, "", offerPath(comp, "ornns", [], ""));
}
$("guide-notice").querySelector("button").onclick = () => {
  guideNotice("");
  pendingSlug = "";
  incoming = null;
  rememberComp();
};
const copyTimers = new WeakMap();
async function copyOffer(button, grid = null) {
  const url = new URL(
    offerPath(comp, kind, grid ? comparisonKeys : offers, focus, grid),
    location.origin,
  );
  try {
    await navigator.clipboard.writeText(url.href);
    clearTimeout(copyTimers.get(button));
    button.innerHTML = svg("m5 12 5 5L20 7");
    copyTimers.set(
      button,
      setTimeout(() => {
        button.innerHTML = linkIcon;
      }, 1200),
    );
  } catch {
    prompt("Copy comp and offers link", url.href);
  }
}
function choose(slug, scroll = false, match = null) {
  clearLocks();
  let sharedGrid;
  const requested = catalog.comps.find((c) => c.slug === slug);
  comp = requested || ranked()[0];
  pendingSlug = requested ? "" : slug;
  wanted = comp.slug;
  resetChoice();
  focus = "";
  guideNotice("");
  if (requested) {
    if (incoming?.get("comp") === slug) {
      const input = sharedOffer(catalog, comp, incoming);
      if (input) {
        kind = input.kind;
        offers = input.offers;
        focus = input.focus;
        sharedGrid = input.grid;
      } else
        guideNotice(
          "These shared options are unavailable. Showing the comp without filters.",
        );
    }
    incoming = null;
    rememberComp();
  } else {
    offers = [];
    guideNotice(
      "Requested comp unavailable. Showing " + comp.title + " instead.",
    );
  }
  if (match) {
    inspected = match.id;
    fromFinder = match;
  }
  renderList(scroll);
  renderBoard();
  loadCore();
  update();
  if (sharedGrid) openComparison(true, sharedGrid);
}
$("pins").innerHTML = star;
$("pins").onclick = () => {
  pinned = !pinned;
  renderList();
};
$("query").oninput = () => {
  $("comps").scrollTop = 0;
  renderList();
};
$("query").onkeydown = (e) => {
  if (e.key === "Enter")
    $("comps").querySelector(".entry:not([hidden]) .open")?.click();
};

$("collapse").onclick = () => {
  $("board").hidden = !$("board").hidden;
  $("collapse").textContent = $("board").hidden ? "Show board" : "Hide board";
};
$("find").oninput = () => {
  if (comp) renderTiers();
};
$("find").onkeydown = (e) => {
  if (e.key === "Enter") enterItems(e.target.value);
};
$("find").onpaste = (e) => {
  const text = e.clipboardData.getData("text");
  if (/[,;|\n]/.test(text)) {
    e.preventDefault();
    enterItems(text);
  }
};
$("clear").onclick = () => {
  clearLocks();
  focus = "";
  offers = [];
  $("find").value = "";
  resetChoice();
  update();
};
function setFocus(id) {
  if (id !== lockedUnit) clearLocks();
  focus = id;
  resetChoice();
  if (id) requestUnit(id);
  update();
}
$("scope").onchange = (e) => setFocus(e.target.value);
$("holder").onchange = (e) => {
  if (lockedUnit !== e.target.value) clearLocks();
  inspected = e.target.value;
  $("builds").scrollTop = 0;
  renderRanking();
};
$("regular").onclick = $("trioKey").onclick = () => {
  normal = !normal;
  inspected = normal ? $("holder").value : "";
  if (normal) $("all").checked = false;
  $("builds").scrollTop = 0;
  renderRanking();
};
for (const id of ["sort", "min", "all"])
  $(id).onchange = () => {
    $("builds").scrollTop = 0;
    renderRanking();
  };
document.querySelector("main").onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const a = button.dataset;
  if (a.shareOffer !== undefined) return copyOffer(button);
  if (a.swaps !== undefined) return openSwaps();
  if (a.lock !== undefined) return openLocks();
  if (a.unlock !== undefined) return toggleLock(null, +a.unlock);
  if (a.unlockAll !== undefined) return unlockAll();
  if (a.keep) return toggleLock(a.keep);
  if (a.comp) return openResult(a.comp);
  if (a.pin) {
    pins.has(a.pin) ? pins.delete(a.pin) : pins.add(a.pin);
    save("pins", [...pins]);
    return renderList();
  }
  if (a.type && kind !== a.type) {
    offers = [];
    kind = a.type;
    $("find").value = "";
    resetChoice();
    update();
  }
  if (a.focus) return setFocus(focus === a.focus ? "" : a.focus);
  if (a.key) return addOffer(a.key);
  if (a.recommend) {
    const type = catalog.items[a.recommend].type;
    if (kind !== type) {
      kind = type;
      offers = [];
    }
    if (!offers.includes(a.recommend) && offers.length === 4)
      return message("Deselect one item first.");
    if (!offers.includes(a.recommend)) offers.push(a.recommend);
    if (lockedUnit !== a.for) clearLocks();
    resetChoice(a.recommend);
    focus = a.for;
    $("find").value = "";
    update();
    if (matchMedia("(max-width: 780px)").matches) $("choice").scrollIntoView();
  }
  if (a.inspect) {
    resetChoice(a.inspect);
    renderRanking();
  }
  if (a.loosen) {
    $("min").value = "1";
    if (a.loosen === "all") $("all").checked = true;
    renderRanking();
  }
};

document.addEventListener("keydown", (e) => {
  if (swapDialog.open) return;
  if (compareDialog.open) {
    if (
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.target.matches("input,select") &&
      !e.repeat &&
      e.key.toLowerCase() === "m"
    ) {
      e.preventDefault();
      switchComparison(comparisonView === "units" ? "offers" : "units");
      $(comparisonView === "units" ? "gridMode" : "offerMode").focus();
      return;
    }
    if (comparisonView !== "offers") return;
    if (
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.target.matches("select,input") &&
      /^[1-4]$/.test(e.key)
    ) {
      e.preventDefault();
      $("comparisonRows").children[+e.key - 1]?.click();
    }
    return;
  }
  if ($("lockDialog").open) return;
  if (finderDialog.open && e.key !== "Escape") return;
  if (finderDialog.open && e.key === "Escape") {
    if (e.target.type === "search" && e.target.value) {
      e.preventDefault();
      e.target.value = "";
      e.target.dispatchEvent(new Event("input"));
    }
    return;
  }
  if (!comp || e.ctrlKey || e.metaKey || e.altKey || $("details").open) return;
  if (e.target === $("find") && !e.target.value && /^[1-4]$/.test(e.key)) {
    e.preventDefault();
    $("ranking").children[+e.key - 1]?.click();
    return;
  }
  if (e.target.matches("input,select")) {
    if (e.key === "Escape" && e.target.type === "search") {
      e.target.value = "";
      e.target.blur();
      renderList();
      renderTiers();
      narrowArtifacts();
    }
    return;
  }
  if (e.key.toLowerCase() === "s" && !e.repeat) {
    openSwaps();
    return;
  }
  if (
    ["c", "m"].includes(e.key.toLowerCase()) &&
    (offers.length || selected) &&
    !e.repeat
  ) {
    e.preventDefault();
    openComparison(e.key.toLowerCase() === "m");
    return;
  }
  if (e.key === "/") {
    e.preventDefault();
    $("find").focus();
  }
  if (e.key === "Escape" && finder.contains(e.target))
    $("resetArtifacts").click();
  else if (e.key === "Escape") $("clear").click();
  if (/^[1-4]$/.test(e.key)) $("ranking").children[+e.key - 1]?.click();
});

const tip = $("tip");
function explain(e) {
  const el = e.target.closest("[data-tip]");
  if (!el) {
    tip.hidden = true;
    return;
  }
  if (
    e.pointerType === "touch" ||
    compareDialog.open ||
    swapDialog.open ||
    finderDialog.open ||
    document.body.classList.contains("resizing")
  )
    return;
  tip.innerHTML = `<b>${esc(el.dataset.tip)}</b>${el.dataset.note ? `<small>${esc(el.dataset.note)}</small>` : ""}`;
  tip.hidden = false;
  const r = el.getBoundingClientRect();
  tip.style.left =
    Math.max(
      6,
      Math.min(
        innerWidth - tip.offsetWidth - 6,
        r.left + r.width / 2 - tip.offsetWidth / 2,
      ),
    ) + "px";
  tip.style.top =
    (r.top > tip.offsetHeight + 10
      ? r.top - tip.offsetHeight - 7
      : r.bottom + 7) + "px";
}
document.addEventListener("pointerover", explain);
document.addEventListener("focusin", explain);
for (const type of ["scroll", "pointerdown", "focusout", "pointerleave"])
  document.addEventListener(type, () => (tip.hidden = true), true);

const queued = new Map();
const pending = new Map(),
  times = {},
  issues = {},
  expiry = 300000;
let dirty = false,
  checkTime = 0;
function status() {
  if (!comp) return;
  $("patch").textContent = "Patch " + catalog.patch;
  const busy = pending.size > 0 || queued.size > 0;
  const warning =
    Date.now() - catalog.checked > 86400000 ||
    issues.catalog ||
    [...units().map((p) => p.id), $("holder").value].some(
      (id) => issues[id] || Date.now() - stats[id]?.updated > 86400000,
    );
  $("status").textContent = busy
    ? "Updating"
    : warning
      ? "Cached data"
      : "Data sources";
  $("status").className = busy ? "busy" : warning ? "warn" : "";
  $("status").title = "See sources, update times and ranking rules";
  $("refresh").disabled = busy;
  if ($("details").open) sourceNotes();
}
function sourceNotes() {
  const ids = [
    ...new Set(
      [...units().map((p) => p.id), $("holder").value].filter(Boolean),
    ),
  ];
  $("sources").innerHTML =
    `<h3>${link(acUrl + "comps/" + comp.slug, "TFT Academy")} · Patch ${esc(catalog.patch)}</h3>
    <p>Comp updated ${stamp(comp.updated)}. ${link(acUrl + "items", "Item tiers")} updated ${stamp(catalog.tierDates[kind])}. Catalog checked ${stamp(catalog.checked)}.</p>
    ${issues.catalog ? '<p class="thin">Academy refresh failed. Showing the last saved guides.</p>' : ""}
    <p>Artifact filters match any selected item on the comp’s carry, a champion with three guide items, or an explicit board or alternative build. Tiers grade the artifact overall. Choose a result to compare the offer.</p>
    <p><b>Guide</b> means the item appears on the board or in that comp’s alternatives. <b>Academy</b> means the item and champion are paired on an Academy item or unit page. <b>Stats</b> means at least 100 games on the unit without an Academy recommendation.</p>
    <p>Order follows Guide, Academy key units, other Academy holders, then stats for key units. Each group uses item tier, then lower average placement with 100+ games. Key units include the listed carry, champions with two or more items, and those with alternatives. The letter on each item shows its overall Academy tier. When Academy has no pick for a unit, suggestions use MetaTFT stats.</p>
    <h3>${link("https://www.metatft.com/units", "MetaTFT")} · Ranked Platinum+</h3>
    <p>Last three days on the matching patch. Results cover the champion across all comps. The offer table uses games with one copy of the item. Trio rows use exact three-item builds. Placement reflects the whole game and can depend on when items were acquired.</p>
    <p>By default the other slots are craftable items. “All partners” includes special items. “Fewest swaps” keeps as many guide items as possible. Replacements compare with the final board. Small samples are marked in amber.</p>
    ${ids.map((id) => `<div class="dataRow"><b>${esc(name(id))}</b><span>${stats[id] ? stamp(stats[id].updated) : "—"}</span><span class="thin">${esc(issues[id] ? (stats[id] ? "Cached" : issues[id]) : "")}</span></div>`).join("")}
    <p>Press C to compare offers or M to compare key units. Each shows the first published trio under the current filters. Single items shows results with one copy on that champion across all builds. Select a cell to open matching trios.</p>
    <p>Checks every five minutes while visible. Press / to search, Enter to select, 1–4 to inspect a row, S to compare guide swaps, or Esc to clear. Drag a divider to resize. Double-click it or press Enter to restore its default height.</p>`;
}
$("status").onclick = () => {
  if (!comp) return;
  sourceNotes();
  $("details").showModal();
};
function schedule() {
  if (dirty) return;
  dirty = true;
  requestAnimationFrame(() => {
    dirty = false;
    if (!comp) return;
    renderUnits();
    renderRanking();
    status();
  });
}
async function read(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12500) });
  if (!r.ok) throw Error("Unavailable");
  return r.json();
}
function acceptUnit(id, row) {
  if (
    !row?.trios ||
    !row.singles ||
    row.unit !== id ||
    row.patch !== catalog.patch
  )
    return false;
  if (!stats[id] || row.updated > stats[id].updated) {
    stats[id] = row;
    if (boards().some((p) => p.id === id)) schedule();
  }
  return true;
}
function requestUnit(id, force = false) {
  if (!id || pending.has(id) || (!force && Date.now() - times[id] < expiry))
    return;
  if (queued.has(id)) return;
  if (!stats[id]) acceptUnit(id, recall(id));
  // Avoid a burst of upstream calls for comps passed over during rapid browsing.
  queued.set(
    id,
    setTimeout(
      () => {
        queued.delete(id);
        if (boards().some((p) => p.id === id)) fetchUnit(id);
        else status();
      },
      force ? 0 : 85,
    ),
  );
}
function fetchUnit(id) {
  times[id] = Date.now();
  const patch = catalog.patch;
  if (!stats[id]) {
    read("/guide-data/" + id + ".json")
      .then((r) => {
        if (!stats[id]) acceptUnit(id, r);
      })
      .catch(() => {});
  }
  const job = read("/api/guide?unit=" + id)
    .then((row) => {
      if (!acceptUnit(id, row)) {
        issues[id] = "Patch mismatch";
        if (row.patch !== patch && Date.now() - checkTime > 60000) refresh();
      } else {
        save(id, stats[id]);
        delete issues[id];
      }
    })
    .catch(() => (issues[id] = "Stats unavailable"))
    .finally(() => {
      pending.delete(id);
      if (patch !== catalog.patch && boards().some((p) => p.id === id))
        requestUnit(id, true);
      if (boards().some((p) => p.id === id)) schedule();
      else status();
    });
  pending.set(id, job);
  status();
}
function loadCore(force = false) {
  if (!comp) return;
  for (const id of new Set([
    ...units().map((p) => p.id),
    focus,
    inspected,
    $("holder").value,
  ])) {
    if (boards().some((p) => p.id === id)) requestUnit(id, force);
  }
}
function acceptCatalog(data) {
  if (
    !data?.comps?.length ||
    !data.patch ||
    !data.items ||
    !data.units ||
    data.checked <= catalog?.checked
  )
    return;
  // A new check timestamp alone should never disturb a search or open menu.
  if (
    catalog &&
    data.patch === catalog.patch &&
    ["items", "units", "comps"].every(
      (k) => JSON.stringify(data[k]) === JSON.stringify(catalog[k]),
    )
  ) {
    catalog.checked = data.checked;
    catalog.tierDates = data.tierDates;
    return;
  }
  const prev = catalog;
  const changed = prev?.patch !== data.patch;
  // A newer timestamp on an unrelated guide must not dismiss a shared grid.
  const keepGrid =
    compareDialog.open &&
    comparisonView !== "offers" &&
    !changed &&
    !pendingSlug &&
    data.comps.some((c) => c.slug === wanted) &&
    comparisonKeys.every(
      (k) => data.items[k]?.type === kind && data.items[k].tier,
    );
  if (compareDialog.open && !keepGrid) compareDialog.close();
  if (swapDialog.open) swapDialog.close();
  catalog = data;
  $("initial").hidden = true;
  document.querySelector("main").hidden = false;
  if (changed) {
    for (const timer of queued.values()) clearTimeout(timer);
    queued.clear();
    stats = {};
    for (const key of Object.keys(times)) delete times[key];
    offers = [];
  }
  if (changed) artifacts = [];
  fromFinder = null;
  indexCatalog();
  if (
    changed ||
    (pendingSlug && data.comps.some((c) => c.slug === pendingSlug)) ||
    !data.comps.some((c) => c.slug === wanted)
  )
    choose(
      pendingSlug || wanted,
      Boolean(prev || recall("comp") || location.search),
    );
  else {
    comp = catalog.comps.find((c) => c.slug === wanted);
    offers = offers.filter((k) => specials().includes(k));
    if (keepGrid) {
      $("compareComp").textContent = comp.title + " · " + catalog.patch;
      $("compareUnit").innerHTML = options($("compareUnit").value, true);
    }
    if (!boards().some((p) => p.id === focus)) focus = "";
    if (!boards().some((p) => p.id === inspected)) inspected = "";
    if (
      lockedUnit &&
      (!boards().some((p) => p.id === lockedUnit) ||
        locks.some((k) => catalog.items[k]?.type !== "craftables"))
    )
      clearLocks();
    renderList();
    renderBoard();
    loadCore();
    update();
  }
  status();
}
async function refresh() {
  if (pending.has("catalog")) return;
  checkTime = Date.now();
  pending.set("catalog", true);
  status();
  try {
    const data = await read("/api/guide");
    acceptCatalog(data);
    save("catalog", catalog);
    delete issues.catalog;
  } catch {
    issues.catalog = "Cached";
    if (!catalog)
      $("initial").innerHTML =
        'Guide unavailable. <button class="link" onclick="location.reload()">Retry</button>';
  } finally {
    pending.delete("catalog");
    loadCore();
    status();
  }
}
$("refresh").onclick = () => {
  for (const key of Object.keys(times)) delete times[key];
  refresh();
  loadCore();
};
function checkVisible() {
  if (!document.hidden && Date.now() - checkTime >= expiry) refresh();
}
document.addEventListener("visibilitychange", checkVisible);
setInterval(checkVisible, 30000);
setupLayout(recall, save);
const cached = recall("catalog");
if (cached?.comps) acceptCatalog(cached);
else
  read("/guide-data/catalog.json")
    .then(acceptCatalog)
    .catch(() => {});
refresh();
