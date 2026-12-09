// Cosmetic variants. EVERY NFT gets its own look, derived by a fixed formula from (species, box number).
// There is no chance involved: the same input always gives the same look, anyone can compute it before buying,
// and the formula is a bijection, so no two boxes of the same species can ever look the same.
// Variants are purely visual. They carry no rarity, no stat change and no value difference.

/** Hue shifts applied to the creature art (degrees). */
export const HUES = [-33, -27, -21, -15, -9, -3, 3, 9, 15, 21, 27, 33];
/** Background markings drawn behind the creature. */
export const PATTERNS = [
  { id: 'plain', name: 'Plain' },
  { id: 'rays', name: 'Sunburst' },
  { id: 'stars', name: 'Starfield' },
  { id: 'orbs', name: 'Floating orbs' },
  { id: 'runes', name: 'Rune circle' },
  { id: 'waves', name: 'Ribbon waves' },
  { id: 'chevrons', name: 'Chevron bands' },
  { id: 'scales', name: 'Scale mesh' },
];
/** Aura glow colours. */
export const AURAS = [
  { id: 'ember', name: 'Ember', color: '#ff8a3d' },
  { id: 'frost', name: 'Frost', color: '#5ad1ff' },
  { id: 'jade', name: 'Jade', color: '#3ddc97' },
  { id: 'amethyst', name: 'Amethyst', color: '#b57bff' },
  { id: 'sunlit', name: 'Sunlit', color: '#ffd45a' },
  { id: 'rose', name: 'Rose', color: '#ff6fae' },
];

/** Number of distinct looks per species = hues × patterns × auras. Must be ≥ the largest supply per species. */
export const VARIANT_SPACE = HUES.length * PATTERNS.length * AURAS.length; // 576
// Multiplier coprime to VARIANT_SPACE (576 = 2^6 · 3^2) → the mapping below is a permutation (bijection).
const STRIDE = 65;

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * The look of box number `serial` (1-based) of a species. `speciesKey` is e.g. "sss-golden-dragon".
 * Pure function: no randomness, same inputs → same output, always.
 */
export function variantFor(speciesKey, serial) {
  if (!Number.isInteger(serial) || serial < 1) throw new Error('serial must be an integer ≥ 1');
  if (serial > VARIANT_SPACE) throw new Error(`serial ${serial} is beyond the ${VARIANT_SPACE} distinct looks per species`);
  const offset = fnv1a(`genesis-box:${speciesKey}`) % VARIANT_SPACE;
  const s = ((serial - 1) * STRIDE + offset) % VARIANT_SPACE; // bijection on 0..575
  const hueIdx = s % HUES.length;
  const patIdx = Math.floor(s / HUES.length) % PATTERNS.length;
  const auraIdx = Math.floor(s / (HUES.length * PATTERNS.length)) % AURAS.length;
  return {
    speciesKey,
    serial,
    hue: HUES[hueIdx],
    pattern: PATTERNS[patIdx],
    aura: AURAS[auraIdx],
    // compact id of the look, e.g. "h3-p5-a2"
    code: `h${hueIdx}-p${patIdx}-a${auraIdx}`,
  };
}

export const variantLabel = (v) => `${v.pattern.name} · ${v.aura.name} aura · hue ${v.hue > 0 ? '+' : ''}${v.hue}°`;
export const serialText = (serial, supply) => `#${String(serial).padStart(String(supply).length, '0')}`;
