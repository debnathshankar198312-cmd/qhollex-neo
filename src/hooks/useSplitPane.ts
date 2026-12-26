import type React from 'react';
import { useRef } from 'react';

export function useSplitPane(onResize: (widthPct: number) => void) {
  const resizerRef = useRef<HTMLDivElement | null>(null);
  const splitRef = useRef<HTMLDivElement | null>(null);
  const resizingRef = useRef(false);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    resizingRef.current = true;
    document.body.classList.add('resizing-pane');
    resizerRef.current?.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizingRef.current || !splitRef.current) return;
    const rect = splitRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((rect.right - e.clientX) / rect.width) * 100;
    const clamped = Math.min(72, Math.max(28, Number(pct.toFixed(1))));
    onResize(clamped);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizingRef.current) return;
    resizingRef.current = false;
    document.body.classList.remove('resizing-pane');
    if (resizerRef.current?.hasPointerCapture(e.pointerId)) {
      resizerRef.current.releasePointerCapture(e.pointerId);
    }
  };

  return { resizerRef, splitRef, onPointerDown, onPointerMove, onPointerUp };
}
