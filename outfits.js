// Casual wardrobe, in the same order as the four portraits. The top and
// bottom halves overlap at the waist so the shoes can stay planted.
const clothes = [
  // Fabric highlight, midtone, shadow, trousers, trouser shadow, sneaker trim.
  ["#e4e3e7", "#aeacb5", "#625e70", "#464554", "#1c1c28", "#686d7d"],
  ["#fffdf7", "#f6eada", "#a99ba6", "#657e9d", "#283752", "#c8788c"],
  ["#b5a0e3", "#7963ac", "#423062", "#90a5b6", "#43516b", "#574676"],
  ["#494955", "#292934", "#11111b", "#a78d77", "#584437", "#30303f"],
];

const alternate = [
  ["#a0e6ea", "#33889e", "#1c4359"],
  ["#eeabb6", "#ba455f", "#6c2445"],
  ["#b2d9a7", "#578a71", "#2a5246"],
  ["#b7ceff", "#557cbc", "#273660"],
];
function gradients(i, away) {
  const [, , , jeans, shade, trim] = clothes[i];
  const [lit, base, dark] = away ? alternate[i] : clothes[i];
  return `
    <radialGradient id="chest${i}" cx=".41" cy=".56" r=".6">
      <stop stop-color="${lit}"/><stop offset=".55" stop-color="${base}"/>
      <stop offset="1" stop-color="${dark}"/>
    </radialGradient>
    <linearGradient id="sleeve${i}" x1="0" y1="0" x2="1" y2=".2">
      <stop stop-color="${dark}"/><stop offset=".5" stop-color="${base}"/>
      <stop offset=".83" stop-color="${lit}"/><stop offset="1" stop-color="${base}"/>
    </linearGradient>
    <linearGradient id="leg${i}">
      <stop stop-color="${shade}"/><stop offset=".58" stop-color="${jeans}"/>
      <stop offset=".86" stop-color="${jeans}"/><stop offset="1" stop-color="${shade}"/>
    </linearGradient>
    <linearGradient id="trim${i}" x2="0" y2="1">
      <stop stop-color="${trim}"/><stop offset="1" stop-color="${shade}"/>
    </linearGradient>`;
}

const both = (draw) =>
  [-1, 1]
    .map((side) => `<g transform="scale(${side} 1)">${draw(side)}</g>`)
    .join("");

function trousers(i) {
  const joggers = i === 0;
  return `<path d="M-27-6H27L21 18Q0 23-21 18Z" fill="${clothes[i][4]}"/>
    ${both(
      (side) => `<g transform="rotate(${side === 1 ? -3 : 3} 18 49)">
      <path fill="url(#leg${i})" d="M-1-5L28-6Q33 2 32 14L31 22Q35 29 32 33L33 38Q24 44 8 39L6 25L2 16L0 15Z"/>
      <path d="M-1-5H28L32 14Q17 10 2 17L0 14Z" fill="url(#seam)"/>
      <path d="M6 23Q15 19 24 22Q14 22 7 26M32 23L22 29L33 26L27 31L34 30L33 34L17 35L11 32Q22 31 32 23" fill="${clothes[i][4]}" opacity=".58"/>
      <path d="M27 11L28 23L26 27M12 28L18 29" stroke="#ffffff" opacity=".17" fill="none" stroke-width="1.4"/>
      <path d="M7 32Q16 35 33 32L${joggers ? "30" : "33"} 39Q19 42 8 39Z" fill="url(#leg${i})"/>
      <path d="M8 36Q18 39 31 36" stroke="#ffffff" opacity=".25" fill="none"/>
    </g>
    <g transform="translate(${i === 1 ? -3 : 0} 0)">
      <path d="M7 39Q18 34 31 37L39 41Q46 42 46 50L44 54Q26 58 6 54Q3 48 7 39" fill="#191722"/>
      <path d="M7 38Q18 42 29 35L37 41Q46 42 45 49Q41 55 6 50Z" fill="url(#canvas)"/>
      <path d="M7 38L15 40L19 45L27 43L22 38L29 35L37 41Q29 41 28 49L6 49Z" fill="url(#trim${i})"/>
      <path d="M20 40L29 39M22 43L31 42M24 46L32 45" stroke="#fff8ee" stroke-linecap="round" fill="none" stroke-width="1.5"/>
      <path d="M6 48Q31 51 45 47L45 52Q30 56 6 53Z" fill="url(#sole)"/>
      <path d="M32 45Q38 42 42 45" stroke="white" stroke-width="1.6" fill="none"/>
    </g>`,
    )}`;
}

