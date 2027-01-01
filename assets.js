export const files = {
  "/guide.html": "guide.html",
  "/guide-layout.js": "guide-layout.js",
  "/guide.js": "guide.js",
  "/guide-core.js": "guide-core.js",
  "/guide.css": "guide.css",
  "/": "index.html",
  "/snapshot.json": "snapshot.json",
  "/catalog.js": "catalog.js",
  "/titles.js": "titles.js",
  "/sessions.js": "sessions.js",
  "/session-view.js": "session-view.js",
  "/sessions.css": "sessions.css",
  "/league.js": "league.js",
  "/recap.js": "recap.js",
  "/social.js": "social.js",
  "/items.js": "items.js",
  "/item-groups.js": "item-groups.js",
  "/social.css": "social.css",
  "/app.js": "app.js",
  "/routes.js": "routes.js",
  "/form.js": "form.js",
  "/builds.js": "builds.js",
  "/equipment.js": "equipment.js",
  "/review.js": "review.js",
  "/builds.css": "builds.css",
  "/form.css": "form.css",
  "/history.js": "history.js",
  "/history.css": "history.css",
  "/storage.js": "storage.js",
  "/stats.js": "stats.js",
  "/style.css": "style.css",
  "/club.css": "club.css",
  "/faces.webp": "faces.webp",
  "/outfits.js": "outfits.js",
  "/portraits.js": "portraits.js",
  "/motion.js": "motion.js",
  "/lineup.css": "lineup.css",
  "/residents.js": "residents.js",
  "/room.js": "room.js",
  "/king.svg": "king.svg",
};
for (const name of ["dm-sans", "bricolage-grotesque"])
  files["/" + name + ".woff2"] =
    "node_modules/@fontsource-variable/" +
    name +
    "/files/" +
    name +
    "-latin-wght-normal.woff2";
