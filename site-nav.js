import { dashboard, navSheet } from "./icon-sheet.js";

// Generated into each document at build time so navigation doesn't wait
// for a data request, storage access, or any client JavaScript.
const links = [
  ["Dashboard", "/", "trophy"],
  ["Head to head", "/?view=rivals", "swords"],
  ["Awards", "/?view=awards", "award"],
  ["Activity", "/?view=activity", "activity"],
  ["Sessions", "/?view=sessions", "calendar-days"],
  ["Anvil", "/anvil", "anvil"],
  ["Pivot", "/pivot", "shuffle"],
  ["Emblems", "/emblems", "shield"],
];
export const pages = {
  "index.html": "/",
  "guide.html": "/anvil",
  "pivot.html": "/pivot",
  "emblems.html": "/emblems",
};
const symbol = (key) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#tl-icon-${key}"/></svg>`;
export function pageHtml(template, file) {
  const path = pages[file];
  const tabs = links
    .map(
      ([label, href, icon], i) =>
        `<a href="${href}"${i < 5 ? ` data-view="${i}"` : ""}${href === path ? ' aria-current="page"' : ""}>${symbol(icon)}<span>${label}</span></a>`,
    )
    .join("");
  const heading =
    path === "/"
      ? ""
      : `<h1 class="site-title">${links.find(([, href]) => href === path)[0]}</h1>`;
  const html =
    path === "/"
      ? dashboard(template)
      : template.replace("<!-- icons -->", () => navSheet);
  return html.replace(
    "<!-- site-nav -->",
    () => `
    <a class="site-brand" href="/" aria-label="Tactician Ledger home">${symbol("layers")}<b>Tactician Ledger</b></a>
    ${heading}<nav class="site-tabs" aria-label="Main">${tabs}</nav>`,
  );
}
