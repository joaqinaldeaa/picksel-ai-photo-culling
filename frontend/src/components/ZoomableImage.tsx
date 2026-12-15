"use client";

import { useRef, useState } from "react";

export interface ZoomPanState {
  zoom: number; // 1 = Fit, 2 = 1:1 Loupe, 3.5 = 2:1 Eye Inspection
  panX: number; // normalized offset in [-0.5, 0.5]
  panY: number;
}

interface ZoomableImageProps {
  src: string;
  alt: string;
  state: ZoomPanState;
  onChange: (next: ZoomPanState) => void;
  className?: string;
}

function clampPan(val: number, zoom: number): number {
  if (zoom <= 1) return 0;
  const limit = (zoom - 1) / (2 * zoom);
  return Math.max(-limit, Math.min(limit, val));
}

/**
 * True pointer-pan + click-to-point zoom canvas (Fixes Audit Bug #8).
 * Works standalone in Loupe or symmetrically synchronized across Compare A/B panes.
 */
export function ZoomableImage({ src, alt, state, onChange, className = "" }: ZoomableImageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });
  const [dragging, setDragging] = useState(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: state.panX,
      origPanY: state.panY,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || state.zoom <= 1) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
    const nextPanX = clampPan(dragRef.current.origPanX + dx / (rect.width * state.zoom), state.zoom);
    const nextPanY = clampPan(dragRef.current.origPanY + dy / (rect.height * state.zoom), state.zoom);
    onChange({ zoom: state.zoom, panX: nextPanX, panY: nextPanY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    setDragging(false);
    if (wasMoved) return;

    // Click-to-focus zoom: clicking directly on an eye zooms 2.2x centered on that point
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    if (state.zoom <= 1.05) {
      const relX = (e.clientX - rect.left) / rect.width - 0.5;
      const relY = (e.clientY - rect.top) / rect.height - 0.5;
      const nextZoom = 2.25;
      onChange({
        zoom: nextZoom,
        panX: clampPan(-relX, nextZoom),
        panY: clampPan(-relY, nextZoom),
      });
    } else {
      onChange({ zoom: 1, panX: 0, panY: 0 });
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.2 : 1 / 1.2;
    const nextZoom = Math.max(1, Math.min(4, Number((state.zoom * factor).toFixed(2))));
    onChange({
      zoom: nextZoom,
      panX: clampPan(state.panX, nextZoom),
      panY: clampPan(state.panY, nextZoom),
    });
  };

  const txPct = state.panX * 100;
  const tyPct = state.panY * 100;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragRef.current.active = false;
        setDragging(false);
      }}
      onWheel={handleWheel}
      className={`relative flex h-full w-full select-none items-center justify-center overflow-hidden bg-[#0E0D0C] ${
        state.zoom > 1 ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in"
      } ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        draggable={false}
        style={{
          transform: `scale(${state.zoom}) translate(${txPct}%, ${tyPct}%)`,
          transformOrigin: "center center",
        }}
        className="max-h-full max-w-full object-contain transition-transform duration-75 will-change-transform"
      />
      {state.zoom > 1 && (
        <div className="pointer-events-none absolute bottom-2 right-2 rounded-[2px] border border-darkroom-border bg-darkroom-surface/90 px-2 py-0.5 font-mono text-[10px] text-darkroom-ink">
          {Math.round(state.zoom * 100)}% · Geser untuk pan · Klik untuk fit
        </div>
      )}
    </div>
  );
}
