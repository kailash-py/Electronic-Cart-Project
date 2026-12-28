import type { KicadSymbol } from './kicad/types';

export const GRID = 10;
export const MIN_SCALE = 0.2;
export const MAX_SCALE = 4;

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface View {
  x: number;
  y: number;
  scale: number;
}

// "|| 0" turns -0 into 0.
export const snap = (value: number, step: number = GRID) => Math.round(value / step) * step || 0;

/** Rotates clockwise (screen coordinates) in steps of 90 degrees. */
export function rotatePoint({ x, y }: Point, rotation: number): Point {
  switch (((rotation % 360) + 360) % 360) {
    case 90:
      return { x: -y || 0, y: x };
    case 180:
      return { x: -x || 0, y: -y || 0 };
    case 270:
      return { x: y, y: -x || 0 };
    default:
      return { x, y };
  }
}

/** Box around the body only (pins stick out of it), used to route wires around parts. */
export const bodyBounds = (symbol: KicadSymbol) => symbolBounds(symbol, false);

/** Box around the drawing and pins, relative to the symbol origin (not rotated). */
export function symbolBounds(symbol: KicadSymbol, includePinEnds = true): Bounds {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const pin of symbol.pins) {
    if (includePinEnds) {
      xs.push(pin.x);
      ys.push(pin.y);
    }
    xs.push(pin.x + pin.dx * pin.length);
    ys.push(pin.y + pin.dy * pin.length);
  }
  for (const { d } of symbol.graphics) {
    // Path commands are M, L, A and Z. For arcs only the end point is a coordinate pair.
    for (const [, command, args] of d.matchAll(/([MLA])([^MLAZ]*)/g)) {
      const n = args.trim().split(/\s+/).map(Number);
      const [x, y] = command === 'A' ? n.slice(5) : n;
      xs.push(x);
      ys.push(y);
    }
  }
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { x: minX, y: minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
}

export function rotateBounds(b: Bounds, rotation: number): Bounds {
  const a = rotatePoint({ x: b.x, y: b.y }, rotation);
  const c = rotatePoint({ x: b.x + b.width, y: b.y + b.height }, rotation);
  return { x: Math.min(a.x, c.x), y: Math.min(a.y, c.y), width: Math.abs(c.x - a.x), height: Math.abs(c.y - a.y) };
}

/** How a part is turned on the canvas: mirrored left-to-right first, then rotated. */
export interface Orientation {
  rotation: number;
  mirrored?: boolean;
}

export const orientPoint = ({ x, y }: Point, { rotation, mirrored }: Orientation): Point =>
  rotatePoint({ x: mirrored ? -x || 0 : x, y }, rotation);

export const orientBounds = (b: Bounds, { rotation, mirrored }: Orientation): Bounds =>
  rotateBounds(mirrored ? { ...b, x: -(b.x + b.width) || 0 } : b, rotation);

export type Turn = 'cw' | 'ccw' | 'flipH' | 'flipV';

/** The orientation after turning or flipping a part as it currently appears on screen. */
export function turned({ rotation, mirrored }: Orientation, turn: Turn): Required<Orientation> {
  const to = (degrees: number, flip = !!mirrored) => ({ rotation: (degrees + 360) % 360, mirrored: flip });
  if (turn === 'cw') return to(rotation + 90);
  if (turn === 'ccw') return to(rotation - 90);
  return to(turn === 'flipH' ? -rotation : 180 - rotation, !mirrored);
}

export const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/** Zooms while keeping the screen point `anchor` over the same canvas point. */
export function zoomAt(view: View, anchor: Point, factor: number): View {
  const scale = clampScale(view.scale * factor);
  const k = scale / view.scale;
  return { scale, x: anchor.x - (anchor.x - view.x) * k, y: anchor.y - (anchor.y - view.y) * k };
}

export const screenToCanvas = (view: View, p: Point): Point => ({
  x: (p.x - view.x) / view.scale,
  y: (p.y - view.y) / view.scale,
});
