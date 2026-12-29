// Portraits use a common neck anchor at (72, 125). All artwork is local.
const ink = "#211a2b";
const brows = [
  "M29 70Q39 59 61 66L64 70Q48 67 29 73Z",
  "M28 65Q41 59 58 65L60 68Q41 64 28 68Z",
  "M30 70Q42 66 59 73L58 76Q41 70 30 73Z",
  "M28 64Q41 58 59 66L57 70Q38 64 28 68Z",
];
const mouths = [
  // Crooked, closed smile, with a little stubble.
  `<path d="M58 109Q75 117 87 106" stroke="#753938" stroke-width="2.8" fill="none"/>
   <path d="M65 114Q72 117 80 113" stroke="#f89376" stroke-width="2.4" fill="none"/>
   <path d="M52 106Q57 100 69 103Q59 103 52 106M75 103Q86 99 91 106Q83 103 75 103Z" fill="#603a37" opacity=".65" stroke-width="1" stroke="#734d42"/>
   <path d="M51 109l1 3m42-8-2 4m-25 12v1m5-2v2m5-2v1" fill="none" stroke="#ad6756" stroke-width="1.7"/>`,
  `<path d="M59 109Q68 105 76 109" fill="none" stroke="#773e40" stroke-width="2.7"/>
   <path d="M63 112Q68 114 72 112" stroke="#ef8c7e" stroke-width="2.4"/>`,
  `<path d="M72 103C63 99 53 102 49 109Q60 105 67 107L72 105Q85 108 95 108C89 102 83 100 72 103Z" fill="#49302e" stroke="#40252a" stroke-width="1.3"/>
   <path d="M51 118Q62 125 68 119L72 117L77 119Q84 124 94 117Q78 133 63 126Z" fill="#422c2c" stroke="none"/>
   <path d="M64 110Q71 113 81 109" fill="none" stroke="#6c3032" stroke-width="2.4"/>
   <path d="M54 116l-1-2m5 4-1-3m33 1 1-2m-18 8v2" stroke="#805249" stroke-width="1.5"/>`,
  `<path fill="#fff8ea" d="M56 106Q73 111 89 103Q75 118 56 106Z" stroke="#733d3d" stroke-width="2.4"/>
  <path d="M88 102l3 2" stroke="#ad6558" stroke-width="1.6"/>`,
];
function eye(i, side) {
  const x = side === 1 ? 45 : 99;
  const look = [0, -4, 0, 2][i];
  return `<g transform="translate(${x} 85)"><g class="eyelids wink${i}">
    <ellipse rx="14" ry="11.3" fill="#fff8ed" stroke="none"/>
    <g transform="translate(${look} 0)">
      <ellipse rx="9.5" ry="12" fill="url(#iris)" stroke-width="1.6"/>
      <ellipse cy="-2" rx="6" ry="8" fill="#291b27" stroke="none"/>
      <path d="M-5 7Q0 11 5 7" stroke="#ffbd6f" stroke-width="1.6" fill="none"/>
      <circle cx="-3.5" cy="-4" r="3.3" fill="#fff" stroke="none"/>
      <circle cx="4" cy="3" r="1.6" fill="#fff5c8" stroke="none"/>
    </g>
    <g transform="scale(${side} 1)">
      ${i !== 1 ? `<path d="M-16 -15H16V${i === 0 ? -3 : -2}Q-3 -9 -16 -4Z" fill="var(--skin)" stroke="none"/>` : ""}
      <path d="${i === 1 ? "M-16 -3Q-8 -17 13 -8" : "M-16 -6Q-9 -9 13 -4"}" fill="none" stroke-width="3.8"/>
      <path d="M-12 6Q-9 10 -6 10" fill="none" stroke="#663938" stroke-width="1.6"/>
    </g>
  </g></g>`;
}

