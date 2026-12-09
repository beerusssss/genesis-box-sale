import React, { useEffect, useRef } from 'react';

/** Soft drifting sparkles behind the page. Fixed positions from a constant seed (decorative only), paused when hidden. */
export default function Particles() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext?.('2d');
    if (!ctx) return undefined; // jsdom / no canvas support
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, raf = 0, t0 = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const COLORS = ['255,224,138', '181,123,255', '90,209,255', '255,255,255'];
    let seed = 20261209;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const N = window.innerWidth < 700 ? 26 : 48;
    const ps = Array.from({ length: N }, () => ({ x: rnd(), y: rnd(), r: 0.6 + rnd() * 1.9, s: 0.012 + rnd() * 0.035, ph: rnd() * 6.28, c: COLORS[Math.floor(rnd() * COLORS.length)] }));
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        const y = ((p.y - (t / 1000) * p.s) % 1 + 1) % 1;
        const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t / 900 + p.ph));
        ctx.beginPath();
        ctx.fillStyle = `rgba(${p.c},${a.toFixed(3)})`;
        ctx.shadowColor = `rgba(${p.c},.9)`; ctx.shadowBlur = 8;
        ctx.arc(p.x * w, y * h, p.r, 0, 6.2832);
        ctx.fill();
      }
    };
    const loop = (ts) => { if (!t0) t0 = ts; if (!document.hidden) draw(ts - t0); raf = requestAnimationFrame(loop); };
    resize();
    window.addEventListener('resize', resize);
    if (reduce) draw(0); else raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={ref} className="particles" aria-hidden="true" />;
}
