import { pose, svgTransforms } from "./dance.js";
import { squad, currentId } from "./stats.js";
import { gradients, portraits } from "./portraits.js";

const colors = [
  // room accent, skin, skin shadow, jacket, jacket shadow, shirt, trim
  ["#ffbd56", "#ffcfad", "#ea9478", "#383648", "#252236", "#242335", "#ffc344"],
  ["#ffa8cb", "#ffcfb6", "#ed957f", "#fff4ea", "#cebed3", "#ed749a", "#ff78ac"],
  ["#bbafff", "#efb28e", "#ce775e", "#fff4eb", "#c7bed9", "#fcfcff", "#a98cf5"],
  ["#82e6c2", "#f6c29c", "#d98670", "#3cbbac", "#23757b", "#283245", "#8bfddf"],
];
export function resident(id) {
  const key = currentId(id).toLowerCase();
  const slot = squad.findIndex((x) => x.toLowerCase() === key);
  const index =
    slot < 0
      ? [...key].reduce((v, c) => (v * 31 + c.codePointAt(0)) % 4, 0)
      : slot;
  const [color, skin, shade, coat, dark, shirt, trim] = colors[index];
  return {
    index,
    color,
    style: `--skin:${skin};--shade:${shade};--jacket:${coat};--jacket-shadow:${dark};--shirt:${shirt};--trim:${trim}`,
  };
}