function arm(i, side) {
  // Three different stances: a hand at the side, in a pocket, or inside
  // the pouch of the pullover. The black shirt has rolled short sleeves.
  const pocket = i === 1 || (i === 0 && side === -1) || (i === 2 && side === 1);
  if (pocket)
    return `
    <path d="M24-40Q39-42 45-22Q51-8 42 0L28 7L18-6L32-16Z" fill="url(#sleeve${i})"/>
    <path d="M44-18Q38-15 33-10L39-11L30-5L24-10L32-21L33-15Z" fill="#291e383d"/>
    <path d="M29-13L37 1L25 8L17-6Z" fill="${clothes[i][1]}"/>
    <path d="M33 2L27-9M31 3L25-8M29 4L23-7" stroke="#2a23362b" stroke-width="1.2"/>
    <path d="M23-6L30 5L19 8L15-4Z" fill="url(#skin)"/>`;
  return `
    <path d="M31 -19Q27-8 33 9C26 19 45 23 45 11L44 0L42-20Z" fill="url(#skin)"/>
    <path d="M33 6Q28 15 35 14L37 9" fill="url(#skin)" stroke="#c57c5f" stroke-width=".7"/>
    <path d="M38 18V15M42 17L41 14" stroke="#bd785b" stroke-width=".8"/>
    ${
      i === 3
        ? `<path d="M24-40Q43-44 47-15L29-11Z" fill="url(#sleeve3)"/>
      <path d="M29-15L46-19L47-14L29-10Z" fill="#3b3a45"/>
      ${side === 1 ? '<path d="M32-3H44V3H32Z" fill="#1e1b25"/><rect x="35" y="-5" width="10" height="10" rx="3" fill="#242337" stroke="#b4aeaf" stroke-width="1.5"/>' : ""}`
        : `<path d="M23-41Q42-45 46-19L45-14Q51-2 45 4L32 6L26-13Z" fill="url(#sleeve${i})"/>
      <path d="M31-19L43-11L34-13L40-6L46-9L40-3L30-6Z" fill="#25163130"/>
      <path d="M30 0L46-2L45 6L31 8Z" fill="url(#sleeve${i})"/>
      <path d="M34 2L35 6M37 1L38 6M40 1L41 5" fill="none" stroke="#27182926"/>`
    }
    `;
}

