// A 16-beat, silent passinho loop. Each half-beat gives the two upper-arm
// and two forearm angles in degrees, measured outwards from straight down.
export const bpm = 128;
const hits = [
  // Sweep across the chest, then throw both elbows out.
  [16, -88, 75, 145],
  [30, -48, 50, 112],
  [75, 145, 16, -88],
  [50, 112, 30, -48],
  [26, -93, 12, -80],
  [52, -36, 52, -36],
  [89, 157, 89, 157],
  [64, 116, 64, 116],
  // Two high pumps on each side with alternating heel taps.
  [107, 156, 39, -80],
  [79, 132, 25, -58],
  [119, 137, 14, -100],
  [49, 71, 38, -14],
  [39, -80, 107, 156],
  [25, -58, 79, 132],
  [14, -100, 119, 137],
  [38, -14, 49, 71],
  // Low shuffle and wrist rolls.
  [57, -14, 13, -113],
  [23, -74, 38, -40],
  [13, -113, 57, -14],
  [38, -40, 23, -74],
  [7, -98, 20, -55],
  [33, -48, 2, -101],
  [21, -53, 8, -102],
  [50, 34, 57, 22],
  // Hands up, bounce, then a diagonal reach on either side.
  [83, 163, 83, 163],
  [59, 128, 59, 128],
  [106, 145, 106, 145],
  [66, 105, 66, 105],
  [113, 112, 27, -98],
  [60, 46, 55, 18],
  [27, -98, 113, 112],
  [21, -42, 92, 157],
];
const rad = Math.PI / 180;
const pi = Math.PI;
const transform = (x, y, a = 0, d = 1, scale = 1) => [
  x,
  y,
  a,
  d * scale,
  scale,
];

export function svgTransforms(parts) {
  return parts.map(
    ([x, y, a, sx, sy]) =>
      `translate(${x} ${y}) rotate(${a}) scale(${sx} ${sy})`,
  );
}

function arms(t) {
  const frame = t * 2;
  const n = Math.floor(frame);
  const weight = 0.5 - 0.5 * Math.cos(pi * (frame - n));
  const a = hits[n % hits.length],
    b = hits[(n + 1) % hits.length];
  return a.map((v, i) => v + (b[i] - v) * weight);
}

// Successive footfalls, relative to centre. Each shoe stays still for
// the opposite step. During the low section the tapping foot tucks in.
const landings = [
  34, -17, 17, -34, 18, -36, 34, -17, 19, -25, 24, -18, 32, -35, 25, -25,
];
function footwork(t, side, low) {
  const beat = Math.floor(t);
  const moving = (beat % 2 === 0) === (side === 1);
  if (!moving) return [landings[(beat + 15) % 16], 0];
  const phase = t - beat;
  const lift = Math.sin(phase * pi) ** 1.45;
  const start = landings[(beat + 14) % 16];
  const finish = landings[beat];
  const reach = (1 - Math.cos(pi * phase)) / 2;
  return [
    start + (finish - start) * reach + side * lift * (12 - low * 22),
    lift,
  ];
}