const details = [
  `<path d="M-25-35Q-40-36-31-48Q-8-58 29-47L34-35 6-26Z" fill="#5e5869"/>
   <path d="M-24-33L-10-24L-10-12M23-33L10-24V-15" stroke="#ffe5aa" stroke-width="3" fill="none"/>
   <path d="M-19-9L-13-14H13L19-9V-3H-19Z" fill="var(--jacket-shadow)" stroke-width="2"/>
   <path d="M-6-23L0-19L7-23L4-16H-3Z" fill="#ffd974" stroke-width="2"/>`,
  `<path d="M-16-36Q-19-16-4-16H6Q22-16 16-39" fill="none" stroke="#654782" stroke-width="5"/>
   ${[-1, 1].map((d) => `<g transform="translate(${d * 13} -25) rotate(${d * 26})"><rect x="-7" y="-9" rx="5" width="14" height="19" fill="#a078dd"/><path stroke="#ffc1df" d="M0-4V4"/></g>`).join("")}
   <path d="M-7-13H7L-2-5" fill="#fff" stroke-width="1.8"/>`,
  `<path fill="var(--trim)" d="M-28-43L-12-48L0-34L17-50L28-41Q12-16 0-19Q-14-16-28-43Z"/>
   <g stroke-width="2"><path d="M-9-21Q-14-29-5-25Q0-27 6-25Q14-29 10-21Q14-8 0-8Q-14-8-9-21Z" fill="#ffafbd"/><ellipse cy="-15" rx="6.5" ry="4" fill="#e97799"/><path d="M-2-16v1m5-1v1"/></g>`,
  `<path fill="none" d="M-14-39Q-12-14 0-13Q12-14 14-39" stroke="#ffda74" stroke-width="3.5"/>
   <path d="M-5-13L0-19L5-13L0-6Z" stroke-width="2" fill="#ffde70"/>
   <path d="M-27-43L-20-27L-11-37L-16-45ZM27-43L20-27L11-37L16-45Z" fill="#298881"/>`,
];
const parts = `
  <g id="thigh">
    <path d="M-12-3Q-10-10 12-5L14 22Q6 32-12 26Z" fill="#343042"/>
    <path d="M9 3L11 19L4 12Z" fill="#555063" stroke="none"/>
    <path d="M-10 6L5 8L3 18L-9 16" fill="#4c455c" stroke-width="2"/>
    <path d="M-8 9L-3 10" stroke="var(--trim)" stroke-width="3"/>
  </g>
  <g id="shin">
    <path d="M-11-2Q0-8 12-2L10 24H-10Z" fill="#322d45"/>
    <path d="M-8 8L5 12L-9 13Z" stroke="none" fill="#504863"/>
    <path d="M-9 18H9" stroke="var(--trim)" stroke-width="3"/>
  </g>
  <g id="boot">
    <path d="M-10-5Q0-1 10-6L17 0Q26 1 24 11L21 14H-10L-12 8Z" fill="var(--trim)"/>
    <path d="M10-4L18 0L15 7H0L4-2Z" fill="#3b3453" stroke-width="2"/>
    <path d="M7 0L11 1M6 3L10 4" stroke="#fffbec" stroke-width="2"/>
    <path d="M-12 7Q14 10 24 6L24 12Q21 16-10 14Z" fill="#fffbec" stroke-width="2.6"/>
  </g>
  <g id="upper-arm">
    <path d="M-11 1Q-10-10 1-10Q12-10 12 4L13 23L7 30L-11 26Z" fill="var(--jacket)"/>
    <path d="M-10 10L-1 21L11 22L9 27L-9 25Z" stroke="none" fill="var(--jacket-shadow)"/>
    <path d="M6 0L7 14" stroke="var(--trim)" stroke-width="4"/>
  </g>
  <g id="lower-arm">
    <path d="M-11-3Q-6-7 10-3L12 16L9 24H-9L-13 12Z" fill="var(--jacket)"/>
    <path d="M-10 0L-2 10L-6 10L7 17H-8Z" stroke="none" fill="var(--jacket-shadow)"/>
    <rect x="-10" y="17" width="20" height="8" rx="2" fill="var(--trim)" stroke-width="2.4"/>
  </g>
  <g id="short-sleeve">
    <path d="M-9 1Q-9-7 0-7Q9-8 9 3L8 24L-8 27Z" fill="var(--skin)"/>
    <path d="M-8 6L7 11L-7 15" fill="var(--shade)" stroke="none"/>
  </g>
  <g id="bare-arm">
    <path d="M-8 0Q-5-6 7-3L9 9L6 25L-7 24Z" fill="var(--skin)"/>
    <rect x="-9" y="14" width="18" height="9" rx="2" fill="var(--trim)" stroke-width="2.7"/>
  </g>
  <g id="fist">
    <path d="M-7-3Q-4-6 4-4Q13-4 12 6Q10 15 0 15Q-14 14-10 3Z" fill="var(--skin)"/>
    <path d="M-8 8Q0 15 9 7Q6 14 0 13Q-6 13-8 8Z" fill="var(--shade)" stroke="none"/>
    <path d="M-8 7Q-14 2-8-1Q-2-1-1 6" stroke-width="2.5" fill="var(--skin)"/>
    <path d="M4 12L5 9M-1 13L0 10" stroke-width="1.8" stroke="var(--shade)"/>
  </g>`;
function torso(i) {
  return `<g id="torso-${i}">
    <path d="M-22-6H22L21 6Q0 14-21 6Z" fill="#343042"/>
    <path d="M-26-38Q-2-58 27-38L28-14L31-2Q22 8-27 4L-30-3Z" fill="var(--jacket)"/>
    <path d="M-25-37L-18-22L-21-26L-17-9L-1-4L27-11L29-3Q16 5-26 2L-28-4Z" fill="var(--jacket-shadow)" stroke="none"/>
    ${
      i === 1 || i === 3
        ? `<path d="M-15-39H17L10-1H-10Z" fill="var(--shirt)" stroke-width="2.4"/>
    <path d="M-23-15L-18-11M23-15L18-11" fill="none" stroke-width="2.6"/>`
        : ""
    }
    <path d="M-25 0Q2 5 25-1" stroke-width="3" stroke="var(--trim)" fill="none"/>
    ${details[i]}
  </g>`;
}

