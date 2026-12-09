import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { boxContents, cmKey, supplyPerSpecies } from '../../../shared/sale.js';
import { serialText } from '../../../shared/variants.js';
import { BoxIcon, CreatureArt, lookText } from './Art.jsx';

/**
 * Box-opening animation. It ONLY shows exactly the chosen contents and the exact look of that box number
 * (the same as shown before buying); there is no random selection of any kind.
 */
export default function BoxOpen({ rank, sp, serial, onClose, result }) {
  const [stage, setStage] = useState('closed'); // closed → shake → burst → open
  useEffect(() => {
    setStage('closed');
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setStage('open'); return undefined; }
    const ts = [setTimeout(() => setStage('shake'), 350), setTimeout(() => setStage('burst'), 1250), setTimeout(() => setStage('open'), 1600)];
    return () => ts.forEach(clearTimeout);
  }, [rank.id, sp.id, serial]);
  const contents = boxContents(rank, sp);
  const key = cmKey(rank.id, sp.id);
  const lid = stage === 'burst' || stage === 'open';
  // Rendered on <body> so it always sits above the sticky header and any stacking context of the page.
  return createPortal(
    <div className="modal" role="dialog" aria-modal="true" aria-label="Open box" data-testid="box-open" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal-card rank-${rank.id}`} style={{ '--rank': rank.color }}>
        <div className={`open-stage stage-${stage}`}>
          <div className="burst" aria-hidden="true" />
          <div className="rays" aria-hidden="true" />
          <div className={`box-wrap ${stage === 'shake' ? 'shake' : ''}`}>
            <BoxIcon rank={rank} open={lid} size={170} />
          </div>
          {stage === 'open' && <CreatureArt rank={rank} sp={sp} serial={serial} className="reveal" />}
          {stage === 'open' && <div className="confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</div>}
        </div>
        <h3>{result ? 'You bought' : 'Contents preview'}: {rank.name} · {sp.name} <span className="serial">{serialText(serial, supplyPerSpecies(rank))}</span></h3>
        <p className="look-line" data-testid="open-look">Look of this box: {lookText(key, serial)}</p>
        <p className="muted small">This is exactly what you chose and saw before buying — there are no random outcomes.</p>
        <ul className="contents" data-testid="open-contents">
          {contents.map((c) => (
            <li key={c.key}><b>{c.label}:</b> {c.value}</li>
          ))}
        </ul>
        {result && (
          <p className="small">
            Transaction: <code>{result.signature}</code><br />
            Box address: <code>{result.asset}</code>
          </p>
        )}
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>,
    document.body,
  );
}
