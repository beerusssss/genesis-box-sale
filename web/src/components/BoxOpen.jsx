import React, { useEffect, useState } from 'react';
import { boxContents } from '../../../shared/sale.js';
import { BoxIcon, CreatureImg } from './Art.jsx';

/**
 * Box-opening animation. It ONLY shows exactly the chosen contents (the same list as the sale page);
 * there is no random selection of any kind.
 */
export default function BoxOpen({ rank, sp, onClose, result }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOpen(true), 400);
    return () => clearTimeout(t);
  }, [rank.id, sp.id]);
  const contents = boxContents(rank, sp);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Open box" data-testid="box-open">
      <div className="modal-card" style={{ '--rank': rank.color }}>
        <div className="open-stage">
          <BoxIcon rank={rank} open={open} size={150} />
          {open && <CreatureImg rank={rank} sp={sp} size={220} className="reveal" />}
        </div>
        <h3>{result ? 'You bought' : 'Contents preview'}: {rank.name} · {sp.name}</h3>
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
    </div>
  );
}
