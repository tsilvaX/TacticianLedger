import { rigs } from "./portraits.js";
import { resident } from "./residents.js";
import { receipt } from "./stats.js";
import { nick, signed } from "./league.js";

// Everything in the downloadable card is local, including the character art.
export async function downloadRecap(match, compName, demo) {
  const { entries } = match;
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 324 + entries.length * 145;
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
  const link = document.createElement("a");
  link.download =
    "Tactician-Ledger-" +
    String(match.mid).replace(/[^A-Za-z0-9_-]/g, "") +
    ".png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}
