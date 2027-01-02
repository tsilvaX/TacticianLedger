import { icons } from "lucide";
import { readFileSync } from "node:fs";

// Include names supplied by title rules, podiums and session highlights as
// well as fixed controls. Nothing from the roster goes into the SVG document.
const names =
  `activity anvil arrow-down arrow-left arrow-left-right arrow-right arrow-up arrow-up-right
award banknote bookmark calendar-days calendar-search camera chart-no-axes-column check
chevron-down chevron-up chevron-left chevron-right chevrons-up-down coins copy crown dices door-open drama
expand external-link eye-off flag flame footprints frame frown ghost grid-2x2 heart history image-down
keyboard layers link list-ordered lock medal minus move-vertical package-open pause pin pin-off
play refresh-cw rotate-ccw scroll-text search shield shield-check shirt shopping-cart shuffle
skull snowflake star swords trash-2 trending-down trending-up trophy unplug user-plus user-round
users wallet x zap`.split(/\s+/);

const escapeXML = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");

function group(name) {
  const key = name.replace(/(^|-)([a-z0-9])/g, (_, dash, c) => c.toUpperCase());
  if (!Array.isArray(icons[key]))
    throw new Error("Unknown Lucide icon " + name);
  const body = icons[key]
    .map(([tag, attributes]) => {
      const attrs = Object.entries(attributes).map(
        ([k, v]) => `${k}="${escapeXML(v)}"`,
      );
      return `<${tag} ${attrs.join(" ")}/>`;
    })
    .join("");
  return `<g id="tl-icon-${name}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}

const license = readFileSync(
  new URL("./node_modules/lucide/LICENSE", import.meta.url),
  "utf-8",
);
const sheet = (icons) =>
  `<svg style="position:absolute;width:0;height:0" aria-hidden="true"><metadata>${escapeXML(license)}</metadata><defs>${icons.map(group).join("")}</defs></svg>`;
export const iconSheet = sheet(names);
export const navSheet = sheet([
  "layers",
  "trophy",
  "swords",
  "award",
  "activity",
  "calendar-days",
  "anvil",
  "shuffle",
  "shield",
]);

export function dashboard(template) {
  return template.replace("<!-- icons -->", () => iconSheet);
}
