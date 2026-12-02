import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";

const MIN = 1, MAX = 5;
const clamp = (v) => Math.min(MAX, Math.max(MIN, v));

function useZoomGestures() {
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const pts = useRef(new Map());
  const last = useRef(null);
  const tap = useRef({ t: 0, moved: false, start: null });
  const zoomBy = (f) => setView((v) => { const s = clamp(v.s * f); return s === 1 ? { s, x: 0, y: 0 } : { ...v, s }; });
  const reset = () => setView({ s: 1, x: 0, y: 0 });
  const dist = () => { const [a, b] = [...pts.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const handlers = {
    onPointerDown: (e) => { tap.current.moved = pts.current.size > 0; tap.current.start = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture?.(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); last.current = pts.current.size === 2 ? dist() : null; },
    onPointerMove: (e) => {
      const prev = pts.current.get(e.pointerId);
      if (!prev) return;
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const st = tap.current.start;
      if (st && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 8) tap.current.moved = true;
      if (pts.current.size === 2 && last.current) {
        const d = dist(); const f = d / last.current; last.current = d;
        setView((v) => ({ ...v, s: clamp(v.s * f) }));
      } else if (pts.current.size === 1) {
        setView((v) => v.s > 1 ? { ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y } : v);
      }
    },
    onPointerUp: (e) => {
      pts.current.delete(e.pointerId); last.current = null;
      const now = Date.now();
      if (!tap.current.moved && pts.current.size === 0 && e.type === "pointerup") {
        if (now - tap.current.t < 320) { tap.current.t = 0; setView((v) => v.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }); return; }
        tap.current.t = now;
      }
      setView((v) => v.s <= 1 ? { s: 1, x: 0, y: 0 } : v);
    },
    onWheel: (e) => zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15),
  };
  handlers.onPointerCancel = handlers.onPointerUp;
  return { view, handlers, zoomBy, reset };
}

export function ImageLightbox({ src, alt, onClose }) {
  const { view, handlers, zoomBy, reset } = useZoomGestures();
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  const btn = "h-11 w-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 active:scale-95 transition-transform duration-150";
  const stop = (e) => e.stopPropagation();
  return createPortal(
    <div className="fixed inset-0 z-[90] bg-[#0A1128]/95 flex flex-col select-none" style={{ pointerEvents: "auto" }} onClick={stop} onPointerDown={stop} onContextMenu={(e) => e.preventDefault()} data-testid="image-zoom-overlay">
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
        <span className="text-xs text-white/70 font-mono2" data-testid="image-zoom-level">{Math.round(view.s * 100)}%</span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => zoomBy(1 / 1.4)} className={btn} aria-label="Perkecil" data-testid="image-zoom-out"><ZoomOut className="h-5 w-5" /></button>
          <button type="button" onClick={() => zoomBy(1.4)} className={btn} aria-label="Perbesar" data-testid="image-zoom-in"><ZoomIn className="h-5 w-5" /></button>
          <button type="button" onClick={reset} className={btn} aria-label="Ukuran awal" data-testid="image-zoom-reset"><RotateCcw className="h-5 w-5" /></button>
          <button type="button" onClick={onClose} className={`${btn} bg-white text-[#0A1128] hover:bg-white/90`} aria-label="Tutup" data-testid="image-zoom-close"><X className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="flex-1 overflow-hidden flex items-center justify-center touch-none cursor-grab active:cursor-grabbing" {...handlers}>
        <img src={src} alt={alt} draggable={false} data-testid="image-zoom-img"
          className="max-h-full max-w-full object-contain bg-white rounded-md will-change-transform"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, transition: pts0(view) }} />
      </div>
      <p className="shrink-0 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-2 text-center text-[11px] text-white/60">Cubit / scroll untuk memperbesar · ketuk dua kali · geser untuk melihat bagian lain · tombol X untuk menutup</p>
    </div>,
    document.body,
  );
}

const pts0 = (v) => (v.s === 1 ? "transform 150ms ease-out" : "none");

export function useLightbox() {
  const [img, setImg] = useState(null);
  const open = (src, alt) => (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); setImg({ src, alt }); };
  const node = img ? <ImageLightbox src={img.src} alt={img.alt} onClose={() => setImg(null)} /> : null;
  return { open, node };
}
