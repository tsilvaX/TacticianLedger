import { matchHistory } from "./stats.js";
import { formReport, placementShape } from "./form.js";
import { signed, when } from "./league.js";

// Every player's queue and game limit have already been applied. Joining by
// match ID keeps a solo game or a missing board from shifting another row.
export function placementBoard(players, crew, queue, count, together) {
  const matches = matchHistory(players, together);
  const byId = new Map(matches.map((m) => [m.mid, m]));
  const rows = players.map((player, index) => {
    if (!together) {
      const { recent, previous, lp, ranked, isTop, streak } = formReport(
        player,
        crew[player.index].games,
        queue,
        count,
      );
      return {
        player,
        index,
        slots: player.games,
        recent,
        previous,
        lp,
        ranked,
        streak,
        isTop,
      };
    }
    let leads = 0;
    const slots = matches.map((m) => {
      const entry = m.entries.find((e) => e.player === player);
      if (!entry) return null;
      if (
        m.entries[0] === entry &&
        entry.game.placement < m.entries[1].game.placement
      )
        leads++;
      return entry.game;
    });
    return {
      player,
      index,
      slots,
      recent: placementShape(slots.filter(Boolean)),
      leads,
    };
  });
  if (together)
    rows.sort(
      (a, b) => b.leads - a.leads || (a.recent.avg ?? 9) - (b.recent.avg ?? 9),
    );
  return {
    rows,
    byId,
    total: Math.max(0, ...rows.map((r) => r.slots.length)),
    together,
    count,
  };
}

export function boardPages(total, width, offset) {
  const size = Math.min(20, Math.max(1, Math.floor((width + 4) / 34)));
  const start =
    Math.floor(Math.max(0, Math.min(total - 1, offset)) / size) * size;
  return { size, start, end: Math.min(total, start + size) };
}

// Rows are ranked by performance, so the first row needn't include the
// latest game. Only compare entries in the first visible column.
export function newestRow(rows, offset) {
  let latest = -Infinity,
    selected = -1;
  rows.forEach(({ slots }, index) => {
    const g = slots[offset];
    if (g && (selected < 0 || when(g) > latest)) {
      selected = index;
      latest = when(g) ?? -Infinity;
    }
  });
  return selected;
}

