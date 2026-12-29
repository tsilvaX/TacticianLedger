import { pose, svgTransforms } from "./dance.js";
import { squad, currentId } from "./stats.js";
import { artwork, rigs, order, blink } from "./portraits.js";

const colors = ["#ffbd56", "#ffa8cb", "#bbafff", "#82e6c2"];

export function resident(id) {
  const key = currentId(id).toLowerCase();
  const slot = squad.findIndex((x) => x.toLowerCase() === key);
  const index =
    slot < 0
      ? [...key].reduce((v, c) => (v * 31 + c.codePointAt(0)) % 4, 0)
      : slot;

  return { index, color: colors[index] };
}

function symbol(index, name, { source, rect, box }) {
  const [x, y, w, h] = box;
  const [left, top, width, height] = rect;
  const id = `chibi-${index}-${name}`;
  return `<clipPath id="${id}-clip"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>
    <g id="${id}" clip-path="url(#${id}-clip)">
      <use href="#sheet-${source}" transform="translate(${x} ${y}) scale(${w / width} ${h / height}) translate(${-left} ${-top})"/>
    </g>`;
}

// Static badges and the first frame share two sheets with the dance renderer.
// This SVG rig can also keep dancing on browsers without canvas bitmaps.
export function characterArt() {
  const images = Object.entries(artwork).map(
    ([name, src]) =>
      `<image id="sheet-${name}" href="${src}" width="${name === "leather" ? 96 : 1254}" height="${name === "leather" ? 48 : 1254}"/>`,
  );
  const bodies = rigs.map((rig, i) =>
    Object.entries(rig)
      .map(([name, part]) => symbol(i, name, part))
      .join(""),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0"><defs>${images.join("")}${bodies.join("")}</defs></svg>`;
}

export function mascot(id, portraitOnly = false) {
  const { index } = resident(id);
  if (portraitOnly)
    return `<svg class="mascot avatar" aria-hidden="true" viewBox="-70 -130 140 140"><use href="#chibi-${index}-head"/></svg>`;
  const rest = svgTransforms(pose(0, index, true));
  return `<svg class="mascot dancer" data-skin="${index}" aria-hidden="true" viewBox="0 0 208 232">
  <ellipse cx="104" cy="223" rx="57" ry="7" fill="#171224" opacity=".35"/>
  ${order.map((name, n) => `<use href="#chibi-${index}-${name}" transform="${rest[n]}"/>`).join("")}</svg>`;
}

async function load(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// Sample once at double resolution and reuse the small textures for every
// podium, room and stage. Each item rotates around its own attachment point.
export async function buildSheet() {
  const images = Object.fromEntries(
    await Promise.all(
      Object.entries(artwork).map(async ([key, src]) => [key, await load(src)]),
    ),
  );
  const cache = new Map();
  function texture(part, blinkIndex) {
    if (blinkIndex === undefined && cache.has(part)) return cache.get(part);
    const { source, rect, box } = part;
    const canvas = document.createElement("canvas");
    canvas.width = box[2] * 2;
    canvas.height = box[3] * 2;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    const scale = source === "leather" ? 4 : 1;
    ctx.drawImage(
      images[source],
      ...rect.map((n) => n * scale),
      0,
      0,
      canvas.width,
      canvas.height,
    );
    if (blinkIndex !== undefined) blink(ctx, blinkIndex);
    const bitmap = createImageBitmap(canvas);
    if (blinkIndex === undefined) cache.set(part, bitmap);
    return bitmap;
  }
  const textures = await Promise.all(
    rigs.map((rig) => Promise.all(order.map((name) => texture(rig[name])))),
  );

  const closed = await Promise.all(rigs.map(({ head }, i) => texture(head, i)));

  // A short catchlight on a lock of hair or the corner of the glasses.
  const sparkle = new Path2D(
    "M0 -10 Q1 -1 7 0 Q1 1 0 10 Q-1 1 -7 0 Q-1 -1 0 -10",
  );
  const highlights = [
    [42, -99],
    [-39, -49],
    [-49, -86],
    [38, -49],
  ];
  return function draw(ctx, index, pose, time) {
    const phase = time === undefined ? -1 : (time + 1700 + index * 990) % 3750;
    const blinking = phase >= 0 && phase < 110;
    const ratio = ctx.canvas.width / 208;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, 208, 232);
    ctx.beginPath();
    ctx.ellipse(104, 223, 57, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#17122459";
    ctx.fill();
    pose.forEach(([x, y, angle, sx, sy], i) => {
      const a = (angle * Math.PI) / 180,
        c = Math.cos(a) * ratio,
        s = Math.sin(a) * ratio;
      ctx.setTransform(c * sx, s * sx, -s * sy, c * sy, x * ratio, y * ratio);
      const part = order[i];
      const bitmap =
        blinking && part === "head" ? closed[index] : textures[index][i];
      ctx.drawImage(bitmap, ...rigs[index][part].box);
      if (part === "head" && phase > 580 && phase < 1100) {
        const strength = Math.sin((Math.PI * (phase - 580)) / 520);
        ctx.translate(...highlights[index]);
        ctx.scale(strength, strength);
        ctx.fillStyle = "#fffbe9";
        ctx.fill(sparkle);
      }
    });
  };
}
