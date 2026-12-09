import React from 'react';
import cfg from '../lib/config.js';
import { faqItems } from '../content.js';

export default function Faq() {
  return (
    <div className="doc">
      <h1>FAQ</h1>
      {faqItems(cfg).map((f) => (
        <details open key={f.id} id={f.id} data-testid={`faq-${f.id}`}>
          <summary>{f.q}</summary>
          {f.a.map((p, i) => <p key={i}>{p}</p>)}
        </details>
      ))}
    </div>
  );
}
