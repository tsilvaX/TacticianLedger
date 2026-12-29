export const files = {
  "/": "index.html",
  "/snapshot.json": "snapshot.json",
  "/catalog.js": "catalog.js",
  "/titles.js": "titles.js",
  "/app.js": "app.js",
  "/storage.js": "storage.js",
  "/stats.js": "stats.js",
  "/style.css": "style.css",
  "/club.css": "club.css",
  "/faces.webp": "faces.webp",
  "/outfits.webp": "outfits.webp",
  "/portraits.js": "portraits.js",
  "/dance.js": "dance.js",
  "/dance.css": "dance.css",
  "/residents.js": "residents.js",
  "/room.js": "room.js",
  "/king.svg": "king.svg",
  "/icons.js": "node_modules/lucide/dist/umd/lucide.min.js",
};
for (const name of ["dm-sans", "bricolage-grotesque"])
  files["/" + name + ".woff2"] =
    "node_modules/@fontsource-variable/" +
    name +
    "/files/" +
    name +
    "-latin-wght-normal.woff2";
