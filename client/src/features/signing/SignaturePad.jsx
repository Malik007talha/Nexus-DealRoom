import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';

const INK = '#111111';
const LINE_WIDTH = 2.5; // CSS pixels on screen
const MIN_TRAVEL = 40; // CSS pixels of pen travel before it counts as a signature (a tap is not one)
const EXPORT_WIDTH = 600; // keeps the PNG small and inside the server's size limits

/** Points are stored as 0..1 fractions of the pad, so a resize or rotation never distorts them. */
function paint(ctx, strokes, width, height, lineWidth) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = lineWidth;
  strokes.forEach((stroke) => {
    if (stroke.length === 1) {
      ctx.beginPath();
      ctx.arc(stroke[0].x * width, stroke[0].y * height, lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    stroke.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x * width, p.y * height) : ctx.lineTo(p.x * width, p.y * height)));
    ctx.stroke();
  });
}

/**
 * Parent controls: ref.current.clear() and ref.current.toDataUrl() (transparent PNG, dark ink).
 * `onInkChange(true|false)` reports whether a real signature has been drawn.
 */
export const SignaturePad = forwardRef(function SignaturePad({ onInkChange, height = 180 }, ref) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const size = useRef({ width: 0, height: 0 });
  const strokes = useRef([]);
  const travel = useRef(0);
  const drawing = useRef(false);
  const hasInk = useRef(false);

  const setInk = useCallback(
    (value) => {
      if (hasInk.current === value) return;
      hasInk.current = value;
      onInkChange?.(value);
    },
    [onInkChange],
  );

  const redraw = useCallback(() => {
    const ctx = canvas.current.getContext('2d');
    const { width, height: h } = size.current;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, h);
    paint(ctx, strokes.current, width, h, LINE_WIDTH);
  }, []);

  // Keep the drawing buffer matched to the on-screen size (and sharp on high-density screens).
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height: h } = entry.contentRect;
      const dpr = window.devicePixelRatio || 1;
      size.current = { width, height: h };
      canvas.current.width = Math.round(width * dpr);
      canvas.current.height = Math.round(h * dpr);
      redraw();
    });
    observer.observe(wrap.current);
    return () => observer.disconnect();
  }, [redraw]);

  useImperativeHandle(
    ref,
    () => ({
      clear() {
        strokes.current = [];
        travel.current = 0;
        setInk(false);
        redraw();
      },
      toDataUrl() {
        const { width, height: h } = size.current;
        const outHeight = Math.round((EXPORT_WIDTH * h) / width);
        const out = document.createElement('canvas');
        out.width = EXPORT_WIDTH;
        out.height = outHeight;
        paint(out.getContext('2d'), strokes.current, EXPORT_WIDTH, outHeight, (LINE_WIDTH * EXPORT_WIDTH) / width);
        return out.toDataURL('image/png');
      },
    }),
    [redraw, setInk],
  );

  const toPoint = (e) => {
    const rect = canvas.current.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  };

  const start = (e) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    strokes.current.push([toPoint(e)]);
  };

  const move = (e) => {
    if (!drawing.current) return;
    const stroke = strokes.current.at(-1);
    const prev = stroke.at(-1);
    const next = toPoint(e);
    stroke.push(next);

    const { width, height: h } = size.current;
    travel.current += Math.hypot((next.x - prev.x) * width, (next.y - prev.y) * h);

    const ctx = canvas.current.getContext('2d');
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = LINE_WIDTH;
    ctx.beginPath();
    ctx.moveTo(prev.x * width, prev.y * h);
    ctx.lineTo(next.x * width, next.y * h);
    ctx.stroke();

    if (travel.current >= MIN_TRAVEL) setInk(true);
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    redraw();
  };

  return (
    <div
      ref={wrap}
      className="relative w-full overflow-hidden rounded-lg border border-border"
      style={{ height, background: '#ffffff' }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-4 bottom-10 border-t border-dashed" style={{ borderColor: '#b8c0bd' }} />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-4 select-none text-xs" style={{ color: '#6b7773' }}>
        Sign above the line
      </span>
      <canvas
        ref={canvas}
        role="img"
        aria-label="Signature area. Draw your signature with a mouse, finger or stylus."
        className="absolute inset-0 h-full w-full cursor-crosshair"
        style={{ touchAction: 'none' }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
    </div>
  );
});