export function characterArt() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" style="position:absolute"><defs>${gradients()}${portraits}<g stroke="#1b1729" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${parts}${[0, 1, 2, 3].map(torso).join("")}</g></defs></svg>`;
}
export function mascot(id, portraitOnly = false) {
  const { index, style } = resident(id);
  if (portraitOnly)
    return `<svg class="mascot avatar" aria-hidden="true" style="${style}" viewBox="5 7 134 134"><use href="#portrait-${index}"/></svg>`;
  const pieces = partsFor(index);
  const rest = svgTransforms(pose(0, index, true));
  return `<svg class="mascot dancer" data-skin="${index}" aria-hidden="true" style="${style}" viewBox="0 0 208 232">
  <ellipse cx="104" cy="223" rx="57" ry="7" fill="#171224" opacity=".35"/>
  <g stroke="#1b1729" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${pieces.map((piece, n) => `<use href="#${piece}" transform="${rest[n]}"/>`).join("")}</g></svg>`;
}

const partsFor = (index) => [
  "thigh",
  "thigh",
  "shin",
  "shin",
  "boot",
  "boot",
  "torso-" + index,
  index === 2 ? "short-sleeve" : "upper-arm",
  index === 2 ? "short-sleeve" : "upper-arm",
  "portrait-" + index,
  index === 2 ? "bare-arm" : "lower-arm",
  index === 2 ? "bare-arm" : "lower-arm",
  "fist",
  "fist",
];

// Render each detailed vector part once at high resolution. Every instance
// of a character reuses the same artwork, including on multiple podiums.
export async function buildSheet() {
  const density = 2,
    width = 824,
    height = 160;
  const layout = [
    [0, 64, 32, 24],
    [64, 64, 32, 24],
    [128, 64, 32, 24],
    [192, 88, 44, 64],
    [280, 64, 32, 24],
    [344, 160, 76, 133],
    [504, 64, 32, 24],
    [568, 64, 32, 24],
    [632, 160, 76, 133],
  ];
  const sheet = document.createElement("canvas");
  sheet.width = width * density;
  sheet.height = height * 4 * density;
  const defs = document.querySelector("#portrait-0").parentElement.outerHTML;
  const rows = squad.map((id, index) => {
    const unique = [...new Set(partsFor(index)), "portrait-" + index];
    return `<g style="${resident(id).style}" transform="translate(0 ${index * height})">
      ${unique
        .map((name, n) => {
          const [left, , x, y] = layout[n];
          const head = n === 5 || n === 8;
          return `<use href="#${name}" transform="translate(${left + x - (head ? 72 : 0)} ${y - (head ? 125 : 0)})" style="--eye:${n === 8 ? ".08" : "1"}"/>`;
        })
        .join("")}</g>`;
  });
  const img = new Image();
  img.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${sheet.width}" height="${sheet.height}" viewBox="0 0 ${width} ${height * 4}" stroke="#1b1729" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
  <style>.eyelids{transform:scaleY(var(--eye))}</style>${defs}${rows.join("")}</svg>`);
  await img.decode();
  sheet.getContext("2d").drawImage(img, 0, 0);
  // Isolate small textures so each canvas need not upload the whole sheet.
  const textures = await Promise.all(
    squad.map((_, row) =>
      Promise.all(
        layout.map(([x, w]) =>
          createImageBitmap(
            sheet,
            x * density,
            row * height * density,
            w * density,
            Math.min(height, w) * density,
          ),
        ),
      ),
    ),
  );
  const order = [0, 0, 1, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7, 7];
  return function draw(ctx, index, pose, blink) {
    const ratio = ctx.canvas.width / 208;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, 208, 232);
    ctx.beginPath();
    ctx.ellipse(104, 223, 57, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#17122459";
    ctx.fill();
    pose.forEach(([x, y, angle, sx, sy], i) => {
      const cell = i === 9 && blink ? 8 : order[i];
      const [, w, ox, oy] = layout[cell];
      const a = (angle * Math.PI) / 180,
        c = Math.cos(a) * ratio,
        s = Math.sin(a) * ratio;
      ctx.setTransform(c * sx, s * sx, -s * sy, c * sy, x * ratio, y * ratio);
      ctx.drawImage(textures[index][cell], -ox, -oy, w, Math.min(height, w));
    });
  };
}
