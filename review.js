import { boardTrios, reviewRows, loadReference } from "./equipment.js";
import { dashboardPath, publicHandle } from "./routes.js";

// Lazy and shared across the leaderboard, profile history and match dialog.
// Only champion IDs are sent to the guide endpoint.
export function reviewUI({
  esc,
  icon,
  gear,
  portrait,
  dateLabel,
  getCrew,
  isDemo,
}) {
  const fmt = (n) => n?.toLocaleString("en-US") ?? "—";
  const stats = (r) => `<b>${fmt(r.n)}</b><b>${r.avg.toFixed(2)}</b>
    <b>${((100 * r.top) / r.n).toFixed(1)}%</b><b>${fmt(r.wins)}</b>`;
  function button(player, game) {
    if (!boardTrios(game).length) return "";
    return `<button class="review-toggle" aria-expanded="false" data-owner="${esc(player.id)}"
      data-match="${esc(game.mid)}" onclick="toggleTrios(this)"
      title="Compare exact builds on this board with your squad and MetaTFT">
      ${icon("layers")}<span>Review trios</span></button>`;
  }
  function renderKit(row) {
    const canLink =
      !isDemo() && row.people.every((p) => publicHandle(p.player));
    const url =
      canLink &&
      dashboardPath({
        page: 2,
        titleView: "Item stats",
        count: 0,
        build: { scope: "squad", key: row.key, compare: true },
      });
    const header = `${portrait(row.holder)}<span><strong>${esc(row.champion)}</strong>
      <span class="review-items">${gear({ itemNames: row.gear })}${esc(row.label)}</span></span>`;
    return `<div class="review-kit">
      ${
        canLink
          ? `<a class="review-title" target="_blank" rel="noopener" href="${esc(url)}"
        title="Open exact trio in Item stats">${header}${icon("arrow-up-right")}</a>`
          : `<div class="review-title">${header}</div>`
      }
      <div class="review-line review-head"><span>Sample</span><span>Games</span><span>Avg</span><span>Top 4</span><span>Wins</span></div>
      <div class="review-line"><span>Squad</span>${stats(row)}</div>
      <div class="review-ref" role="status">Checking MetaTFT…</div>
    </div>`;
  }

  // A quick series of opens should not start a burst of requests. Dropped
  // panels are removed before their remaining units reach the network.
  const queue = [];
  let active = 0;
  function pump() {
    while (active < 2 && queue.length) {
      const job = queue.shift();
      if (!job.target.isConnected) continue;
      active++;
      check(job).finally(() => {
        active--;
        pump();
      });
    }
  }
  async function check(job) {
    const { target, row } = job;
    try {
      const data = await loadReference(row);
      if (!target.isConnected) return;
      const meta = `<span>MetaTFT</span>`;
      const metrics = data.n
        ? stats(data)
        : '<span class="review-none">No published sample</span>';
      target.innerHTML = `<div class="review-line${data.n < 100 ? " review-small" : ""}">${meta}${metrics}</div>
          <div class="review-date">${esc(data.patch)} · ${esc(dateLabel(data.updated))}${data.n < 100 ? " · Small sample" : ""}</div>`;
    } catch {
      if (!target.isConnected) return;
      target.innerHTML = "MetaTFT unavailable <button>Retry</button>";
      target.querySelector("button").onclick = () => {
        target.textContent = "Checking MetaTFT…";
        queue.push(job);
        pump();
      };
    }
  }
  function toggle(control) {
    const parent = control.closest(".game");
    const existing = parent.querySelector(".review-box");
    if (existing) {
      existing.remove();
      control.setAttribute("aria-expanded", "false");
      control.querySelector("span").textContent = "Review trios";
      return;
    }
    const crew = getCrew();
    const player = crew.find((p) => p.id === control.dataset.owner);
    const game = player?.games.find((g) => g.mid === control.dataset.match);
    if (!game) return;
    const rows = reviewRows(game, crew);
    if (!rows.length) return;
    control.setAttribute("aria-expanded", "true");
    control.querySelector("span").textContent = "Hide trios";
    const box = document.createElement("div");
    box.className = "review-box";
    box.innerHTML = `<div class="review-note"><b>Exact trios</b><span>Squad · All Set 19 games</span>
      <span>MetaTFT · Ranked Plat+ · 3 days · All comps</span></div>${rows.map(renderKit).join("")}`;
    parent.append(box);
    box
      .querySelectorAll(".review-ref")
      .forEach((target, i) => queue.push({ target, row: rows[i] }));
    pump();
  }
  return { button, toggle };
}