export function boardView({
  icon,
  avatar,
  name,
  esc,
  gameMeta,
  compName,
  openMatch,
  profile,
  share,
}) {
  let observer,
    cursor = null,
    offset = 0;
  function reset() {
    cursor = null;
    offset = 0;
  }
  function unmount() {
    observer?.disconnect();
    observer = null;
  }
  function mount(root, model, canShare) {
    unmount();
    const { together, rows, byId, total, count } = model;
    if (!total) {
      root.innerHTML = `<div class="panel sheet-empty">${icon(together ? "users" : "calendar-days")}${together ? "No shared lobbies in these game windows." : "No games in this selection."}</div>`;
      return;
    }
    root.innerHTML = `<div class="panel results-sheet">
     <div class="sheet-controls">
      <strong>${icon(together ? "users" : "activity")}${together ? total + " shared " + (total === 1 ? "lobby" : "lobbies") : "Recent placements"}</strong>
      <span class="sheet-range"></span>
      <div class="sheet-actions">
       ${canShare ? `<button data-copy-board aria-label="Copy leaderboard link" title="Copy leaderboard link">${icon("link")}</button>` : ""}
       <button data-page="-1" aria-label="Newer games" title="Newer games">${icon("chevron-left")}</button>
       <button data-page="1" aria-label="Older games" title="Older games">${icon("chevron-right")}</button>
      </div>
     </div>
     <div class="sheet-head sheet-line"><span>Tactician</span><span class="sheet-measure">Newest first</span>
       <div class="sheet-stats"><span>Avg.</span><span>Top 4</span><span>${together ? "Ahead" : "LP"}</span></div></div>
     <div class="sheet-body"></div>
     <div class="sheet-key">${together ? `<span><i></i> Highest squad finish in this selection</span><span>– No result in this window</span>` : `<span>Each row starts with that player’s newest game</span>${rows.some((r) => r.previous) ? `<span>Changes vs. previous ${count} games</span>` : ""}`}</div>
     <button class="sheet-match" aria-label="Open selected match"></button>
   </div>`;
    const find = (s) => root.querySelector(s);
    const measure = find(".sheet-measure"),
      body = find(".sheet-body"),
      preview = find(".sheet-match");
    const copy = find("[data-copy-board]");
    if (copy) copy.onclick = () => share(copy);
    let page, selected;
    const position = (n) => Number(n.dataset.slot);
    const row = (n) => rows[Number(n.dataset.row)];
    const game = (n) => row(n).slots[position(n)];
    const cellAt = (y, x) =>
      body.querySelector(`[data-row="${y}"][data-slot="${x}"]`);
    function select(btn, userPicked = true) {
      if (!btn) return;
      const g = game(btn),
        p = row(btn).player,
        m = byId.get(g.mid);
      // Follow the newest lobby on live updates until someone picks a
      // particular result. Anchor that selection by ID across reordering.
      cursor = userPicked ? { id: p.id, mid: g.mid } : null;
      if (selected === btn) return;
      if (selected) {
        selected.tabIndex = -1;
        selected.setAttribute("aria-pressed", "false");
      }
      selected = btn;
      btn.tabIndex = 0;
      btn.setAttribute("aria-pressed", "true");
      for (const other of body.querySelectorAll(".same-match"))
        other.classList.remove("same-match");
      for (const other of visible.get(g.mid)) other.classList.add("same-match");
      preview.innerHTML = `<span class="sheet-when">${icon("calendar-days")}${gameMeta(g)}</span>
       <span class="sheet-results">${m.entries
         .map(({ player, game }) => {
           const delta = player.lp.get(game.mid);
           return `<span class="sheet-entry"><span class="place r${game.placement}">${game.placement}</span><span><b>${name(player)}</b>
          ${Number.isFinite(delta) ? `<span class="${delta < 0 ? "down" : delta > 0 ? "up" : ""}">${signed(delta)} LP</span>` : ""}
          <sub>${esc(compName(game))}</sub></span></span>`;
         })
         .join(
           "",
         )}</span><span class="sheet-open">Recap ${icon("arrow-up-right")}</span>`;
      preview.setAttribute(
        "aria-label",
        "Open match recap · " + preview.textContent.replace(/\s+/g, " "),
      );
    }
    function metric(label, value, change = "", note = "") {
      return `<span><span>${label}</span><b>${value}</b>${change || note ? `<sub class="${change}">${note}</sub>` : ""}</span>`;
    }
    function summary(r) {
      const { recent: s, previous: prev, ranked, lp } = r;
      const trend = (d) => (!d ? "" : d > 0 ? "up" : "down");
      const avgDiff = prev ? Number((prev.avg - s.avg).toFixed(2)) : 0;
      const topDiff = prev
        ? Number(((100 * (s.top - prev.top)) / s.n).toFixed(1))
        : 0;
      const sign = (d) => (d > 0 ? "+" : d < 0 ? "−" : "");
      return `<div class="sheet-stats">
       ${metric("Avg.", s.n ? s.avg.toFixed(2) : "—", trend(avgDiff), prev ? sign(-avgDiff) + Math.abs(avgDiff).toFixed(2) : "")}
       ${metric("Top 4", s.n ? Math.round((s.top * 100) / s.n) + "%" : "—", trend(topDiff), prev ? sign(topDiff) + Math.abs(topDiff) + " pp" : "")}
       ${together ? metric("Ahead", s.n ? r.leads + "/" + s.n : "—") : metric("LP", lp === null ? "—" : signed(lp), "", ranked ? (lp === null ? "Incomplete" : ranked + " ranked") : "No ranked")}
      </div>`;
    }
    function line(r, y) {
      const p = r.player,
        s = r.recent;
      const streak =
        !together && r.streak > 1
          ? `<span class="${r.isTop ? "up" : "down"}">${r.streak} straight ${r.isTop ? "top" : "bot"} 4</span>`
          : "";
      const slots = [];
      for (let i = page.start; i < page.end; i++) {
        const g = r.slots[i];
        if (!g) {
          slots.push('<span class="slot-gap" aria-hidden="true">–</span>');
          continue;
        }
        const m = byId.get(g.mid);
        const ahead =
          together &&
          m.entries[0].game === g &&
          g.placement < m.entries[1].game.placement;
        const label = `${name(p)} · #${g.placement} · ${esc(compName(g))} · ${gameMeta(g)}${ahead ? " · Ahead of squad" : ""}`;
        slots.push(
          `<button class="place r${g.placement}${ahead ? " ahead" : ""}" aria-label="${label}" tabindex="-1" aria-pressed="false" data-row="${y}" data-slot="${i}">${g.placement}</button>`,
        );
      }
      return `<div class="sheet-line sheet-player"><button class="sheet-person" data-profile="${r.index}" title="Placement stats for ${esc(p.id)}">${avatar(p)}<span><b>${name(p)}</b><sub>${streak || s.n + " " + (s.n === 1 ? "game" : "games")}</sub></span></button>
     <div class="sheet-cells">${slots.join("")}</div>${summary(r)}</div>`;
    }
    const visible = new Map();
    function paint(force = false) {
      const y = rows.findIndex((r) => r.player.id === cursor?.id);
      const x =
        y < 0 ? -1 : rows[y].slots.findIndex((g) => g?.mid === cursor.mid);
      const next = boardPages(total, measure.clientWidth, x < 0 ? offset : x);
      if (!force && page?.size === next.size) return;
      const focused = body.contains(document.activeElement);
      page = next;
      offset = page.start;
      find(".sheet-range").textContent =
        `${offset + 1}–${page.end} of ${total}`;
      find('[data-page="-1"]').disabled = !offset;
      find('[data-page="1"]').disabled = page.end >= total;
      body.style.setProperty("--slots", page.end - offset);
      body.innerHTML = rows.map(line).join("");
      visible.clear();
      for (const cell of body.querySelectorAll("[data-slot]")) {
        const id = game(cell).mid;
        if (!visible.has(id)) visible.set(id, []);
        visible.get(id).push(cell);
      }
      const target = cellAt(y, x) || cellAt(newestRow(rows, offset), offset);
      select(target, x >= 0 || offset > 0);
      if (focused) target?.focus({ preventScroll: true });
    }
    function shift(dir) {
      if ((dir < 0 && !page.start) || (dir > 0 && page.end === total)) return;
      offset += dir * page.size;
      cursor = null;
      paint(true);
    }
    function inspect(event) {
      const cell = event.target.closest("[data-slot]");
      if (cell) select(cell);
    }
    body.onpointerover = (e) => {
      if (e.pointerType === "mouse") inspect(e);
    };
    body.addEventListener("focusin", inspect);
    body.onclick = (e) => {
      const person = e.target.closest("[data-profile]");
      if (person) return profile(+person.dataset.profile, 2);
      const cell = e.target.closest("[data-slot]");
      if (cell) {
        select(cell);
        openMatch(byId.get(game(cell).mid));
      }
    };
    preview.onclick = () => openMatch(byId.get(game(selected).mid));
    for (const pager of root.querySelectorAll("[data-page]"))
      pager.onclick = () => {
        shift(+pager.dataset.page);
        if (pager.disabled)
          find("[data-page]:enabled")?.focus({ preventScroll: true });
      };
    body.onkeydown = (e) => {
      const btn = e.target.closest("[data-slot]");
      if (!btn || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const dirs = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };
      const d = dirs[e.key];
      if (!d) return;
      e.preventDefault();
      let x = position(btn),
        y = Number(btn.dataset.row);
      do {
        x += d[1];
        y += d[0];
        if (x < 0 || x >= total || y < 0 || y >= rows.length) return;
      } while (!rows[y].slots[x]);
      if (x < page.start || x >= page.end) {
        offset = x;
        cursor = { id: rows[y].player.id, mid: rows[y].slots[x].mid };
        paint(true);
      }
      cellAt(y, x)?.focus({ preventScroll: true });
    };
    paint();
    observer = new ResizeObserver(() => paint());
    observer.observe(measure);
  }
  return { mount, unmount, reset };
}
