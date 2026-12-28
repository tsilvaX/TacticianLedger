import { squad } from "./stats.js";

// The four residents keep their identities even if a player is removed or re-added.
const residents = [
  {
    name: "Bramble",
    color: "#ffbd56",
    coat: "#ffac46",
    shadow: "#e6743e",
    bib: "#ffefd3",
    scarf: "#51d9bc",
  },
  {
    name: "Bonbon",
    color: "#ffa8cb",
    coat: "#ffa1bd",
    shadow: "#df6c94",
    bib: "#fff1ee",
    scarf: "#a996ff",
  },
  {
    name: "Miso",
    color: "#bbafff",
    coat: "#8b80db",
    shadow: "#6251a9",
    bib: "#ebe3ff",
    scarf: "#ffbe55",
  },
  {
    name: "Sprout",
    color: "#82e6c2",
    coat: "#8ee597",
    shadow: "#4fb889",
    bib: "#edffc3",
    scarf: "#ff985d",
  },
];
export function resident(id) {
  const key = id.toLowerCase();
  const slot = squad.findIndex((x) => x.toLowerCase() === key);
  const index =
    slot < 0
      ? [...key].reduce((v, c) => (v * 31 + c.codePointAt(0)) % 4, 0)
      : slot;
  return { ...residents[index], index };
}

const extras = [
  // Bramble's spines
  '<path fill="#d65e37" d="M21 83Q7 77 5 65L14 62Q3 47 9 35L21 39L20 18L38 26L49 7L61 25L81 13L79 37L93 33L86 56L96 63L78 85Z"/><path fill="#ff964c" d="M27 41L17 28L36 31L34 15L50 25L63 11L65 33L83 29L75 48Z"/>',
  // Bonbon's ears
  '<g class="ears"><path fill="#ffa1bd" d="M26 43C-2 4 29 -12 39 18L44 37M59 35C60 -6 97 0 89 23Q85 36 70 42Z"/><path fill="#d76088" stroke="none" d="M29 33Q16 8 29 16Q35 21 36 35M67 32Q72 10 80 17Q83 22 73 32Z"/></g>',
  // Miso's tail and ears
  '<path fill="#8b80db" d="M64 87Q89 83 83 67C81 58 91 54 95 64Q106 90 66 94Z"/><path fill="#8b80db" d="M15 53L12 16Q12 11 18 13L45 31L55 30L81 13Q88 10 87 19L84 54Z"/><path fill="#f998bb" stroke="none" d="M20 38L19 22L35 33M80 38L81 22L65 33"/>',
  // Sprout's leaf and round brows
  '<g class="ears"><path d="M50 38Q53 20 61 12" fill="none"/><path fill="#4bb086" d="M52 25Q52 7 78 7Q75 25 52 25Z"/><path fill="#b2e774" d="M52 24Q47 6 28 10Q34 28 52 24Z"/></g><g fill="#8ee597"><circle cx="27" cy="35" r="15"/><circle cx="73" cy="35" r="15"/></g>',
];
const hats = [
  '<path fill="#ffd65c" d="M34 33L33 23L45 26L54 17L55 30L65 34L51 38Z"/>',
  '<path fill="none" stroke="#3b2c6a" stroke-width="6" d="M12 51C10 18 88 16 88 51"/><g fill="#a694f7"><rect x="7" y="44" rx="6" width="13" height="23"/><rect x="80" y="44" rx="6" width="13" height="23"/></g><path stroke="white" d="M84 51v7"/>',
  '<path fill="#ffdf70" d="M69 31L73 23L76 31L85 32L78 38L80 45L72 41L66 45L67 37L61 33Z" stroke-width="2"/><path d="M26 29l5 7m5-10 4 7" stroke="#484077" stroke-width="4"/>',
  '<path d="M31 28l-4 1m42-1 4 1" stroke="#307d65" stroke-width="4"/>',
];
const mouths = [
  '<path fill="#302232" d="M46 58Q50 56 54 58L50 61Z"/><path d="M50 61Q52 66 57 62M50 61Q48 66 43 62" fill="none" stroke-width="2"/>',
  '<path fill="#d76a87" d="M43 59Q51 73 57 59Q49 62 43 59Z" stroke-width="2"/>',
  '<path d="M41 59Q46 66 50 59Q54 66 59 59M17 56L8 54M18 61L10 63M82 56L91 54M82 61L90 63" stroke-width="2" fill="none"/>',
  '<path fill="none" d="M41 58Q50 65 59 58"/><path d="M48 52h.2m4 0h.2" stroke="#47714c" stroke-width="2"/>',
];
export function mascot(id) {
  const { index: i, coat, shadow, bib, scarf } = resident(id);
  const eyes = i === 3 ? [28, 72] : [34, 66];
  return `<svg class="mascot m${i}" viewBox="0 0 100 100" aria-hidden="true" style="--delay:${i * -0.77}s">
    <g stroke="#20192e" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">
      <g fill="${shadow}"><ellipse cx="34" cy="91" rx="12" ry="6"/><ellipse cx="66" cy="91" rx="12" ry="6"/></g>
      <g class="idle">
        ${extras[i]}
        <path fill="${coat}" d="M23 75C24 56 76 56 77 75Q85 95 50 94Q15 95 23 75Z"/>
        <ellipse fill="${bib}" stroke="none" cx="50" cy="83" rx="17" ry="10"/>
        <path fill="${scarf}" d="M58 78L76 70L87 83L76 82L74 89Z"/>
        <path fill="${scarf}" d="M23 66Q46 73 77 66L74 76Q51 86 26 76Z"/>
        <path fill="#ffdf74" stroke-width="2" d="M45 79L50 74L55 79L50 85Z"/>
        <path fill="${coat}" d="M20 72Q30 68 38 80Q42 90 28 87Q13 85 20 72Z"/>
        <path fill="${coat}" class="paw" d="M80 72Q70 68 62 80Q58 90 72 87Q87 85 80 72Z"/>
        <g class="nod">
          <path fill="${coat}" d="M14 51C15 18 84 16 86 51Q95 75 50 75Q5 75 14 51Z"/>
          <path fill="${shadow}" stroke="none" d="M15 55Q21 69 51 69Q80 69 85 55Q86 73 50 73Q13 73 15 55Z"/>
          <path fill="${bib}" stroke="none" d="${i === 3 ? "M21 60Q50 42 79 60Q78 73 50 73Q23 73 21 60Z" : "M21 56Q28 34 50 47Q75 34 79 56Q82 73 50 73Q18 73 21 56Z"}"/>
          ${hats[i]}
          <g stroke="none">${eyes.map((x) => `<g class="blink"><ellipse fill="#241c31" cx="${x}" cy="${i === 3 ? 41 : 51}" rx="4.6" ry="6.1"/><circle fill="white" r="1.65" cx="${x - 1}" cy="${i === 3 ? 39 : 49}"/></g>`).join("")}
          <ellipse fill="#ff8295" cx="27" cy="59" rx="5.4" ry="2.5"/><ellipse fill="#ff8295" cx="73" cy="59" rx="5.4" ry="2.5"/></g>
          ${mouths[i]}
        </g>
      </g>
    </g></svg>`;
}
