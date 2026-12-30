import { wardrobe, awayKit, goldPin } from "./outfits.js";

// Each cell has its own transparent margin. Keep the pivot on the joint,
// independently of the silhouette (especially the hair and the boot toe).
const heads = [
  [31, 0, 566, 584],
  [610, 14, 644, 582],
  [6, 602, 672, 614],
  [700, 601, 537, 600],
];
const cloth = (svg) => ({
  src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg),
  width: 480,
  height: 160,
});
export const artwork = {
  faces: { src: "/faces.webp", width: 1254, height: 1254 },
  clothes: cloth(wardrobe),
  away: cloth(awayKit),
  medal: cloth(goldPin),
};

export const order = ["trousers", "top", "head"];
export const rigs = heads.map((head, i) => {
  const w = Math.round((132 * head[2]) / head[3]);
  const shirt = (source) => ({
    source,
    rect: [i * 120, 0, 120, 80],
    box: [-60, -56, 120, 80],
  });
  return {
    trousers: {
      source: "clothes",
      rect: [i * 120, 80, 120, 80],
      box: [-60, -18, 120, 80],
    },
    top: shirt("clothes"),
    away: shirt("away"),
    medal: shirt("medal"),
    head: { source: "faces", rect: head, box: [-w / 2, -126, w, 132] },
  };
});

// Eyelids follow the cheek line, inside each pair of glasses and behind
// the stray lock of hair. Coordinates are local to the original face sheet.
const lids = [
  [
    [
      378,
      "M183 376Q274 310 351 360L352 398Q258 420 215 423Z",
      "M196 384Q254 423 346 389Q246 441 196 384",
      "#ec9678",
    ],
    [
      368,
      "M420 361Q455 309 541 320L526 401L427 395Z",
      "M430 382Q485 406 530 344Q499 419 430 382",
      "#f8ae87",
    ],
  ],
  [
    [
      374,
      "M778 374Q788 337 890 371L912 390L902 425L809 424Q784 421 778 374",
      "M781 384Q829 436 904 406Q818 455 781 384",
      "#ffa98d",
    ],
    [
      394,
      "M990 394Q1035 350 1126 380L1108 427L1083 439L997 430Z",
      "M1000 409Q1068 441 1123 389Q1080 459 1000 409",
      "#ffac91",
    ],
  ],
  [
    [
      969,
      "M162 969Q189 928 241 931L246 962L274 952L269 967L300 944Q327 989 303 1019L199 1021Z",
      "M174 978Q221 1033 302 1000Q227 1051 174 978",
      "#eb916d",
    ],
    [
      971,
      "M397 971Q440 896 547 935L521 995L405 999Z",
      "M405 984Q493 1007 537 945Q498 1019 405 984",
      "#f8a078",
    ],
  ],
  [
    [
      965,
      "M782 965Q839 945 926 977L923 1014L809 1019Z",
      "M788 971Q843 1028 920 994Q834 1048 788 971",
      "#faae8c",
    ],
    [
      974,
      "M996 974Q1059 946 1138 955L1114 1011L999 1012Z",
      "M1002 992Q1089 1019 1132 962Q1099 1036 1002 992",
      "#fbb793",
    ],
  ],
];

export function blink(ctx, index) {
  const [left, top, w, h] = heads[index];
  ctx.scale(ctx.canvas.width / w, ctx.canvas.height / h);
  ctx.translate(-left, -top);
  for (const [y, skin, lash, light] of lids[index]) {
    const lid = new Path2D(skin);
    const tone = ctx.createLinearGradient(0, y - 30, 0, y + 46);
    tone.addColorStop(0, "#b36150");
    tone.addColorStop(0.64, light);
    tone.addColorStop(1, "#f29a80");
    ctx.fillStyle = tone;
    ctx.fill(lid);
    ctx.fillStyle = "#3a1720";
    ctx.fill(new Path2D(lash));
  }
}
