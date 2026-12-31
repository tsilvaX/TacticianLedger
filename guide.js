import {
  tierOrder,
  normalize,
  average,
  lineup,
  coreUnits,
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
const clean = (s, len = 24) => (s.length > len ? s.slice(0, len - 1) + "…" : s);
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
const pins = new Set(recall("pins") || []);
let wanted =
  new URL(location.href).searchParams.get("comp") ||
  recall("comp") ||
  "set-19-ionic-spazz";
const boards = () => lineup(catalog, comp);
const units = () => coreUnits(catalog, comp);
const specials = () =>
  Object.keys(catalog.items)
    .filter((k) => catalog.items[k].type === kind && catalog.items[k].tier)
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
const ranked = () =>
  [...catalog.comps].sort(
    (a, b) => tierOrder.indexOf(a.tier) - tierOrder.indexOf(b.tier),
  );
function renderList(scroll = false) {
  const q = normalize($("query").value);
  const rows = ranked().filter(
    (c) =>
      (!pinned || pins.has(c.slug)) &&
      (!q ||
        normalize(
          [c.title, c.style, ...c.board.map((p) => name(p.id))].join(" "),
        ).includes(q)),
  );
  $("count").textContent = rows.length;
  $("pins").classList.toggle("saved", pinned);
  $("pins").setAttribute("aria-pressed", pinned);
  $("comps").innerHTML =
    rows
      .map(
        (c) => `<div class="entry ${c.slug === comp.slug ? "current" : ""}">
    <button class="open" data-comp="${c.slug}" aria-pressed="${c.slug === comp.slug}">
      ${tier(c.tier)}${c.carry ? portrait(c.carry, true) : ""}
      <span><b title="${esc(c.title)}">${esc(c.title)}</b><small>${esc(c.style)}</small></span>
    </button>
    <button class="icon pin ${pins.has(c.slug) ? "saved" : ""}" data-pin="${c.slug}" aria-label="${pins.has(c.slug) ? "Unpin" : "Pin"} ${esc(c.title)}">${star}</button>
  </div>`,
      )
      .join("") ||
    `<p class="empty">${pinned ? "Star a comp to pin it here." : "No matching comps."}</p>`;

  if (scroll) {
    const cur = $("comps").querySelector(".current");
    if (cur && cur.offsetTop + cur.offsetHeight > $("comps").clientHeight)
      $("comps").scrollTop = cur.offsetTop;
  }
}

function renderBoard() {
  $("compactComp").innerHTML = ranked()
    .map((c) => option(c.slug, c.tier + " · " + c.title, comp.slug))
    .join("");
  $("headline").innerHTML =
    `${tier(comp.tier)}<h2>${esc(comp.title)}</h2><small>${esc(comp.style)}</small>${link(acUrl + "comps/" + comp.slug, "TFT Academy")}`;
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
  $("priorities").innerHTML = units()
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
          return `<div class="suggest">${top.map((x) => `<button class="item t${x.tier} ${expert.length ? "" : "measured"}" data-recommend="${x.key}" data-for="${id}" aria-label="${esc(itemName(x.key) + " on " + name(id))}" ${info(x.tier + " · " + itemName(x.key), fitNote(x))}>${img(x.key)}</button>`).join("") || "—"}</div>`;
        })
        .join("")}
    </div>`;
    })
    .join("");
}

function renderTiers() {
  for (const el of document.querySelectorAll("[data-type]"))
    el.setAttribute("aria-pressed", el.dataset.type === kind);
  const keys = specials();
  const matches = matchItems(catalog.items, keys, $("find").value);
  if ($("tiers").dataset.kind === kind) {
    for (const el of $("tiers").querySelectorAll("[data-key]")) {
      el.classList.toggle("dim", !matches.includes(el.dataset.key));
      el.setAttribute("aria-pressed", offers.includes(el.dataset.key));
    }
    return;
  }
  $("tiers").dataset.kind = kind;
  $("tiers").innerHTML = [...tierOrder]
    .map((t) => {
      const items = keys.filter((k) => catalog.items[k].tier === t);
      if (!items.length) return "";
      return `<div class="tierline">${tier(t)}<div>${items
        .map((k) => {
          const active = offers.includes(k);
          const holders = catalog.items[k].holders.map(name);
          const match = recommendations(catalog, comp, stats, [k])[0];
          const boardFit = match.holders
            .filter((h) => h.fit === "Guide" || h.fit === "Academy")
            .map((h) => name(h.id));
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
function renderRanking() {
  const picked = offers.length > 0;
  const all = recommendations(
    catalog,
    comp,
    stats,
    picked ? offers : specials(),
    focus,
  );
  const top = picked ? all : all.filter((x) => x.fit).slice(0, 4);
  const chosen = top.find((x) => x.key === selected) ?? top[0];
  const id =
    inspected || chosen?.id || focus || units()[0]?.id || boards()[0].id;
  const key = normal ? "" : chosen?.key || "";
  $("offerTitle").textContent = picked
    ? "Your options · " + offers.length + "/4"
    : "Top matches";
  $("scope").innerHTML = options(focus, true);
  $("clear").disabled = !focus && !picked && !selected && !normal && !inspected;
  $("ranking").innerHTML =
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
    '<p class="empty">No published matches for this unit. Select an item above to check its builds.</p>';
  for (const x of top) if (x.fit) requestUnit(x.id);
  if (!chosen?.fit && !inspected && !focus && key) {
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
  };
  const data = stats[id];
  const rows = builds(catalog, data, player, key, settings);
  $("holder").innerHTML =
    (noFit ? option("", "Select unit", "") : "") + options(noFit ? "" : id);
  $("base").innerHTML = noFit
    ? ""
    : `<span>Guide build</span><div class="gear">${gear(player.gear) || "No items assigned"}</div><span class="sub">${esc(player.gear.map(shortItem).join(" · "))}</span>`;
  $("regular").setAttribute("aria-pressed", normal);
  $("regular").textContent = normal ? "Back to item" : "Standard builds";
  $("trioKey").innerHTML = key
    ? `${img(key)} ${esc(itemName(key))} <span>×</span>`
    : "No required item";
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
        : "No published trios for this combination.";
  }
  $("builds").innerHTML = empty
    ? `<p class="empty">${empty}</p>`
    : rows
        .slice(0, limit)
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
      <div class="gear">${gear(keys)}</div>
      <span class="swap" ${info("Replaces · " + subtitle, keys.map(itemName).join(" + "))}>${out.length > 1 ? `<span class="gear">${gear(out)}</span>` : esc(drop)}</span>
      <b>${average(row).toFixed(2)}</b><span>${((100 * row[2]) / row[0]).toFixed(1)}%</span><span class="${row[0] < 100 ? "thin" : ""}">${count(row[0])}</span>
    </div>`;
        })
        .join("") +
      (rows.length > limit
        ? '<button class="more link" id="more">Show more</button>'
        : "");
  const note =
    (issues[id] || Date.now() - data?.updated > 86400000) && data
      ? "Cached · "
      : "";
  $("attribution").innerHTML =
    `${link("https://www.metatft.com/units/" + id, "MetaTFT")}<span>Ranked · Plat+ · 3 days · All comps</span><span class="${note ? "thin" : ""}">${data ? note + stamp(data.updated) : ""}</span>`;
}

let limit = 25,
  noticeTimer;
function message(text) {
  clearTimeout(noticeTimer);
  $("message").textContent = text;
  $("message").hidden = !text;
  noticeTimer = setTimeout(() => ($("message").hidden = true), 3500);
}
function resetChoice() {
  limit = 25;
  $("builds").scrollTop = 0;
  inspected = selected = "";
  normal = false;
}
function update() {
  $("tip").hidden = true;
  $("tiers").dataset.kind = "";
  mark();
  renderUnits();
  renderTiers();
  renderRanking();
}
function addOffer(key) {
  if (offers.includes(key)) offers = offers.filter((k) => k !== key);
  else if (offers.length < 4) offers.push(key);
  else return message("Four selected. Deselect an item or clear the offer.");
  $("find").value = "";
  resetChoice();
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
  resetChoice();
  update();
}

function choose(slug, scroll = false) {
  comp = catalog.comps.find((c) => c.slug === slug) || ranked()[0];
  wanted = comp.slug;
  save("comp", wanted);
  const url = new URL(location.href);
  url.searchParams.set("comp", wanted);
  history.replaceState(null, "", url);
  resetChoice();
  focus = "";
  renderList(scroll);
  renderBoard();
  loadCore();
  update();
}
$("pins").innerHTML = star;
$("pins").onclick = () => {
  pinned = !pinned;
  renderList();
};
$("query").oninput = () => renderList();
$("query").onkeydown = (e) => {
  if (e.key === "Enter") $("comps").querySelector(".open")?.click();
};
$("compactComp").onchange = (e) => choose(e.target.value);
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
  focus = "";
  offers = [];
  $("find").value = "";
  resetChoice();
  update();
};
function setFocus(id) {
  focus = id;
  resetChoice();
  if (id) requestUnit(id);
  update();
}
$("scope").onchange = (e) => setFocus(e.target.value);
$("holder").onchange = (e) => {
  inspected = e.target.value;
  limit = 25;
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
    limit = 25;
    renderRanking();
  };
document.querySelector("main").onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const a = button.dataset;
  if (a.comp) return choose(a.comp);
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
    resetChoice();
    focus = a.for;
    selected = a.recommend;
    $("find").value = "";
    update();
    if (matchMedia("(max-width: 780px)").matches) $("choice").scrollIntoView();
  }
  if (a.inspect) {
    resetChoice();
    selected = a.inspect;
    renderRanking();
  }
  if (a.loosen) {
    $("min").value = "1";
    if (a.loosen === "all") $("all").checked = true;
    renderRanking();
  }
  if (button.id === "more") {
    limit += 25;
    renderRanking();
  }
};

document.addEventListener("keydown", (e) => {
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
    }
    return;
  }
  if (e.key === "/") {
    e.preventDefault();
    $("find").focus();
  }
  if (e.key === "Escape") $("clear").click();
  if (/^[1-4]$/.test(e.key)) $("ranking").children[+e.key - 1]?.click();
});

const tip = $("tip");
function explain(e) {
  const el = e.target.closest("[data-tip]");
  if (!el) {
    tip.hidden = true;
    return;
  }
  if (el.closest("#comps")) return;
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

const pending = new Map(),
  times = {},
  issues = {},
  expiry = 300000;
let dirty = false,
  checkTime = 0;
function status() {
  if (!comp) return;
  $("patch").textContent = "Patch " + catalog.patch;
  const busy = pending.size > 0;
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
    <p><b>Guide</b> means the item appears on the board or in that comp’s alternatives. <b>Academy</b> means the item and champion are paired on an Academy item or unit page. <b>Stats</b> means at least 100 games on the unit without an Academy recommendation.</p>
    <p>Order follows Guide, Academy key units, other Academy holders, then stats for key units. Each group uses item tier, then lower average placement with 100+ games. Key units include the listed carry, champions with two or more items, and those with alternatives. Dotted icons use stats when Academy has no pick.</p>
    <h3>${link("https://www.metatft.com/units", "MetaTFT")} · Ranked Platinum+</h3>
    <p>Last three days on the matching patch. Results cover the champion across all comps. The offer table uses games with one copy of the item. Trio rows use exact three-item builds. Placement reflects the whole game and can depend on when items were acquired.</p>
    <p>By default the other slots are craftable items. “All partners” includes special items. “Fewest swaps” keeps as many guide items as possible. Replacements compare with the final board. Small samples are marked in amber.</p>
    ${ids.map((id) => `<div class="dataRow"><b>${esc(name(id))}</b><span>${stats[id] ? stamp(stats[id].updated) : "—"}</span><span class="thin">${esc(issues[id] ? (stats[id] ? "Cached" : issues[id]) : "")}</span></div>`).join("")}
    <p>Checks every five minutes while visible. Press / to search, Enter to select, 1–4 to inspect a row, or Esc to clear.</p>`;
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
  times[id] = Date.now();
  const patch = catalog.patch;
  const cached = recall(id);
  if (!acceptUnit(id, cached) && !stats[id]) {
    read("/guide-data/" + id + ".json")
      .then((r) => {
        if (!stats[id] && acceptUnit(id, r)) save(id, r);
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
      schedule();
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
  const prev = catalog;
  const changed = prev?.patch !== data.patch;
  catalog = data;
  $("initial").hidden = true;
  document.querySelector("main").hidden = false;
  if (changed) {
    stats = {};
    for (const key of Object.keys(times)) delete times[key];
    offers = [];
  }
  if (changed || !data.comps.some((c) => c.slug === wanted))
    choose(wanted, true);
  else {
    comp = catalog.comps.find((c) => c.slug === wanted);
    offers = offers.filter((k) => specials().includes(k));
    if (!boards().some((p) => p.id === focus)) focus = "";
    if (!boards().some((p) => p.id === inspected)) inspected = "";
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
const cached = recall("catalog");
if (cached?.comps) acceptCatalog(cached);
else
  read("/guide-data/catalog.json")
    .then(acceptCatalog)
    .catch(() => {});
refresh();