// One transform per layer in the drawing. The feet alternate between a
// planted stance and a lifted step. Solve the bent knee from both anchors.
export function pose(beat, index, still = false) {
  const t = still ? 0 : (beat + [0, 0.045, 0.085, 0.02][index]) % 16;
  const turn = Math.cos(t * pi),
    double = Math.cos(t * pi * 2);
  const low = t > 7 && t < 13 ? Math.min(1, t - 7, 13 - t) : 0;
  const slide = Math.sin(((t - 0.35) * pi) / 2);
  const hipX =
    104 + (still ? 0 : slide * 7 + turn * (4 + low * 5) - Math.sin(t * pi) * 8);
  const hipY = 168 + (still ? 0 : 4 + 4.6 * double + low * 4);
  const lean = still
    ? 0
    : Math.sin((t - 0.27) * pi) * (7 + low * 5) - slide * 7;
  const sx = hipX + Math.sin(lean * rad) * 35,
    sy = hipY - Math.cos(lean * rad) * 35;
  const headTilt = still
    ? [4, -3, 3, -5][index]
    : lean * 0.75 + Math.cos((t - 0.2) * pi) * 7;
  const headX = sx + Math.sin(headTilt * rad) * 4,
    headY = sy - (still ? 1 : 2 * Math.sin(t * pi * 2));
  const angles = still
    ? [
        [52, -58, 36, 9],
        [36, 7, 52, -58],
        [51, -57, 51, -57],
        [38, 5, 56, -61],
      ][index]
    : arms(t);
  const parts = [];
  parts[6] = transform(hipX, hipY, lean);
  parts[9] = transform(headX, headY, headTilt);
  for (const j of [0, 1]) {
    const side = j ? 1 : -1;
    const [offset, lift] = still ? [side * 25, 0] : footwork(t, side, low);
    const footX = 104 + offset;
    const footY = 210 - lift * (t > 11 ? 18 : 12);
    const x = hipX + side * 12,
      y = hipY - 1;
    const dx = footX - x,
      dy = footY - y;
    const bend = Math.sqrt(Math.max(0, 24 ** 2 - (dx * dx + dy * dy) / 4));
    const kneeX = x + dx / 2 + side * bend * 0.7;
    const kneeY = y + dy / 2 - (side * dx * bend * 0.7) / dy;
    parts[j] = transform(
      x,
      y,
      -Math.atan2(kneeX - x, kneeY - y) / rad,
      side,
      Math.hypot(kneeX - x, kneeY - y) / 24,
    );
    parts[j + 2] = transform(
      kneeX,
      kneeY,
      -Math.atan2(footX - kneeX, footY - kneeY) / rad,
      side,
      Math.hypot(footX - kneeX, footY - kneeY) / 24,
    );
    parts[j + 4] = transform(
      footX,
      footY,
      -side * lift * 24,
      side,
      1 + lift * 0.12,
    );

    const ax = sx + side * 26,
      ay = sy + 5 + side * Math.sin(lean * rad) * 26;
    const upper = lean - side * angles[j * 2],
      lower = lean - side * angles[j * 2 + 1];
    const ex = ax - 24 * Math.sin(upper * rad),
      ey = ay + 24 * Math.cos(upper * rad);
    const wx = ex - 24 * Math.sin(lower * rad),
      wy = ey + 24 * Math.cos(lower * rad);
    parts[7 + j] = transform(ax, ay, upper, side);
    parts[10 + j] = transform(ex, ey, lower, side);
    parts[12 + j] = transform(
      wx,
      wy,
      lower + (still ? 0 : side * turn * 13),
      side,
    );
  }
  return parts;
}

export function startDance(buildSheet) {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  let playing = !preference.matches && localStorage.dance !== "off";
  let frame = 0,
    previous = 0,
    elapsed = 0;
  let draw;
  const active = new Map();
  // The SVG rig stays playable if this browser cannot create the sheet.
  buildSheet()
    .then((render) => {
      draw = render;
      mount();
    })
    .catch(() => {});
  function prepare(figure) {
    if (!draw || figure.tagName !== "svg") return figure;
    const canvas = document.createElement("canvas");
    const density = figure.closest(".step") ? 1 : 2;
    canvas.width = 208 * density;
    canvas.height = 232 * density;
    canvas.className = "mascot dancer";
    canvas.dataset.skin = figure.dataset.skin;
    canvas.setAttribute("aria-hidden", "true");
    draw(
      canvas.getContext("2d"),
      Number(canvas.dataset.skin),
      pose(0, Number(canvas.dataset.skin), true),
    );
    figure.replaceWith(canvas);
    return canvas;
  }
  function paint(time) {
    const poses = new Map();
    const modal = document.querySelector("dialog[open]");
    for (const [figure, layers] of active) {
      if (!figure.isConnected || figure.closest("dialog") !== modal) continue;
      const index = Number(figure.dataset.skin);
      if (!poses.has(index))
        poses.set(index, pose((time * bpm) / 60000, index));
      const parts = poses.get(index);
      if (figure.tagName === "CANVAS") draw(layers, index, parts, time);
      else {
        const transforms = svgTransforms(parts);
        layers.forEach((layer, n) =>
          layer.setAttribute("transform", transforms[n]),
        );
      }
    }
  }
  function tick(now) {
    if (now - previous >= 1000 / 32) {
      elapsed += Math.min(180, now - previous);
      previous = now;
      paint(elapsed);
    }
    frame = requestAnimationFrame(tick);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    if (playing && active.size && !document.hidden) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && target.isConnected)
        active.set(
          target,
          target.tagName === "CANVAS"
            ? target.getContext("2d")
            : target.querySelectorAll("use"),
        );
      else active.delete(target);
    }
    schedule();
  });
  function controls() {
    for (const el of document.querySelectorAll("[data-dance]")) {
      el.setAttribute("aria-pressed", String(playing));
      el.title = playing ? "Pause dance" : "Play dance";
      el.setAttribute("aria-label", el.title);
    }
  }
  function mount() {
    observer.disconnect();
    active.clear();
    document
      .querySelectorAll(".dancer")
      .forEach((el) => observer.observe(prepare(el)));
    controls();
    schedule();
  }
  function toggle() {
    playing = !playing;
    localStorage.dance = playing ? "on" : "off";
    controls();
    schedule();
  }
  preference.addEventListener("change", () => {
    playing = !preference.matches && localStorage.dance !== "off";
    controls();
    schedule();
  });
  document.addEventListener("visibilitychange", schedule);
  return { mount, toggle };
}
