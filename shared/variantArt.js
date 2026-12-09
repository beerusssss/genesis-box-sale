// Builds the card image of one NFT as a single SVG: background + aura + marking pattern (behind the creature),
// the creature (hue-shifted), and a serial badge. The website and the NFT image generator use this same function,
// so the preview on the site is exactly the picture that ends up in the wallet.
import { serialText } from './variants.js';

const S = 512;
const f = (n) => Math.round(n * 10) / 10;

/** Deterministic point list (fixed table, not random). */
const STAR_POINTS = [[70, 90], [430, 70], [120, 200], [400, 190], [60, 330], [450, 320], [150, 430], [380, 440], [250, 50], [30, 220], [480, 230], [210, 470], [320, 480], [95, 140], [415, 135], [255, 95]];

function patternSvg(id, color) {
  const c = color;
  switch (id) {
    case 'rays': {
      let d = '';
      for (let i = 0; i < 14; i++) {
        const a0 = (i / 14) * Math.PI * 2, a1 = a0 + Math.PI / 28;
        d += `<path d="M256 270 L${f(256 + 420 * Math.cos(a0))} ${f(270 + 420 * Math.sin(a0))} L${f(256 + 420 * Math.cos(a1))} ${f(270 + 420 * Math.sin(a1))}Z"/>`;
      }
      return `<g fill="${c}" opacity=".16">${d}</g>`;
    }
    case 'stars':
      return `<g fill="${c}" opacity=".85">${STAR_POINTS.map(([x, y], i) => { const r = 3 + (i % 4) * 1.6; return `<path d="M${x} ${y - r * 2}L${x + r * 0.6} ${y - r * 0.6}L${x + r * 2} ${y}L${x + r * 0.6} ${y + r * 0.6}L${x} ${y + r * 2}L${x - r * 0.6} ${y + r * 0.6}L${x - r * 2} ${y}L${x - r * 0.6} ${y - r * 0.6}Z"/>`; }).join('')}</g>`;
    case 'orbs':
      return `<g fill="${c}">${[[90, 120, 16], [420, 150, 22], [60, 300, 11], [455, 330, 14], [150, 410, 18], [370, 420, 12], [250, 70, 9], [330, 80, 13]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" opacity=".28"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${f(r * 0.35)}" opacity=".7" fill="#fff"/>`).join('')}</g>`;
    case 'runes': {
      let t = '';
      for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; const r0 = 188, r1 = i % 3 === 0 ? 168 : 178; t += `<line x1="${f(256 + r0 * Math.cos(a))}" y1="${f(270 + r0 * Math.sin(a))}" x2="${f(256 + r1 * Math.cos(a))}" y2="${f(270 + r1 * Math.sin(a))}"/>`; }
      return `<g fill="none" stroke="${c}" stroke-width="2.5" opacity=".6"><circle cx="256" cy="270" r="196"/><circle cx="256" cy="270" r="150" stroke-dasharray="4 10"/>${t}<path d="M256 90 L380 340 L132 340Z" opacity=".5"/><path d="M256 450 L132 200 L380 200Z" opacity=".5"/></g>`;
    }
    case 'waves':
      return `<g fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" opacity=".5">${[360, 395, 430, 465].map((y, i) => `<path d="M-10 ${y} q 40 -${22 - i * 3} 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0"/>`).join('')}</g>`;
    case 'chevrons':
      return `<g fill="none" stroke="${c}" stroke-width="7" stroke-linejoin="round" opacity=".42">${[0, 1, 2, 3, 4].map((i) => `<path d="M40 ${300 + i * 34} L256 ${360 + i * 34} L472 ${300 + i * 34}"/>`).join('')}</g>`;
    case 'scales': {
      let d = '';
      for (let row = 0; row < 7; row++) for (let col = 0; col < 9; col++) { const x = col * 64 + (row % 2) * 32 - 20, y = 250 + row * 30; d += `<path d="M${x} ${y} a32 32 0 0 0 64 0"/>`; }
      return `<g fill="none" stroke="${c}" stroke-width="2.4" opacity=".4">${d}</g>`;
    }
    default:
      return `<g fill="none" stroke="${c}" stroke-width="2" opacity=".35"><circle cx="256" cy="270" r="206"/><circle cx="256" cy="270" r="214" stroke-dasharray="2 12"/></g>`;
  }
}

