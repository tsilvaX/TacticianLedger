import { pose, svgTransforms } from "./motion.js";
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

// Static badges and the first frame share artwork with the animation renderer.
// This SVG rig can also animate on browsers without canvas bitmaps.
export function characterArt() {
  const images = Object.entries(artwork).map(
    ([name, { src, width, height }]) =>
      `<image id="sheet-${name}" href="${src}" width="${width}" height="${height}"/>`,
  );
  const bodies = rigs.map((rig, i) =>
    Object.entries(rig)
      .map(([name, part]) => symbol(i, name, part))
      .join(""),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0"><defs>${images.join("")}${bodies.join("")}</defs></svg>`;
}

export function mascot(id, portraitOnly = false, look = "top") {
  const { index } = resident(id);
  if (portraitOnly)
    return `<svg class="mascot avatar" aria-hidden="true" viewBox="-70 -130 140 140"><use href="#chibi-${index}-head"/></svg>`;
  const rest = svgTransforms(pose(0, index, true));
  return `<svg class="mascot character" data-look="${look}" data-skin="${index}" aria-hidden="true" viewBox="0 0 168 232">
  <ellipse cx="84" cy="223" rx="50" ry="7" fill="#171224" opacity=".35"/>
  ${order.map((name, n) => `<use href="#chibi-${index}-${name === "top" ? look : name}" transform="${rest[n]}"/>`).join("")}</svg>`;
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
      Object.entries(artwork).map(async ([key, { src }]) => [
        key,
        await load(src),
      ]),
    ),
  );
  function texture(part, blinkIndex) {
    const { source, rect, box } = part;
    const canvas = document.createElement("canvas");
    canvas.width = box[2] * 2;
    canvas.height = box[3] * 2;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    const scale = images[source].naturalWidth / artwork[source].width;
    ctx.drawImage(
      images[source],
      ...rect.map((n) => n * scale),
      0,
      0,
      canvas.width,
      canvas.height,
    );
    if (blinkIndex !== undefined) blink(ctx, blinkIndex);
    return createImageBitmap(canvas);
  }
  const textures = await Promise.all(
    rigs.map((rig) => Promise.all(order.map((name) => texture(rig[name])))),
  );

  const shirts = await Promise.all(
    rigs.map(async (rig) => ({
      away: await texture(rig.away),
      medal: await texture(rig.medal),
    })),
  );
  const closed = await Promise.all(rigs.map(({ head }, i) => texture(head, i)));

  return function draw(ctx, index, pose, time) {
    const phase =
      time === undefined
        ? -1
        : (time + index * 1250) % [4800, 5700, 4500, 5200][index];
    const blinking = phase >= 2290 && phase < 2420;
    const ratio = ctx.canvas.width / 168;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, 168, 232);
    ctx.beginPath();
    ctx.ellipse(84, 223, 50, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#17122459";
    ctx.fill();
    pose.forEach(([x, y, angle], i) => {
      const a = (angle * Math.PI) / 180,
        c = Math.cos(a) * ratio,
        s = Math.sin(a) * ratio;
      ctx.setTransform(c, s, -s, c, x * ratio, y * ratio);
      const part = order[i];
      const bitmap =
        blinking && part === "head"
          ? closed[index]
          : part === "top"
            ? (shirts[index][ctx.canvas.dataset.look] ?? textures[index][i])
            : textures[index][i];
      ctx.drawImage(bitmap, ...rigs[index][part].box);
    });
  };
}
