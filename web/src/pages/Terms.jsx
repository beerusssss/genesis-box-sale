import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import cfg from '../lib/config.js';
import { termsSections } from '../content.js';

export default function Terms() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
  }, [hash]);
  return (
    <div className="doc">
      <h1>Terms</h1>
      <p className="lead">Terms for buying a {cfg.project.product}. Please read carefully before buying.</p>
      {termsSections(cfg).map((s) => (
        <section key={s.id} id={s.id} data-testid={`terms-${s.id}`}>
          <h2>{s.title}</h2>
          {s.body?.map((p, i) => <p key={i}>{p}</p>)}
          {s.points && <ul>{s.points.map((p, i) => <li key={i}>{p}</li>)}</ul>}
          {s.note && <p className="small muted">{s.note}</p>}
        </section>
      ))}
    </div>
  );
}