// Individual collar, pocket and hem details.
const tops = [
  `<path d="M-20-41Q0-12 21-41" fill="none" stroke="#625f6d" stroke-width="3"/>
    <path d="M-20-41Q0-12 21-41" fill="none" stroke="#fdfcfe" stroke-dasharray="2 1" stroke-width="1.7"/>
    <path d="M-29 2Q-3 7 30 1L29 10Q4 14-29 10Z" fill="url(#chest0)"/>
    <path d="M-27 4Q0 9 29 3" fill="none" stroke="#ffffff66"/>`,
  `<path d="M-29-31Q-45-47-23-50H22Q45-47 29-31L0-25Z" fill="url(#chest1)"/>
    <path d="M-30 3Q-3 9 30 3L29 10Q0 15-29 10Z" fill="url(#chest1)"/>
    <path d="M-12-32L-14-16M12-32L12-13" stroke="#9b8e8d" stroke-width="3" stroke-linecap="round"/>
    <path d="M-12-33L-14-18M12-32L12-15" stroke="#fff8ef" stroke-width="2.3" stroke-linecap="round"/>`,
  `<path d="M-16-41L17-41L15 11Q0 14-16 10Z" fill="url(#canvas)"/>
    <path d="M-17-38L-18 11M17-38L17 11" stroke="#49357c" stroke-width="2" fill="none"/>
    <path d="M-29-30L-20-31V-19L-25-17L-29-20Z" fill="#584e89"/>
    <path d="M-19-43L-29-34L-14-27L-16-41M19-43L29-34L14-27L16-41" fill="#b6a1df"/>
    <g fill="#ede4ff"><circle cx="-18" cy="-20" r="1.25"/><circle cx="-18" cy="-8" r="1.25"/><circle cx="-18" cy="4" r="1.25"/></g>`,
  `<path d="M-11-41L0-29L13-41" fill="#ad6243"/>
    <path d="M-20-43L-17-24L-1-32L-12-42M18-43L16-24L1-32L9-42" fill="url(#sleeve3)"/>
    <path d="M-3-32V9M3-32V9" stroke="#151321" opacity=".68"/>
    <g fill="#ada4a3"><circle cy="-23" r="1.5"/><circle cy="-10" r="1.5"/><circle cy="3" r="1.5"/></g>
    <path d="M11-25H25L24-14L18-11L12-14Z" fill="#252531" stroke="#494751"/>
    <path d="M-29 7Q0 12 29 7" stroke="#524f5c" fill="none"/>`,
];
function top(i) {
  return `<path d="M-29-38Q0-56 29-38L32-4L30 10Q0 14-31 10L-34-2Z" fill="url(#chest${i})"/>
    <path d="M-31-34Q0-14 30-34L27-42H-28Z" fill="url(#seam)"/>
    <path d="M-30-21L-14-6L-25-12L-18-3L-32-6M30-21L17-8L27-11L22-3L32-10" fill="#27193323"/>
    ${tops[i]}
    ${both((side) => arm(i, side))}
    ${
      i === 1
        ? `<path d="M-16-12H16Q18 0 28 4V8Q0 11-28 8V4Q-18 0-16-12Z" fill="url(#chest1)" stroke="#b7a8a1"/>
      <path d="M-14-12H14M-24 6H24" stroke="#fffff5" fill="none"/>`
        : ""
    }
    ${i === 0 || i === 2 ? `<path transform="scale(${i === 0 ? -1 : 1} 1)" d="M15-9Q21 1 33 6L29 10L15 10Z" fill="url(#chest${i})" stroke="${clothes[i][2]}" stroke-width=".8"/>` : ""}
    <ellipse cy="-34" rx="32" ry="18" fill="url(#chin-shadow)"/>`;
}

function sheet(away, medal) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="640" viewBox="0 0 480 160">
  <defs>
    ${clothes.map((_, i) => gradients(i, away)).join("")}
    <radialGradient id="chin-shadow">
      <stop stop-color="#1b0f22" stop-opacity=".56"/><stop offset="1" stop-color="#1b0f22" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="seam" x2="0" y2="1">
      <stop stop-color="#160e26" stop-opacity=".76"/><stop offset="1" stop-color="#160e26" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="canvas">
      <stop stop-color="#938899"/><stop offset=".38" stop-color="#ede9ec"/><stop offset=".82" stop-color="#fffaf0"/><stop offset="1" stop-color="#c7bec5"/>
    </linearGradient>
    <linearGradient id="sole" x2="0" y2="1">
      <stop stop-color="white"/><stop offset="1" stop-color="#bfb7b8"/>
    </linearGradient>
    <radialGradient id="skin" cx=".6" cy=".64" r=".64">
      <stop stop-color="#ffd1af"/><stop offset=".54" stop-color="#edaa8a"/><stop offset="1" stop-color="#b06450"/>
    </radialGradient>
  </defs>
  ${clothes
    .map(
      (
        _,
        i,
      ) => `<g transform="translate(${60 + i * 120} 0)" stroke-linejoin="round">
      <g transform="translate(0 56)">${top(i)}${medal ? pin : ""}</g>
      <g transform="translate(0 98)">${trousers(i)}</g>
    </g>`,
    )
    .join("")}
</svg>`;
}
const pin = `<g transform="translate(17 -15) rotate(8)" stroke="#68351c" stroke-width="1">
<path d="M-5 3L-7 13L0 9L6 13L5 3" fill="#e25440"/>
<circle r="7" fill="#ee9d34"/><circle r="5" fill="#ffda71" stroke="#fff5a4"/>
<path d="M0 -5L1 -1L5 0L1 1L0 5L-1 1L-5 0L-1 -1Z" fill="#fffdeb" stroke="none"/></g>`;
export const wardrobe = sheet(false, false);
export const awayKit = sheet(true, false);
export const goldPin = sheet(false, true);
