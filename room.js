// The scene is drawn in a 760 by 408 coordinate space. Interactive objects
// sit above the illustration so they can be reached by keyboard and touch.
export function bedroom(index, { wins, messy }, rating) {
  const tier = Math.min(7, Math.floor((rating?.score ?? 0) / 400));
  const trim =
    [
      "#aea5b2",
      "#c18767",
      "#ded7ea",
      "#ffd173",
      "#99e4ec",
      "#5de2a4",
      "#88bcff",
      "#ce8af8",
    ][tier] ?? "#eee";
  const sky = ["#7a4774", "#74549b", "#504e96", "#286473"][index];
  const skyline = Array.from({ length: 12 }, (_, i) => {
    const y = 113 + ((17 * i + index * 11) % 45);
    return `<path fill="#312e5a" d="M${38 + 16 * i} ${y}h17V193h-17z"/>
      <path stroke="${i % 2 ? "#8c80d1" : "#ffd98c"}" stroke-width="4" stroke-dasharray="4 5" d="M${43 + i * 16} ${y + 7}v22m6-22v16"/>`;
  }).join("");
  const bulbs = Array.from({ length: 14 }, (_, i) => {
    const x = 10 + 57 * i,
      y = Math.round(5 + Math.sin((Math.PI * (i % 7)) / 7) * 23);
    return `<path d="M${x} ${y}v8"/><circle class="bulb" cx="${x}" cy="${y + 11}" r="5" fill="${["#ffcc78", "#ff939e", "#c3adff"][i % 3]}"/>`;
  }).join("");
  return `<svg viewBox="0 0 760 408" class="room-art" aria-hidden="true">
  <defs>
    <linearGradient id="wall" x2="0" y2="1"><stop stop-color="#302644"/><stop offset="1" stop-color="${sky}"/></linearGradient>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#31295f"/><stop offset="1" stop-color="#f694ac"/></linearGradient>
    <linearGradient id="floor" x2="0" y2="1"><stop stop-color="#463252"/><stop offset="1" stop-color="#735063"/></linearGradient>
    <radialGradient id="light"><stop stop-color="#ffd46e" stop-opacity=".65"/><stop offset="1" stop-color="#ff9660" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="760" height="408" fill="url(#wall)"/>
  ${Array.from({ length: 25 }, (_, i) => `<path d="M${i * 31} 0v292" stroke="#241c39" opacity=".18" stroke-width="4"/>`).join("")}
  <rect y="288" width="760" height="120" fill="url(#floor)"/>
  <path d="M0 288H760M0 312H760M0 344H760M0 382H760 ${Array.from({ length: 11 }, (_, i) => "M" + i * 76 + " 288l" + (i - 5) * 25 + " 120").join(" ")}" fill="none" stroke="#37273f" opacity=".6" stroke-width="3"/>
  <g stroke="#211b34" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <path fill="#332443" d="M0 275h760v15H0"/>
    <rect x="27" y="42" width="215" height="165" rx="10" fill="#76516d"/>
    <rect x="37" y="52" width="195" height="143" fill="url(#sky)"/>
    <g stroke="none"><circle cx="93" cy="96" r="36" fill="#ffd78b" opacity=".13"/>
    <path fill="#fff1b5" d="M98 72A24 24 0 1 0 117 107A25 25 0 0 1 98 72Z"/>
    ${skyline}</g>
    <path stroke="#fff1c0" stroke-width="3" d="M58 80v6m-3-3h6m110 15v10m-5-5h10m24-29h1m-39 4h1m-52 43h1"/>
    <path fill="#7e576f" d="M130 52h9v143h-9zM20 195h228v14H20z"/>
    <path fill="var(--coat)" d="M21 39H66Q66 90 39 135Q56 169 49 217L12 211Z"/>
    <path d="M29 127L45 130M27 134L42 138" stroke="#ffde8d"/>
    <path d="M188 193L184 171H219L214 193Z" fill="#fc9673"/>
    <path d="M199 170Q171 154 178 144Q197 141 202 169Q210 136 225 145Q227 161 205 169Z" fill="#68d4ac"/>
    <path d="M202 163Q185 134 201 130Q217 136 202 163Z" fill="#a6e39e"/>
    <!-- pendant wire, shelf, picture rail -->
    <path d="M0 4Q210 51 404 6Q592 49 772 5" fill="none" stroke-width="3"/>
    <g stroke-width="2">${bulbs}</g>
    <path d="M458 109H716V124H458Z" fill="#a76865"/><path d="M471 125v14l23-14m205 0v14l-21-14" fill="#543b4b"/>
    <path d="M458 109H716" stroke="#ffcd90"/>
    <path d="M280 78L350 38L422 78" fill="none"/>
    <rect x="275" y="65" rx="6" width="151" height="100" fill="#926052"/>
    <rect x="282" y="72" rx="4" width="137" height="86" fill="#3b2c47"/>
    <circle cx="350" cy="39" r="5" fill="#ffdd99"/>
    <path d="M272 175H429V184H272Z" fill="#ad7375"/>
    <!-- bed -->
    <ellipse fill="#251c37" opacity=".6" stroke="none" cx="124" cy="338" rx="150" ry="22"/>
    <rect x="-11" y="202" width="81" height="119" rx="13" fill="#975a5a"/>
    <path d="M-8 283H231V343H212V330H20V343H-8Z" fill="#995d5f"/>
    <rect x="-16" y="250" width="248" height="56" rx="15" fill="#efcde3"/>
    <path d="M19 254Q4 209 34 216L96 230Q112 239 98 258Z" fill="#fff0da"/>
    <path d="M38 242L82 249" stroke="#d8b8c3" stroke-width="6"/>
    <path d="M85 247Q99 236 214 242Q238 246 236 263L244 317Q163 327 89 315L78 270Z" fill="var(--coat)"/>
    <path fill="#211f47" opacity=".25" stroke="none" d="M79 266Q160 277 235 263L242 314Q171 326 89 315Z"/>
    <path d="M104 244L98 266L108 316" fill="none" stroke="#fff2d1" stroke-width="8"/>
    <path d="M150 276l5 10 11 2-8 8 1 11-10-5-10 5 2-11-8-8 11-2Z" fill="#fff4c8" stroke-width="2"/>
    <path d="M193 284l4-8 4 8 9 4-9 4-4 8-4-8-9-4Z" fill="#fff4c8" stroke="none"/>
    <!-- patterned rug and slippers -->
    <ellipse cx="356" cy="354" rx="147" ry="40" fill="var(--coat)"/>
    <ellipse cx="356" cy="354" rx="134" ry="32" fill="#332b50" stroke="#fff0bc" stroke-width="3"/>
    <path d="M252 349h18m-9-6v12m184-6h18m-9-6v12" stroke="var(--coat)"/>
    <g transform="rotate(-17 122 360)" fill="#fff2d7">
      <rect x="88" y="343" width="30" height="39" rx="14"/><rect x="123" y="344" width="30" height="39" rx="14"/>
      <path d="M91 362h24m11 0h24" stroke="#e5c6bd"/>
    </g>
    <!-- workstation -->
    <path d="M456 267H731V338H713V287H474V338H456Z" fill="#935863"/>
    <path d="M644 284H720V340H644Z" fill="#734857"/>
    <path d="M647 310H718M674 298H691M674 324H691" fill="none"/>
    <path fill="#bc786e" d="M434 266H745V282H434Z"/>
    <path fill="#e29a75" d="M434 266L448 246H731L745 266Z"/>
    <path fill="#332945" d="M548 251H613L598 239V228H566V239Z"/>
    <path fill="#262339" d="M510 261L516 253H613L620 261Z"/>
    <path d="M526 257H606" stroke-dasharray="3 6" stroke="#c7b7ff" stroke-width="3"/>
    <path d="M634 262q9-15 20 0Z" fill="#ffeada"/>
    <rect x="687" y="237" width="26" height="24" rx="4" fill="var(--coat)"/>
    <path d="M714 242Q731 242 717 254M696 231Q704 227 698 222" fill="none"/>
    <ellipse cx="552" cy="350" rx="53" ry="10" fill="#241930" opacity=".5" stroke="none"/>
    <path d="M523 346L547 333L578 346M548 338V308" fill="none" stroke-width="8"/>
    <rect x="509" y="299" width="81" height="16" rx="8" fill="var(--coat)"/>
    <path fill="var(--coat)" d="M518 303L507 271Q505 254 522 255H553Q563 256 563 269L566 303Z"/>
    <path stroke="${trim}" d="M520 264H549M648 310H713" stroke-width="4"/>
    ${tier >= 3 ? `<path d="M454 277H733" stroke="${trim}"/><path d="M511 279L524 300H553L563 282" stroke="${trim}" fill="none" stroke-width="3"/>` : ""}
    ${tier >= 5 ? `<path d="M506 268L494 253L496 277L515 288M564 265L577 249L575 276L565 287" fill="${trim}"/>` : ""}
    ${
      wins
        ? `<g transform="translate(473 229)" stroke-width="3">
    <path d="M-14 2Q-39-4-26 12Q-19 20-10 18M14 2Q39-4 26 12Q19 20 10 18M-5 15V26H-13V31H13V26H5V15" fill="#ed9e45"/>
    <path d="M-18-8H18Q18 17 0 20Q-18 17-18-8Z" fill="${wins >= 5 ? "#ffce44" : "#f2a567"}"/>
    <path d="M-12-4H12M-11 1Q-11 8-6 10" stroke="#fff5b5" fill="none"/>
    <path d="M0-1L2 4L7 6L2 8L0 13L-2 8L-7 6L-2 4Z" fill="#fff3ae" stroke="none"/>
    </g>`
        : ""
    }
    ${
      messy
        ? `<g stroke-width="3">
      <path d="M602 352L677 343L718 359V378L641 390L602 371Z" fill="#ce725b"/>
      <path d="M602 352L677 343L718 359L641 370Z" fill="#f6d2a2"/>
      <path d="M603 362L641 380L715 369" fill="none"/>
      <ellipse cx="660" cy="356" rx="22" ry="6" fill="#c64848" stroke="none"/>
      <g transform="translate(544 377) rotate(-57)">
       <rect x="-12" y="-20" width="24" height="39" rx="4" fill="#54939e"/>
       <ellipse cy="-19" rx="12" ry="5" fill="#ded2cc"/>
       <path d="M-10-4L10 4" stroke="#f4e5ae" stroke-width="6"/>
      </g></g>`
        : ""
    }
    <circle cx="682" cy="178" r="94" fill="url(#light)" class="glow" stroke="none"/>
    <path d="M708 244L725 207L695 177M701 245H720" stroke="#251f39" stroke-width="7" fill="none"/>
    <path d="M666 175Q689 147 706 173L710 189H664Z" fill="#ffb258"/>
    <path class="glow" d="M675 191Q687 211 699 191Z" fill="#fff1a0"/>
  </g></svg>`;
}