const frameFill = (rank) =>
  rank.id === 'sss'
    ? `<linearGradient id="fr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5f6d"/><stop offset=".2" stop-color="#ffc371"/><stop offset=".4" stop-color="#f5e642"/><stop offset=".6" stop-color="#3ddc97"/><stop offset=".8" stop-color="#5ad1ff"/><stop offset="1" stop-color="#b57bff"/></linearGradient>`
    : `<linearGradient id="fr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${rank.color}"/><stop offset="1" stop-color="${rank.color}" stop-opacity=".45"/></linearGradient>`;

/**
 * @param {object} o
 * @param {object} o.variant  from variantFor()
 * @param {object} o.rank     config rank (id, letter, color)
 * @param {string} o.href     image URL or data URI of the creature cut-out
 * @param {number} [o.supply] boxes of this species (for the badge, e.g. #017)
 * @param {boolean} [o.frame] draw the rank frame + corner chip (true for the NFT image)
 * @param {string} [o.uid]    unique id suffix so several inline SVGs on one page do not clash
 */
export function variantCardSvg({ variant, rank, href, supply = 250, frame = true, badge = true, uid = '' }) {
  const u = uid || `${variant.speciesKey}-${variant.serial}`;
  const aura = variant.aura.color;
  const id = (n) => `${n}-${u}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${S} ${S}" width="100%" height="100%" role="img" aria-label="${rank.letter} creature, ${variant.pattern.name} pattern, ${variant.aura.name} aura, ${serialText(variant.serial, supply)}">
<defs>
<radialGradient id="${id('bg')}" cx="50%" cy="46%" r="75%"><stop offset="0" stop-color="${rank.color}" stop-opacity=".34"/><stop offset=".55" stop-color="#1a1236"/><stop offset="1" stop-color="#090716"/></radialGradient>
<radialGradient id="${id('au')}" cx="50%" cy="52%" r="50%"><stop offset="0" stop-color="${aura}" stop-opacity=".62"/><stop offset=".6" stop-color="${aura}" stop-opacity=".16"/><stop offset="1" stop-color="${aura}" stop-opacity="0"/></radialGradient>
<filter id="${id('hue')}" color-interpolation-filters="sRGB"><feColorMatrix type="hueRotate" values="${variant.hue}"/></filter>
${frame ? frameFill(rank).replace('id="fr"', `id="${id('fr')}"`) : ''}
</defs>
<rect width="${S}" height="${S}" fill="url(#${id('bg')})"/>
<ellipse cx="256" cy="270" rx="236" ry="236" fill="url(#${id('au')})"/>
${patternSvg(variant.pattern.id, aura)}
<ellipse cx="256" cy="452" rx="150" ry="20" fill="#000" opacity=".35"/>
<image href="${href}" xlink:href="${href}" x="28" y="22" width="456" height="456" filter="url(#${id('hue')})" preserveAspectRatio="xMidYMid meet"/>
${badge ? `<g><rect x="168" y="466" width="176" height="30" rx="15" fill="#0b0818" fill-opacity=".82" stroke="${aura}" stroke-opacity=".8"/><text x="256" y="487" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="17" font-weight="700" fill="#fff" letter-spacing="1">No. ${serialText(variant.serial, supply).slice(1)}</text></g>` : ''}
${frame ? `<rect x="5" y="5" width="${S - 10}" height="${S - 10}" rx="26" fill="none" stroke="url(#${id('fr')})" stroke-width="10"/><g><rect x="22" y="22" width="${rank.letter.length > 1 ? 64 : 46}" height="38" rx="12" fill="url(#${id('fr')})"/><text x="${22 + (rank.letter.length > 1 ? 32 : 23)}" y="49" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="800" fill="#10091f">${rank.letter}</text></g>` : ''}
</svg>`;
}
