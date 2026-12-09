// Box icons (SVG). Pure functions: the same input always gives the same image, no randomness.
// Creature art lives in web/public/art/base (illustrations) and is composed with each box's look in variantArt.js.

export const RANK_ORDER = ['e', 'd', 'c', 'b', 'a', 's', 'ss', 'sss'];
export const rankLevel = (rankId) => Math.max(0, RANK_ORDER.indexOf(rankId));

/** Box of a rank. `open` = lid lifted (display only; what is inside is exactly the chosen species). */
export function boxSvg(rank, open = false) {
  const L = rankLevel(rank.id);
  const c = rank.color;
  const id = `bx-${rank.id}`;
  const rainbow = rank.id === 'sss';
  const trim = rainbow ? `url(#${id}-rb)` : '#ffe08a';
  const glowOpacity = (0.16 + L * 0.05).toFixed(2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="${rank.name}">
<defs>
<linearGradient id="${id}-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".55"/></linearGradient>
<linearGradient id="${id}-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
<linearGradient id="${id}-rb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5f6d"/><stop offset=".25" stop-color="#ffc371"/><stop offset=".5" stop-color="#f5e642"/><stop offset=".75" stop-color="#3ddc97"/><stop offset="1" stop-color="#5ad1ff"/></linearGradient>
<radialGradient id="${id}-g" cx="50%" cy="55%" r="50%"><stop offset="0" stop-color="${rainbow ? '#ffe08a' : c}" stop-opacity="${glowOpacity}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="100" cy="105" r="92" fill="url(#${id}-g)"/>
<ellipse cx="100" cy="180" rx="66" ry="8" fill="#000" opacity=".4"/>
<rect x="40" y="95" width="120" height="82" rx="9" fill="url(#${id}-b)"/><rect x="40" y="95" width="120" height="82" rx="9" fill="url(#${id}-d)"/>
<rect x="40" y="95" width="120" height="82" rx="9" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.5"/>
<rect x="92" y="95" width="16" height="82" fill="${trim}" opacity=".95"/>
${open ? `<g opacity=".9"><ellipse cx="100" cy="92" rx="46" ry="16" fill="#fff" opacity=".35"/><path d="M62 92 L40 12 L160 12 L138 92Z" fill="#fff" opacity=".12"/></g>` : ''}
<g style="transform-origin:40px 95px;transform:${open ? 'rotate(-58deg) translate(-8px,-8px)' : 'none'};transition:transform .7s">
<rect x="33" y="68" width="134" height="32" rx="9" fill="url(#${id}-b)"/><rect x="33" y="68" width="134" height="32" rx="9" fill="#fff" opacity=".12"/>
<rect x="33" y="68" width="134" height="32" rx="9" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.5"/>
<rect x="92" y="68" width="16" height="32" fill="${trim}"/></g>
<circle cx="100" cy="122" r="12" fill="${trim}" stroke="#fff" stroke-opacity=".6" stroke-width="1.5"/>
<text x="100" y="128" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="800" font-size="${rank.letter.length > 1 ? 11 : 15}" fill="#1a0f2e">${rank.letter}</text>
${L >= 5 ? '<path d="M30 40 l3 -9 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3Z" fill="#fff" opacity=".85"/><path d="M164 50 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2Z" fill="#fff" opacity=".7"/>' : ''}
</svg>`;
}
