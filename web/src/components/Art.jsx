import React, { useId, useMemo } from 'react';
import { boxSvg } from '../../../shared/art.js';
import { variantFor, serialText, variantLabel } from '../../../shared/variants.js';
import { variantCardSvg } from '../../../shared/variantArt.js';
import { cmKey, supplyPerSpecies } from '../../../shared/sale.js';

/**
 * The exact look of box number `serial` of a species: creature illustration + its colour shift, pattern, aura and
 * number badge. Uses the same function that generates the NFT image, so the preview equals what the wallet shows.
 */
export function CreatureArt({ rank, sp, serial, className = '', badge = true }) {
  const scope = useId().replace(/:/g, '');
  const key = cmKey(rank.id, sp.id);
  const supply = supplyPerSpecies(rank);
  const variant = useMemo(() => variantFor(key, serial), [key, serial]);
  const html = useMemo(
    () => variantCardSvg({ variant, rank, href: `/art/base/${key}.webp`, supply, frame: false, badge, uid: `${key}-${serial}-${scope}` }),
    [variant, rank, key, supply, badge, serial, scope],
  );
  return <div className={`cart ${className}`} role="img" aria-label={`${sp.name} – rank ${rank.letter}, box ${serialText(serial, supply)}`} data-look={variant.code} dangerouslySetInnerHTML={{ __html: html }} />;
}

export const lookText = (key, serial) => variantLabel(variantFor(key, serial));

/** Bare creature illustration (no look applied), e.g. for the hero. */
export const CreatureImg = ({ rank, sp, size = 160, className = '', eager = false }) => (
  <img className={`creature ${className}`} src={`/art/base/${rank.id}-${sp.id}.webp`} width={size} height={size} alt={`${sp.name} – rank ${rank.letter}`} loading={eager ? 'eager' : 'lazy'} decoding="async" />
);

export const BoxIcon = ({ rank, open = false, size = 120 }) => (
  <span className="boxicon" style={{ width: size, height: size }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: boxSvg(rank, open) }} />
);