const hair = [
  // Swept fringe, graphite cap with a stitched brim and a thorn crest.
  `<path fill="url(#blackHair)" d="M16 84C12 69 4 55 21 37L113 30Q138 45 126 87L114 61L116 73L103 56L76 49L81 55L58 50Q46 54 35 64L40 53Q23 59 20 81Z"/>
  <path fill="#766266" stroke="none" d="M30 58Q56 36 97 45L71 45L74 48Q48 46 30 58Z"/>
  <g transform="rotate(-6 72 48)">
    <path d="M14 59Q8 8 67 7Q128 2 132 58Z" fill="url(#cap)"/>
    <ellipse cx="70" cy="7" rx="8" ry="3" fill="#9297ae" stroke-width="2.6"/>
    <path d="M68 10Q43 17 43 41M80 10Q103 15 106 40" fill="none" stroke="#8389a4" stroke-width="2"/>
    <path d="M24 31Q40 9 64 13Q37 18 24 31" fill="#f7f9ff" stroke="none"/>
    <path d="M62 21L71 26L78 14L83 26L94 19L87 34H67Z" fill="#ffc853" stroke-width="2.7"/>
    <path fill="#878daa" d="M12 56C39 30 106 21 143 51C151 59 132 63 118 58Q64 38 16 63Z"/>
    <path fill="#48465f" stroke-width="2.4" d="M14 61Q60 30 135 57C125 62 120 65 108 62Q65 43 14 64Z"/>
    <path stroke="#e0e5fe" stroke-dasharray="3 4" stroke-width="1.6" fill="none" d="M31 49Q88 22 136 50"/>
  </g>`,
  // Slick centre part, with cool bands of reflected light.
  `<path fill="url(#blackHair)" d="M14 86L9 67Q-3 25 30 22Q40 3 77 10Q114 6 130 36Q142 54 127 87L120 77C113 54 110 39 78 31Q68 46 48 46L56 43Q29 45 23 71L21 85Z"/>
  <path fill="#141321" stroke="none" d="M17 73Q21 40 53 38Q65 37 77 25Q72 42 44 47L49 44Q26 46 21 76ZM79 28Q120 35 124 74Q115 48 105 46Q92 33 79 33Z"/>
  <path fill="#50495e" stroke="none" d="M18 47Q17 27 46 24L39 29Q61 18 76 18Q54 27 43 32L46 28Q27 32 18 47M88 18Q116 20 127 48L119 42L120 50L109 35L112 36Q106 25 88 18"/>
  <path d="M20 37Q26 27 37 26M54 23L65 18M89 22Q106 25 110 34M116 38L121 45M79 16L77 28" fill="none" stroke="#a29cad" stroke-width="2.3"/>
  <path fill="none" d="M69 26Q61 35 44 36M85 28Q111 38 113 54" stroke="#423948" stroke-width="1.8"/>`,
  // Long asymmetric bangs, a loose strand across the brow.
  `<path fill="url(#walnut)" d="M13 97Q-1 76 8 53L3 58Q3 33 28 25L20 22Q30 10 51 14Q77 -3 102 15Q116 12 126 22L118 23Q146 40 138 73L134 66Q136 83 122 93L119 72Q103 77 86 72L99 67C81 70 52 68 33 55Q15 58 18 92Z"/>
  <g fill="#2c1c23" stroke="none"><path d="M13 82Q8 50 37 38Q31 45 28 53L47 37L36 55Q22 64 18 86M42 48Q66 63 109 43L101 52L124 39Q120 51 91 63L103 67Q57 66 42 48"/>
  <path d="M126 45Q128 65 101 71L114 68L111 73L124 70L125 83L132 65Z"/></g>
  <path fill="#76534b" stroke="none" d="M14 46Q23 27 54 23L46 30Q74 11 103 23L90 23L94 28Q66 22 42 39L46 32Q28 34 14 46M59 46Q86 47 115 29Q107 43 91 46L97 42Q82 50 59 46M123 30L134 45L126 42Z"/>
  <path d="M26 35L35 31M61 27Q72 22 84 23M83 43L98 38M117 35L113 41" stroke="#b38870" fill="none" stroke-width="2.2"/>
  <path d="M33 52C55 78 102 97 121 67C101 85 65 74 39 49" fill="#403032" stroke-width="1.8"/>
  <path d="M48 46Q55 55 81 55M31 62Q39 56 45 40M106 19Q117 11 126 12" stroke-width="2.6" fill="none"/>`,
  // Tight taper, lifted front and swept back sides.
  `<path fill="#3f3940" d="M16 89Q-4 56 18 38L125 45Q137 66 123 87L118 71L107 54Q69 43 39 52L25 63L23 88Z"/>
  <path fill="url(#blackHair)" d="M14 61Q-1 43 16 28L7 29Q15 17 42 19L34 12Q46 5 74 12C101 4 117 19 126 27L139 22Q136 38 119 41L131 43L118 52Q103 58 85 48L92 47Q70 40 37 52L30 58L28 48Z"/>
  <path fill="#494958" stroke="none" d="M17 37Q34 23 59 26L54 22Q80 13 111 30Q117 32 125 30Q120 39 107 36L112 40Q91 38 76 30L79 36Q52 26 17 37"/>
  <path d="M26 31L37 28M69 23Q81 22 90 26M103 33L112 35" fill="none" stroke="#9295a9" stroke-width="2.1"/>
  <path d="M13 54L21 49M14 61L22 56" stroke="#9a8380" stroke-width="1.7"/>`,
];
function glasses(i) {
  if (i !== 1 && i !== 3) return "";
  const shades = i === 3;
  return `<g stroke="#181826" stroke-width="${shades ? 4.7 : 4.1}">
    <path d="M10 77L20 80M63 81Q72 75 81 81M125 80L134 77" fill="none"/>
    ${[1, -1]
      .map(
        (d) => `<g transform="translate(${d === 1 ? 0 : 144} 0) scale(${d} 1)">
      <path fill="${shades ? "url(#shades)" : "#afdcff22"}" d="M18 73Q39 68 64 74Q68 75 65 87Q63 101 46 101Q23 102 21 91Z"/>
      <path d="${shades ? "M25 83L34 75M31 91L47 75" : "M25 80L31 75M29 86L38 76"}" stroke="${shades ? "#92bdd4" : "#fff"}" opacity=".83" stroke-width="${shades ? 4 : 2.5}"/>
      <path d="M25 77h1" stroke="white" stroke-width="2"/>
    </g>`,
      )
      .join("")}
  </g>`;
}

function portrait(i) {
  return `<g id="portrait-${i}" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.6">
    <path fill="var(--shade)" d="M22 82C4 66 0 96 24 100M122 82C140 66 144 96 120 100"/>
    <path fill="var(--skin)" d="M18 73C18 34 44 25 72 25S126 39 126 73L124 93C119 116 93 129 72 129S25 116 20 93Z"/>
    <path fill="var(--shade)" stroke="none" d="M20 77Q21 39 49 40H99L123 59L124 82L116 62Q94 59 72 49L83 57L50 50L30 63L24 82Q21 109 62 123Q88 131 118 103Q106 123 80 127Q59 130 37 114Q18 102 20 77Z"/>
    <path fill="#ffeeda" opacity=".34" stroke="none" d="M38 57Q41 53 50 54L46 57Z"/>
    <g transform="translate(${[0, -2, 0, 2][i]} 0)">
      ${eye(i, 1)}${eye(i, -1)}
      <g stroke-width="1.3" fill="#38232a">${[1, -1].map((d) => `<path d="${brows[i]}" transform="translate(${d === 1 ? 0 : 144} 0) scale(${d} 1)"/>`).join("")}</g>
      <g stroke="none">
        <ellipse fill="#f88178" opacity=".52" cx="38" cy="100" rx="9" ry="4"/>
        <ellipse fill="#f88178" opacity=".52" cx="106" cy="100" rx="9" ry="4"/>
        <path d="M71 94Q65 102 75 99" fill="var(--shade)"/>
        <circle fill="#fff4e9" cx="72" cy="95" r="1.55"/>
      </g>
      ${mouths[i]}
    </g>
    ${hair[i]}${glasses(i)}
    ${i === 3 ? '<circle cx="15" cy="97" r="3.5" fill="#ffd063" stroke-width="1.9"/>' : ""}
  </g>`;
}
export function gradients() {
  return `<linearGradient id="blackHair" x2="0" y2="1">
  <stop stop-color="#393241"/><stop offset=".47" stop-color="#292632"/><stop offset="1" stop-color="#17141f"/></linearGradient>
  <linearGradient id="walnut" x2=".33" y2="1">
  <stop stop-color="#593b32"/><stop offset=".64" stop-color="#39272a"/><stop offset="1" stop-color="#201924"/></linearGradient>
  <linearGradient id="cap" x2="0" y2="1"><stop stop-color="#d0d5e6"/><stop offset=".6" stop-color="#a1abc7"/><stop offset="1" stop-color="#7983a3"/></linearGradient>
  <linearGradient id="iris" x2="0" y2="1"><stop stop-color="#221620"/><stop offset=".6" stop-color="#63342b"/><stop offset="1" stop-color="#bd7034"/></linearGradient>
  <linearGradient id="shades" x2=".35" y2="1"><stop stop-color="#545270"/><stop offset=".5" stop-color="#202431"/><stop offset="1" stop-color="#111121"/></linearGradient>`;
}
export const portraits = [0, 1, 2, 3].map(portrait).join("");
