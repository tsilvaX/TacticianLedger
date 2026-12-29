// Each cell has its own transparent margin. Keep the pivot on the joint,
// independently of the silhouette (especially the hair and the boot toe).
const heads = [
  [31, 0, 566, 584],
  [610, 14, 644, 582],
  [6, 602, 672, 614],
  [700, 601, 537, 600],
];
const coats = [
  [19, 20, 328, 281],
  [24, 328, 325, 286],
  [26, 642, 326, 280],
  [16, 943, 340, 291],
];
const sleeves = [
  [393, 52, 213, 238],
  [398, 354, 207, 246],
  [390, 658, 216, 252],
  [390, 966, 222, 246],
];
const bracers = [
  [694, 38, 170, 253],
  [691, 348, 169, 250],
  [689, 652, 171, 262],
  [689, 974, 170, 247],
];
const shoes = [
  [938, 38, 296, 248],
  [933, 339, 307, 258],
  [935, 656, 301, 252],
  [933, 963, 307, 264],
];

// Small shared pieces at the joints between the costume parts.
const leather = `<svg xmlns="http://www.w3.org/2000/svg" width="384" height="192" viewBox="0 0 96 48">
  <defs>
    <linearGradient id="suede">
      <stop stop-color="#161122"/><stop offset=".45" stop-color="#3b2b3d"/>
      <stop offset=".82" stop-color="#564055"/><stop offset="1" stop-color="#1b1425"/>
    </linearGradient>
    <radialGradient id="glove" cx=".68" cy=".25" r=".76">
      <stop stop-color="#886574"/><stop offset=".4" stop-color="#483446"/>
      <stop offset=".8" stop-color="#2a1b2b"/><stop offset="1" stop-color="#160f21"/>
    </radialGradient>
    <linearGradient id="gold-edge">
      <stop stop-color="#a65a2e"/><stop offset=".45" stop-color="#ffc170"/>
      <stop offset=".8" stop-color="#fff4cf"/><stop offset="1" stop-color="#b66638"/>
    </linearGradient>
  </defs>
  <path d="M2 9Q14-3 30 8L31 32Q27 44 3 37Z" fill="url(#suede)"/>
  <path d="M3 18Q17 25 28 18L17 25 30 28Q13 30 3 25Z" fill="#0d071a66"/>
  <path d="M35 8Q48-1 61 8L60 39H36Z" fill="url(#suede)"/>
  <path d="M37 10L49 14 60 10" stroke="url(#gold-edge)" stroke-width="2" fill="none"/>
  <g fill="url(#glove)" stroke="#2a1425" stroke-width=".9">
    <path d="M70 12Q81 6 89 13Q99 21 91 32Q84 40 71 34Q62 28 70 12Z"/>
    <path d="M71 27Q62 22 68 16Q72 12 77 20L78 24Z"/>
    <path d="M77 35L77 30M83 35L84 30M89 33L90 28" fill="none"/>
  </g>
  <path d="M70 14Q82 19 91 14" fill="none" stroke="url(#gold-edge)" stroke-width="2"/>
  <path d="M88 19Q94 20 92 26" fill="none" stroke="#ffcf99" stroke-linecap="round" opacity=".7"/>
</svg>`;

export const artwork = {
  faces: "/faces.webp",
  outfits: "/outfits.webp",
  leather: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(leather),
};

// A rectangle in the sheet and a destination relative to the joint.
// All four rigs use the same layer order in the SVG and the canvas.
function sprite(source, rect, box) {
  return { source, rect, box };
}
const thigh = sprite("leather", [0, 0, 32, 44], [-16, -12, 32, 44]);
const shin = sprite("leather", [32, 0, 32, 44], [-16, -12, 32, 44]);
const fist = sprite("leather", [64, 6, 32, 34], [-13, -8, 26, 28]);
export const order = [
  "thigh",
  "thigh",
  "shin",
  "shin",
  "boot",
  "boot",
  "torso",
  "sleeve",
  "sleeve",
  "head",
  "bracer",
  "bracer",
  "fist",
  "fist",
];

export const rigs = heads.map((head, i) => {
  const w = Math.round((132 * head[2]) / head[3]);
  return {
    thigh,
    shin,
    fist,
    head: sprite("faces", head, [-w / 2, -126, w, 132]),
    torso: sprite("outfits", coats[i], [-34, -48, 68, 58]),
    sleeve: sprite("outfits", sleeves[i], [-16, -13, 34, 41]),
    bracer: sprite("outfits", bracers[i], [-11, -7, 22, 33]),
    boot: sprite("outfits", shoes[i], [-16, -21, 44, 37]),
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
