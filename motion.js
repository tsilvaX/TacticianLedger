import { preference, remember } from "./storage.js";

// Feet stay planted. The chest rises slightly on the inhale, with the head
// following a little later. Independent periods keep the group out of sync.
export function pose(time, index, still = false) {
  const base = [1, -2, 2, -1][index];
  const phase =
    (time * Math.PI * 2) / [4200, 4750, 3950, 4500][index] + index * 1.7;
  const sway = still ? 0 : Math.sin(phase * 0.47);
  const breath = still ? 0 : Math.sin(phase);
  const nod = still ? 0 : Math.sin(phase - 0.32);
  const gesture = still ? 0 : Math.pow(Math.max(0, Math.cos(phase * 0.41)), 8);
  const tilt = [-0.8, 0.95, 0.45, -0.65][index] * gesture;
  return [
    [84, 170, 0],
    [84, 170 - breath * 1.1, sway * 0.7],
    [
      84 + sway * 1.1 - tilt * 0.24,
      132 - nod * 1.3 + gesture * [0.08, 0.18, 0.36, 0.26][index],
      base + nod * 0.38 + sway * 0.64 + tilt,
    ],
  ];
}

export function svgTransforms(parts) {
  return parts.map(([x, y, a]) => `translate(${x} ${y}) rotate(${a})`);
}

export function startMotion(buildSheet) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const canPlay = () =>
    !reducedMotion.matches &&
    (preference("motion") ?? preference("dance")) !== "off";
  let playing = canPlay();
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
    const density = figure.closest(".step") && devicePixelRatio <= 1 ? 1 : 2;
    canvas.width = 168 * density;
    canvas.height = 232 * density;
    canvas.className = "mascot character";
    canvas.dataset.skin = figure.dataset.skin;
    canvas.dataset.look = figure.dataset.look;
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
      if (!poses.has(index)) poses.set(index, pose(time, index));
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
    if (now - previous >= 1000 / 24) {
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
    for (const el of document.querySelectorAll("[data-motion]")) {
      el.setAttribute("aria-pressed", String(playing));
      el.title = playing ? "Pause animations" : "Play animations";
      el.setAttribute("aria-label", el.title);
    }
  }
  function mount() {
    observer.disconnect();
    active.clear();
    const scope = document.querySelector("dialog[open]") ?? document;
    scope
      .querySelectorAll(".character")
      .forEach((el) => observer.observe(prepare(el)));
    controls();
    schedule();
  }
  function toggle() {
    playing = !playing;
    remember("motion", playing ? "on" : "off");
    controls();
    schedule();
  }
  reducedMotion.addEventListener("change", () => {
    playing = canPlay();
    controls();
    schedule();
  });
  document.addEventListener("visibilitychange", schedule);
  return { mount, toggle };
}
