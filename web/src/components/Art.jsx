import React from 'react';
import { boxSvg } from '../../../shared/art.js';

export const CreatureImg = ({ rank, sp, size = 160, className = '' }) => (
  <img className={`creature ${className}`} src={`/art/${rank.id}-${sp.id}.png`} width={size} height={size} alt={`${sp.name} – rank ${rank.letter}`} loading="lazy" />
);

export const BoxIcon = ({ rank, open = false, size = 120 }) => (
  <span className="boxicon" style={{ width: size, height: size }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: boxSvg(rank, open) }} />
);
