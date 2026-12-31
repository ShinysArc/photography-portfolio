'use client';

import { motion, useSpring, useTransform } from 'framer-motion';
import { useEffect } from 'react';

const RING = 10;
const BLADES = 6;

/** Iris outline for a given opening radius: each edge of the hole runs on until it meets the ring. */
function iris(r: number): string {
  let d = '';
  for (let i = 0; i < BLADES; i++) {
    const a = (i / BLADES) * 2 * Math.PI;
    const b = ((i + 1) / BLADES) * 2 * Math.PI;
    const [x1, y1, x2, y2] = [r * Math.cos(a), r * Math.sin(a), r * Math.cos(b), r * Math.sin(b)];
    const len = Math.hypot(x2 - x1, y2 - y1);
    const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
    const along = x1 * ux + y1 * uy;
    const t = -along + Math.sqrt(along * along - r * r + RING * RING);
    d += `M${x1.toFixed(2)} ${y1.toFixed(2)}L${(x1 + ux * t).toFixed(2)} ${(y1 + uy * t).toFixed(2)}`;
  }
  return d;
}

/** An aperture drawn as open as the photo's f-number: wide at f/1.4, a pinhole at f/22. */
export default function ApertureIcon({ f, className }: { f: number; className?: string }) {
  const closed = Math.min(1, Math.max(0, Math.log2(f / 1.2) / Math.log2(22 / 1.2)));
  const radius = 8.6 - closed * 7;
  const spring = useSpring(radius, { stiffness: 260, damping: 24 });
  const d = useTransform(spring, (r) => iris(Math.min(9.5, Math.max(0.8, r))));

  useEffect(() => spring.set(radius), [spring, radius]);

  return (
    <svg
      viewBox="-12 -12 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      aria-hidden
    >
      <circle r={RING} />
      <motion.path d={d} />
    </svg>
  );
}
