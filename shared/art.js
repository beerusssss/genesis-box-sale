// Placeholder SVG art for the creatures: higher ranks look fancier. Pure function returning an SVG string.
// No randomness: the same input always produces the same image.

const PAL = {
  mouse: ['#9a8f86', '#d8cfc6'], rabbit: ['#8fcf8a', '#eaf7e6'], fox: ['#4f86d9', '#e6efff'], turtle: ['#b87333', '#e9c9a0'],
  wolf: ['#7d8793', '#d9dee3'], owl: ['#6d5a8a', '#e1d8ee'], tiger: ['#e08a2c', '#fbe3bd'], bear: ['#5b5f6b', '#c9ccd4'],
  lion: ['#d9622b', '#ffd9a8'], deer: ['#7a6cc9', '#e6e1fa'], dragon: ['#d9433a', '#ffc9bf'], bird: ['#ef6a2a', '#ffd9a0'],
  nine: ['#d94fa8', '#ffe0f3'], unicorn: ['#f2f2ff', '#cfd6ff'], godragon: ['#f0b62a', '#fff0b3'], phoenix: ['#ff5a36', '#ffe27a'],
};
const SPEC = {
  mouse: { ears: 'round', tail: 'thin', extras: [] },
  rabbit: { ears: 'long', tail: 'none', extras: [] },
  fox: { ears: 'point', tail: 'bushy', extras: [] },
  turtle: { ears: 'none', tail: 'none', extras: ['shell'] },
  wolf: { ears: 'point', tail: 'bushy', extras: ['fangs'] },
  owl: { ears: 'tuft', tail: 'none', extras: ['beak', 'wings'] },
  tiger: { ears: 'round', tail: 'curl', extras: ['stripes'] },
  bear: { ears: 'round', tail: 'none', extras: ['armor'] },
  lion: { ears: 'round', tail: 'curl', extras: ['mane'] },
  deer: { ears: 'point', tail: 'none', extras: ['antlers'] },
  dragon: { ears: 'none', tail: 'curl', extras: ['horns', 'wings'] },
  bird: { ears: 'none', tail: 'flame', extras: ['beak', 'wings'] },
  nine: { ears: 'point', tail: 'multi', extras: [] },
  unicorn: { ears: 'point', tail: 'bushy', extras: ['horn1', 'mane'] },
  godragon: { ears: 'none', tail: 'curl', extras: ['horns', 'wings', 'mane'] },
  phoenix: { ears: 'none', tail: 'multi', extras: ['beak', 'wings', 'crest'] },
};

export const RANK_ORDER = ['e', 'd', 'c', 'b', 'a', 's', 'ss', 'sss'];
export const rankLevel = (rankId) => Math.max(0, RANK_ORDER.indexOf(rankId));

const star = (x, y, s, c) =>
  `<path d="M${x} ${y - s}L${x + s * 0.28} ${y - s * 0.28}L${x + s} ${y}L${x + s * 0.28} ${y + s * 0.28}L${x} ${y + s}L${x - s * 0.28} ${y + s * 0.28}L${x - s} ${y}L${x - s * 0.28} ${y - s * 0.28}Z" fill="${c}"/>`;

const SPARKS = [[60, 70, 9], [340, 90, 7], [90, 330, 6], [320, 310, 10], [200, 40, 8], [48, 200, 6], [356, 210, 7], [150, 95, 5], [260, 80, 5], [110, 270, 5], [300, 260, 5], [30, 120, 4], [372, 150, 4]];

