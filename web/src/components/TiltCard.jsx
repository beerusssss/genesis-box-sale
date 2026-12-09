import React, { useRef } from 'react';

/** Card with a subtle 3D tilt and a moving shine on hover (mouse/pen only; off for touch and reduced motion). */
export default function TiltCard({ as: Tag = 'div', className = '', max = 9, children, ...rest }) {
  const ref = useRef(null);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const onMove = (e) => {
    if (reduce || e.pointerType === 'touch' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const st = ref.current.style;
    st.setProperty('--ry', `${((px - 0.5) * 2 * max).toFixed(2)}deg`);
    st.setProperty('--rx', `${((0.5 - py) * 2 * max).toFixed(2)}deg`);
    st.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    st.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  };
  const onLeave = () => {
    const st = ref.current?.style;
    if (!st) return;
    st.setProperty('--rx', '0deg'); st.setProperty('--ry', '0deg');
  };
  return (
    <Tag ref={ref} className={`tilt ${className}`} onPointerMove={onMove} onPointerLeave={onLeave} {...rest}>
      {children}
      <span className="shine" aria-hidden="true" />
    </Tag>
  );
}
