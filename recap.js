import { rigs } from "./portraits.js";
import { resident } from "./residents.js";
import { receipt } from "./stats.js";
import { sessionDate, sessionTime, gameCount } from "./sessions.js";
import { nick, signed } from "./league.js";

// Everything in the downloadable card is local, including the character art.
async function artwork(height, demo) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = height;
  const c = canvas.getContext("2d");
  const faces = new Image();
  faces.src = "/faces.webp";
  await Promise.all([document.fonts.ready, faces.decode().catch(() => {})]);
  const bg = c.createLinearGradient(0, 0, 900, canvas.height);
  bg.addColorStop(0, "#37255c");
  bg.addColorStop(1, "#11111b");
  c.fillStyle = bg;
  c.fillRect(0, 0, canvas.width, canvas.height);
  function text(t, x, y, color, size, width) {
    c.fillStyle = color;
    c.font = "800 " + size + "px " + (size > 30 ? "BG" : "DM") + ", sans-serif";
    c.fillText(t, x, y, width);
  }
  text(
    "TACTICIAN LEDGER   /   SET 19" + (demo ? "   ·   DEMO" : ""),
    58,
    78,
    "#c4ff98",
    28,
    860,
  );
  function save(key) {
    const link = document.createElement("a");
    link.download =
      "Tactician-Ledger-" + String(key).replace(/[^A-Za-z0-9_-]/g, "") + ".png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }
  function box(x, y, w, h, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function placement(place, x, cy) {
    box(
      x,
      cy,
      39,
      37,
      8,
      !place
        ? "#ffffff08"
        : place === 1
          ? "#ffda73"
          : place <= 4
            ? "#235448"
            : place > 6
              ? "#63374d"
              : "#574c6b",
    );
    text(
      place ?? "–",
      x + 12,
      cy + 27,
      !place
        ? "#7c7294"
        : place === 1
          ? "#30251a"
          : place <= 4
            ? "#8af1bf"
            : place > 6
              ? "#ffc1ce"
              : "#ede8fe",
      23,
      27,
    );
  }
  return { c, faces, canvas, text, save, box, placement };
}

export async function downloadStandings(model, view, period, demo, title) {
  const { rows, together, total } = model;
  if (!total) return;
  const { canvas, c, faces, text, box, placement, save } = await artwork(
    356 + rows.length * 182,
    demo,
  );
  const heading = together
    ? "Shared lobbies"
    : view === "form"
      ? "Squad form"
      : "Squad standings";
  text(heading, 54, 160, "#fffbff", 66, 1080);
  text(period.join("   ·   "), 58, 210, "#d7cbe9", 27, 1080);
  const right = together ? "AHEAD" : view === "form" ? "LP" : "WIN %";
  for (const [label, x] of [
    ["TACTICIAN", 72],
    ["GAMES", 545],
    ["AVG.", 713],
    ["TOP 4", 850],
    [right, 1002],
  ])
    text(label, x, 265, "#c7c0dd", 21, 128);
  rows.forEach((row, i) => {
    const { player, recent: r, slots, leads, lp } = row;
    const { index, color } = resident(player.id),
      y = 284 + i * 182;
    box(49, y, 1102, 166, 23, "#ffffff10");
    box(49, y + 22, 6, 122, 3, color);
    if (faces.naturalWidth) {
      const rect = rigs[index].head.rect,
        w = (111 * rect[2]) / rect[3];
      c.drawImage(faces, ...rect, 132 - w / 2, y + 26, w, 111);
    }
    text(nick(player), 212, y + 50, color, 39, 312);
    const note = together
      ? r.n
        ? r.wins + " lobby " + (r.wins === 1 ? "win" : "wins")
        : "No shared games"
      : view === "form" && row.streak > 1
        ? row.streak + " straight " + (row.isTop ? "top" : "bot") + " 4"
        : (title(player) ?? r.wins + " " + (r.wins === 1 ? "win" : "wins"));
    text(note, 213, y + 84, "#d9d1f1", 23, 304);
    const rate = (n) => (r.n ? Math.round((100 * n) / r.n) + "%" : "—");
    const last = together
      ? r.n
        ? leads + "/" + r.n
        : "—"
      : view === "form"
        ? lp == null
          ? "—"
          : signed(lp)
        : rate(r.wins);
    for (const [value, x] of [
      [r.n, 548],
      [r.n ? r.avg.toFixed(2) : "—", 710],
      [rate(r.top), 848],
      [last, 1001],
    ]) {
      text(String(value), x, y + 63, "#ffffff", 36, 125);
    }
    slots.slice(0, 20).forEach((g, j) => {
      const x = 213 + j * 46,
        cy = y + 105;
      if (together && g) {
        const { entries } = model.byId.get(g.mid);
        if (entries[0].game === g && g.placement < entries[1].game.placement)
          box(x - 2, cy - 2, 43, 41, 10, "#ffda73");
      }
      placement(g?.placement, x, cy);
    });
  });
  const end = together
    ? "Gold border = highest squad finish"
    : view === "form"
      ? "LP requires a complete ranked sample"
      : "";
  text(
    `Latest ${Math.min(total, 20)} · Newest first`,
    58,
    canvas.height - 34,
    "#cec3e7",
    22,
    480,
  );
  text(end, 593, canvas.height - 34, "#cec3e7", 22, 544);
  save("standings-" + view);
}

export async function downloadRecap(match, compName, demo) {
  const { entries } = match;
  const { c, faces, canvas, text, save } = await artwork(
    324 + entries.length * 145,
    demo,
  );
  text(receipt(match), 56, 166, "#fffbff", 58, 1080);
  entries.forEach(({ player, game }, i) => {
    const { index, color } = resident(player.id),
      y = 215 + 145 * i;
    c.fillStyle = "#ffffff10";
    c.beginPath();
    c.roundRect(50, y, 1100, 133, 22);
    c.fill();
    text(
      "#" + game.placement,
      84,
      y + 86,
      game.placement <= 4 ? "#8ce4ca" : "#ff9eb3",
      48,
      86,
    );
    if (faces.naturalWidth)
      c.drawImage(faces, ...rigs[index].head.rect, 183, y + 12, 109, 109);
    text(nick(player), 320, y + 61, color, 41, 610);
    text(compName(game), 320, y + 102, "#e2dcfb", 27, 600);
    const delta = player.lp?.get(game.mid);
    text("Lv " + game.level, 958, y + 61, "#ffffff", 34, 170);
    if (delta != null)
      text(
        signed(delta) + " LP",
        958,
        y + 102,
        delta >= 0 ? "#8ce4ca" : "#ff9eb3",
        26,
        170,
      );
  });
  text(
    (match.queue === 1100 ? "Ranked" : "Normal") +
      (match.time ? "   ·   " + new Date(match.time).toLocaleString() : ""),
    58,
    canvas.height - 39,
    "#bcb1d8",
    24,
    900,
  );
  save(match.mid);
}
export async function downloadSession(s, demo) {
  const line = 190 + Math.floor((s.rounds.length - 1) / 14) * 44;
  const { c, canvas, faces, text, save, box, placement } = await artwork(
    430 + line * s.scores.length,
    demo,
  );
  text(sessionDate(s), 54, 165, "#fffbff", 67, 815);
  text(sessionTime(s), 58, 216, "#d7cbe9", 30, 850);
  text(gameCount(s.rounds.length), 901, 143, "#ffd77f", 42, 246);
  text(
    s.wins + (s.wins === 1 ? " win" : " wins"),
    904,
    196,
    "#e5dcff",
    32,
    220,
  );
  const columns = [
    ["AVG.", 614],
    ["TOP 4", 747],
    ["WINS", 886],
    ["LP", 1018],
  ];
  columns.forEach(([t, x]) => text(t, x, 279, "#c7c0dd", 22, 122));
  s.scores.forEach(({ player, games, places, wins, avg, top, lp }, i) => {
    const { index, color } = resident(player.id),
      y = 297 + i * line;
    box(49, y, 1102, line - 13, 24, "#ffffff10");
    box(49, y + 17, 7, line - 47, 4, color);
    if (faces.naturalWidth) {
      const rect = rigs[index].head.rect;
      const w = (126 * rect[2]) / rect[3];
      c.drawImage(faces, ...rect, 145 - w / 2, y + 20, w, 126);
    }
    text(nick(player), 236, y + 70, color, 39, 340);
    text(avg.toFixed(2), 611, y + 70, "#ffffff", 37, 115);
    text(top + "/" + games, 747, y + 70, "#ffffff", 37, 116);
    text(wins, 895, y + 70, "#ffffff", 37, 72);
    text(
      lp === null ? "—" : signed(lp),
      1009,
      y + 70,
      lp === null ? "#b9b1cb" : lp < 0 ? "#ff9caf" : "#8be1c6",
      37,
      121,
    );
    places.forEach((place, j) => {
      const x = 236 + (j % 14) * 48,
        cy = y + 99 + Math.floor(j / 14) * 44;
      placement(place, x, cy);
    });
  });
  text(
    s.moments[0].title + "   /   Game " + (s.moments[0].i + 1),
    58,
    canvas.height - 75,
    "#ffdb81",
    26,
    1050,
  );
  text(s.moments[0].text, 58, canvas.height - 30, "#f2eaff", 32, 1060);
  save("session-" + s.id);
}
export async function downloadComp(report, period, demo, reference) {
  const { comp, n, people, avg, top, wins } = report;
  if (!people.length) return;
  const offset = comp ? 0 : 48;
  const trio = report.gear?.length === 3;
  const extra = reference ? 120 : 0;
  const { c, canvas, faces, text, save, box, placement } = await artwork(
    425 + offset + extra + people.length * 140,
    demo,
  );
  text(comp?.name ?? report.champion, 54, 160, "#fffbff", 64, 1080);
  if (!comp) {
    text(trio ? "EXACT TRIO" : "SINGLE ITEM", 935, 78, "#d7cbe9", 24, 205);
    text(report.label, 58, 211, "#ffdf91", 35, 1080);
  }
  text(period, 58, 209 + offset, "#d7cbe9", 26, 1080);
  const columns = [
    ["TACTICIAN", 82],
    ["GAMES", 493],
    ["AVG.", 640],
    ["TOP 4", 791],
    ["WINS", 1006],
  ];
  columns.forEach(([label, x]) =>
    text(label, x, 271 + offset, "#c6bddf", 21, 185),
  );
  function metrics(count, place, fours, firsts, y) {
    text(count, 493, y, "#ffffff", 37, 108);
    text(place.toFixed(2), 640, y, "#ffffff", 37, 124);
    text(`${fours}/${count}`, 791, y, "#94f2c6", 37, 187);
    text(firsts, 1006, y, "#ffdd83", 37, 116);
  }
  people.forEach(({ player, hits, n, avg, top, wins }, i) => {
    const { color, index } = resident(player.id),
      y = 290 + offset + i * 140;
    box(49, y, 1102, 127, 19, "#ffffff10");
    if (faces.naturalWidth) {
      const rect = rigs[index].head.rect;
      const w = (96 * rect[2]) / rect[3];
      c.drawImage(faces, ...rect, 125 - w / 2, y + 15, w, 96);
    }
    text(nick(player), 199, y + 52, color, 33, 265);
    hits
      .slice(0, 5)
      .forEach(({ placement: v }, j) => placement(v, 199 + 47 * j, y + 70));
    metrics(n, avg, top, wins, y + 75);
  });
  const y = canvas.height - 75 - extra;
  text("Total", 80, y, "#f0eaff", 36, 335);
  metrics(n, avg, top, wins, y);
  if (reference) {
    const { n, avg, top, wins, patch, updated } = reference;
    const fmt = (v) => v?.toLocaleString("en-US") ?? "—";
    const date = new Date(updated).toLocaleDateString();
    box(49, y + 30, 1102, 98, 16, "#212439");
    text("MetaTFT", 80, y + 73, "#c5d7ff", 30, 350);
    text(
      "Ranked Plat+  ·  All comps  ·  3 days  ·  " +
        patch +
        "  ·  " +
        (trio ? "Exact trio" : "One copy") +
        "  ·  " +
        date,
      80,
      y + 109,
      "#c0cbe6",
      21,
      1030,
    );
    text(fmt(n), 493, y + 73, "#ffffff", 26, 122);
    text(avg.toFixed(2), 640, y + 73, "#ffffff", 26, 122);
    text(((100 * top) / n).toFixed(1) + "%", 791, y + 73, "#94f2c6", 26, 185);
    text(fmt(wins), 1006, y + 73, "#ffdd83", 26, 120);
  }
  text(
    (comp
      ? "Estimated from final boards"
      : trio
        ? "Exact trios on final boards"
        : "Final boards with at least one copy") +
      "   ·   Last five placements, newest first",
    58,
    canvas.height - 23,
    "#beb6d6",
    20,
    1070,
  );
  save(
    comp
      ? "comp-" + comp.slug
      : (trio ? "trio-" : "item-") +
          report.champion +
          "-" +
          report.gear.map((id) => id.replace(/^DA_/, "")).join("-"),
  );
}

// Export exactly the part of the night shown by the rewind control. No later
// games, external images or hidden match data enter the scorecard.
export async function downloadBingo({ step, prefix }, demo) {
  const { c, faces, text, box, save } = await artwork(
    1110 + prefix.scores.length * 83,
    demo,
  );
  const gold = "#ffda74",
    mint = "#85ebca",
    muted = "#c9bfdc";
  text("Squad bingo", 53, 162, "#fffaff", 68, 670);
  text(
    sessionDate(prefix) + "   ·   Through game " + step.end,
    58,
    214,
    muted,
    27,
    728,
  );
  text(step.filled + "/16", 814, 153, mint, 49, 155);
  text("SQUARES", 816, 191, muted, 19, 145);
  text(String(step.completed.length), 1033, 153, gold, 49, 105);
  text(
    step.completed.length === 1 ? "LINE" : "LINES",
    1034,
    191,
    muted,
    19,
    107,
  );
  function face(player, x, y, h) {
    const rect = rigs[resident(player.id).index].head.rect;
    if (faces.naturalWidth)
      c.drawImage(faces, ...rect, x, y, (h * rect[2]) / rect[3], h);
  }
  step.tiles.forEach((tile, i) => {
    const x = 54 + (i % 4) * 276,
      y = 254 + Math.floor(i / 4) * 188;
    const done = tile.first != null;
    const hue = tile.lines ? gold : done ? mint : "#b4aac8";
    box(
      x,
      y,
      262,
      174,
      18,
      tile.lines ? "#927446" : done ? "#416e65" : "#514b68",
    );
    box(
      x + 2,
      y + 2,
      258,
      170,
      16,
      tile.lines ? "#3d3028" : done ? "#1b3435" : "#232033",
    );
    const tag = tile.lines
      ? "BINGO"
      : done
        ? "CHECKED"
        : tile.away
          ? "ONE AWAY"
          : "OPEN";
    text(tag, x + 18, y + 35, hue, 17, 150);
    if (done) text("G" + (tile.first + 1), x + 199, y + 35, hue, 19, 53);
    text(tile.title, x + 18, y + 83, done ? "#fffaff" : muted, 29, 228);
    if (done) {
      tile.people
        .slice(0, 4)
        .forEach((p, k) => face(p, x + 18 + k * 42, y + 101, 52));
      if (tile.people.length === 1)
        text(nick(tile.people[0]), x + 82, y + 135, hue, 19, 164);
      if (tile.people.length > 4)
        text("+" + (tile.people.length - 4), x + 212, y + 135, hue, 19, 43);
    } else text("—", x + 18, y + 137, "#898099", 23, 100);
  });
  [
    ["TACTICIAN", 60],
    ["GAMES", 513],
    ["AVG.", 666],
    ["LP", 826],
    ["TILES", 1004],
  ].forEach(([label, x]) => text(label, x, 1044, muted, 20, 130));
  prefix.scores.forEach(({ player, games, avg, lp }, i) => {
    const y = 1064 + 83 * i;
    box(54, y, 1090, 74, 13, "#ffffff0c");
    face(player, 69, y + 7, 58);
    text(nick(player), 149, y + 49, resident(player.id).color, 30, 344);
    text(String(games), 521, y + 49, "white", 28, 110);
    text(avg.toFixed(2), 667, y + 49, "white", 28, 120);
    text(
      lp == null ? "—" : signed(lp),
      826,
      y + 49,
      lp > 0 ? mint : lp < 0 ? "#ffa8b9" : muted,
      28,
      144,
    );
    text(String(step.credits.get(player.id) ?? 0), 1010, y + 49, gold, 28, 112);
  });
  save("bingo-" + prefix.id + "-G" + step.end);
}