function ears(kind, c, d) {
  const e = SPEC[kind].ears;
  if (e === 'round') return `<circle cx="158" cy="115" r="22" fill="${c}"/><circle cx="242" cy="115" r="22" fill="${c}"/><circle cx="158" cy="115" r="11" fill="${d}"/><circle cx="242" cy="115" r="11" fill="${d}"/>`;
  if (e === 'long') return `<ellipse cx="170" cy="70" rx="15" ry="50" fill="${c}"/><ellipse cx="230" cy="70" rx="15" ry="50" fill="${c}"/><ellipse cx="170" cy="72" rx="7" ry="34" fill="${d}"/><ellipse cx="230" cy="72" rx="7" ry="34" fill="${d}"/>`;
  if (e === 'point') return `<path d="M150 135L158 78L190 118Z" fill="${c}"/><path d="M250 135L242 78L210 118Z" fill="${c}"/><path d="M159 122L162 94L178 118Z" fill="${d}"/><path d="M241 122L238 94L222 118Z" fill="${d}"/>`;
  if (e === 'tuft') return `<path d="M150 130L140 82L184 112Z" fill="${c}"/><path d="M250 130L260 82L216 112Z" fill="${c}"/>`;
  return '';
}
function tail(kind, c, d) {
  const t = SPEC[kind].tail;
  if (t === 'thin') return `<path d="M270 270C330 270 340 220 320 200" stroke="${c}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
  if (t === 'bushy') return `<path d="M265 285C340 290 360 220 330 190C320 230 290 245 262 250Z" fill="${c}"/><path d="M330 190C345 215 340 245 322 262C336 240 334 214 330 190Z" fill="${d}"/>`;
  if (t === 'curl') return `<path d="M268 280C340 290 360 230 330 205C320 235 300 250 266 252" stroke="${c}" stroke-width="16" fill="none" stroke-linecap="round"/>`;
  if (t === 'flame') return `<path d="M262 280C320 300 370 270 360 200C335 240 300 245 262 250Z" fill="${c}"/><path d="M270 276C315 288 345 270 350 232C330 255 305 258 270 262Z" fill="${d}"/>`;
  if (t === 'multi') {
    let s = '';
    for (let i = 0; i < 5; i++) {
      const a = -40 + i * 28;
      s += `<g transform="rotate(${a} 270 270)"><path d="M270 270C330 262 360 230 350 190C330 225 300 240 268 252Z" fill="${i % 2 ? d : c}" opacity="0.92"/></g>`;
    }
    return s;
  }
  return '';
}
function extrasBack(kind, c, d, accent) {
  let s = '';
  const ex = SPEC[kind].extras;
  if (ex.includes('wings')) s += `<path d="M150 210C80 160 40 190 30 240C70 235 100 250 150 260Z" fill="${accent}" opacity="0.9"/><path d="M250 210C320 160 360 190 370 240C330 235 300 250 250 260Z" fill="${accent}" opacity="0.9"/>`;
  if (ex.includes('mane')) s += `<circle cx="200" cy="165" r="78" fill="${accent}"/>`;
  return s;
}
function extrasFront(kind, c, d, accent) {
  let s = '';
  const ex = SPEC[kind].extras;
  if (ex.includes('shell')) s += `<ellipse cx="200" cy="245" rx="78" ry="52" fill="${accent}" stroke="${d}" stroke-width="4"/><path d="M200 195V297M150 215L250 275M250 215L150 275" stroke="${d}" stroke-width="3" opacity="0.6"/>`;
  if (ex.includes('stripes')) s += `<g stroke="#2a1a0a" stroke-width="7" stroke-linecap="round"><path d="M165 118L178 140M235 118L222 140M200 105V128M130 230L160 240M270 230L240 240"/></g>`;
  if (ex.includes('armor')) s += `<path d="M135 230H265L250 285H150Z" fill="${accent}" stroke="${d}" stroke-width="4"/><path d="M200 230V285" stroke="${d}" stroke-width="3"/>`;
  if (ex.includes('antlers')) s += `<path d="M168 112L150 62M150 62L130 50M150 62L158 40M232 112L250 62M250 62L270 50M250 62L242 40" stroke="${accent}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  if (ex.includes('horns')) s += `<path d="M160 118L138 70L180 105ZM240 118L262 70L220 105Z" fill="${accent}"/>`;
  if (ex.includes('horn1')) s += `<path d="M200 106L190 40L210 40Z" fill="#ffd54a" stroke="#e0a800" stroke-width="2"/>`;
  if (ex.includes('crest')) s += `<path d="M200 106L185 62L200 80L215 62Z" fill="#ffd54a"/>`;
  if (ex.includes('beak')) s += `<path d="M186 172L214 172L200 196Z" fill="#ffb300"/>`;
  if (ex.includes('fangs')) s += `<path d="M186 188L191 202L196 188ZM204 188L209 202L214 188Z" fill="#fff"/>`;
  return s;
}

