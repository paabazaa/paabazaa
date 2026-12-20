'use client';

import { useMemo } from 'react';
import { makeQr } from '@/lib/qr';

/** Draws a QR code as crisp SVG (works on screen, in print and when saved as PDF). */
export function QrCode({ value, size = 128, label }: { value: string; size?: number; label?: string }) {
  const { path, total } = useMemo(() => {
    const grid = makeQr(value);
    const quiet = 4;
    let d = '';
    grid.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (dark) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
      }),
    );
    return { path: d, total: grid.length + quiet * 2 };
  }, [value]);

  return (
    <svg
      role="img"
      aria-label={label ?? 'QR code'}
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      className="bg-white"
    >
      <rect width={total} height={total} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