/** 400×400 art for one (rank, species). */
export function creatureSvg(rank, sp) {
  const L = rankLevel(rank.id);
  const [c, d] = PAL[sp.kind] || PAL.mouse;
  const accent = rank.color;
  const g = `g-${rank.id}-${sp.id}`;
  const eyes = `<circle cx="178" cy="160" r="9" fill="#fff"/><circle cx="222" cy="160" r="9" fill="#fff"/><circle cx="180" cy="162" r="5" fill="#1a1a2a"/><circle cx="224" cy="162" r="5" fill="#1a1a2a"/><circle cx="182" cy="160" r="1.8" fill="#fff"/><circle cx="226" cy="160" r="1.8" fill="#fff"/>`;
  const nose = SPEC[sp.kind].extras.includes('beak') ? '' : `<ellipse cx="200" cy="180" rx="7" ry="5" fill="#2a1a2a"/><path d="M192 190Q200 197 208 190" stroke="#2a1a2a" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400" role="img" aria-label="${sp.name} – rank ${rank.letter}">`;
  s += `<defs><radialGradient id="${g}-bg" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="${L >= 2 ? accent : '#2b3140'}" stop-opacity="${L >= 2 ? 0.45 : 1}"/><stop offset="1" stop-color="#10131c"/></radialGradient>`;
  s += `<linearGradient id="${g}-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${L >= 3 ? accent : c}" stop-opacity="${L >= 3 ? 0.55 : 1}"/></linearGradient>`;
  s += `<linearGradient id="${g}-rb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5f6d"/><stop offset=".25" stop-color="#ffd54a"/><stop offset=".5" stop-color="#4be3a0"/><stop offset=".75" stop-color="#4aa3ff"/><stop offset="1" stop-color="#c04bff"/></linearGradient></defs>`;
  s += `<rect width="400" height="400" fill="url(#${g}-bg)"/>`;
  if (L >= 6) {
    s += `<g opacity="${L === 7 ? 0.35 : 0.2}" fill="${L === 7 ? '#ffe27a' : accent}">`;
    for (let i = 0; i < 12; i++) s += `<path transform="rotate(${i * 30} 200 210)" d="M200 210L188 -20L212 -20Z"/>`;
    s += `</g>`;
  }
  if (L >= 5) s += `<circle cx="200" cy="215" r="150" fill="none" stroke="${accent}" stroke-width="3" opacity="0.6"/><circle cx="200" cy="215" r="170" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.4" stroke-dasharray="6 8"/>`;
  if (L >= 2) s += `<circle cx="200" cy="215" r="120" fill="${accent}" opacity="0.18"/>`;
  if (L >= 4) { const n = L === 7 ? 13 : L === 6 ? 9 : L === 5 ? 6 : 3; for (let i = 0; i < n; i++) s += star(SPARKS[i][0], SPARKS[i][1], SPARKS[i][2], L === 7 ? '#fff3b0' : '#fff'); }
  if (L >= 3) s += `<ellipse cx="200" cy="318" rx="110" ry="18" fill="${accent}" opacity="0.5"/>`;
  s += extrasBack(sp.kind, c, d, accent);
  s += tail(sp.kind, c, d);
  s += `<ellipse cx="200" cy="255" rx="78" ry="62" fill="url(#${g}-body)"/><ellipse cx="200" cy="268" rx="46" ry="38" fill="${d}" opacity="0.85"/>`;
  s += `<rect x="150" y="290" width="26" height="28" rx="12" fill="${c}"/><rect x="224" y="290" width="26" height="28" rx="12" fill="${c}"/>`;
  s += extrasFront(sp.kind, c, d, accent).replace(/^(.*)$/s, (m) => (SPEC[sp.kind].extras.some((x) => ['shell', 'armor'].includes(x)) ? m : ''));
  s += ears(sp.kind, c, d);
  s += `<circle cx="200" cy="160" r="56" fill="url(#${g}-body)"/><ellipse cx="200" cy="178" rx="30" ry="22" fill="${d}" opacity="0.8"/>`;
  s += extrasFront(sp.kind, c, d, accent).replace(/^(.*)$/s, (m) => (SPEC[sp.kind].extras.some((x) => ['shell', 'armor'].includes(x)) ? '' : m));
  s += eyes + nose;
  if (L >= 6) s += `<path d="M168 92L176 64L188 82L200 56L212 82L224 64L232 92Z" fill="#ffd54a" stroke="#c78f00" stroke-width="2"/>`;
  if (L === 7) s += `<ellipse cx="200" cy="50" rx="60" ry="12" fill="none" stroke="#fff3b0" stroke-width="5"/>`;
  // khung
  if (L === 7) s += `<rect x="5" y="5" width="390" height="390" rx="16" fill="none" stroke="url(#${g}-rb)" stroke-width="10"/>`;
  else if (L >= 1) s += `<rect x="6" y="6" width="388" height="388" rx="16" fill="none" stroke="${accent}" stroke-width="${L >= 4 ? 7 : 3}"/>`;
  if (L >= 4 && L < 7) s += `<rect x="16" y="16" width="368" height="368" rx="10" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.6"/>`;
  s += `<rect x="18" y="18" width="${rank.letter.length * 22 + 26}" height="38" rx="10" fill="${accent}"/><text x="${18 + (rank.letter.length * 22 + 26) / 2}" y="46" text-anchor="middle" font-family="Noto Sans, DejaVu Sans, sans-serif" font-weight="800" font-size="26" fill="${L >= 7 || L === 4 ? '#222' : '#fff'}">${rank.letter}</text>`;
  s += `<text x="200" y="372" text-anchor="middle" font-family="Noto Sans, DejaVu Sans, sans-serif" font-weight="700" font-size="24" fill="#fff">${sp.name}</text>`;
  s += `</svg>`;
  return s;
}

/** Box (closed) of a rank. `open` = lid open (display only; inside is exactly the chosen species). */
export function boxSvg(rank, open = false) {
  const L = rankLevel(rank.id);
  const c = rank.color;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="${rank.name}">
<ellipse cx="100" cy="182" rx="70" ry="9" fill="#000" opacity=".35"/>
<rect x="40" y="95" width="120" height="80" rx="8" fill="${c}"/><rect x="40" y="95" width="120" height="80" rx="8" fill="#000" opacity=".18"/>
<rect x="92" y="95" width="16" height="80" fill="#ffd54a" opacity=".9"/>
<g style="transform-origin:40px 95px;transform:${open ? 'rotate(-62deg) translate(-6px,-6px)' : 'none'};transition:transform .7s">
<rect x="34" y="70" width="132" height="30" rx="8" fill="${c}"/><rect x="92" y="70" width="16" height="30" fill="#ffd54a"/></g>
${L >= 5 ? '<circle cx="100" cy="110" r="70" fill="' + c + '" opacity=".15"/>' : ''}
<text x="100" y="150" text-anchor="middle" font-family="Noto Sans, DejaVu Sans, sans-serif" font-weight="800" font-size="30" fill="#fff" opacity=".95">${rank.letter}</text></svg>`;
}
