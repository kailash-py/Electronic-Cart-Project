/** Free drawing on the schematic: annotation shapes that carry no electrical meaning. */
import type { Point } from './geometry';

export const SHAPE_KINDS = [
  'line',
  'arrow',
  'doublearrow',
  'polyline',
  'arc',
  'curve',
  'rect',
  'roundrect',
  'circle',
  'ellipse',
  'triangle',
  'diamond',
  'hexagon',
  'star',
  'polygon',
  'table',
  'freehand',
  'highlighter',
  'dimension',
] as const;

export type ShapeKind = (typeof SHAPE_KINDS)[number];

export const isShapeKind = (value: string): value is ShapeKind => (SHAPE_KINDS as readonly string[]).includes(value);

/** Built from separate clicks rather than one drag. */
export const isClickShape = (kind: string) => kind === 'polygon' || kind === 'polyline';

/** Follows the pointer and collects every point of the stroke. */
export const isStroke = (kind: string) => kind === 'freehand' || kind === 'highlighter';

/** Points of a shape while dragging from its first point to `at`. */
export function dragPoints(kind: ShapeKind, points: number[], at: Point): number[] {
  if (isStroke(kind)) return [...points, at.x, at.y];
  if (kind === 'circle') {
    // Drawn outwards from the centre, which stays the middle of the box.
    const cx = (points[0] + points[2]) / 2;
    const cy = (points[1] + points[3]) / 2;
    const r = Math.round(Math.hypot(at.x - cx, at.y - cy));
    return [cx - r, cy - r, cx + r, cy + r];
  }
  const [x1, y1] = points;
  if (kind === 'arc' || kind === 'curve') {
    // Start, a middle point that bends it (pushed sideways), end.
    const bend = kind === 'arc' ? 0.3 : 0.6;
    const mid = {
      x: Math.round((x1 + at.x) / 2 + (at.y - y1) * bend),
      y: Math.round((y1 + at.y) / 2 - (at.x - x1) * bend),
    };
    return [x1, y1, mid.x, mid.y, at.x, at.y];
  }
  return [x1, y1, at.x, at.y];
}

/** Corners of the shapes that are fitted into a dragged box. */
export function boxShape(kind: 'triangle' | 'diamond' | 'hexagon' | 'star', points: number[]): number[] {
  const [x1, y1, x2, y2] = points;
  const x = Math.min(x1, x2);
  const y = Math.min(y1, y2);
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);
  const unit = {
    triangle: [0.5, 0, 1, 1, 0, 1],
    diamond: [0.5, 0, 1, 0.5, 0.5, 1, 0, 0.5],
    hexagon: [0.25, 0, 0.75, 0, 1, 0.5, 0.75, 1, 0.25, 1, 0, 0.5],
    star: Array.from({ length: 10 }, (_, i) => {
      const angle = (Math.PI * i) / 5 - Math.PI / 2;
      const r = i % 2 ? 0.2 : 0.5;
      return [0.5 + r * Math.cos(angle), 0.5 + r * Math.sin(angle)];
    }).flat(),
  }[kind];
  return unit.map((v, i) => (i % 2 ? y + v * h : x + v * w));
}

/** The circular arc from the first point, through the second, to the third. */
export function arcPoints(points: number[]): number[] {
  const [ax, ay, bx, by, cx, cy] = points;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-6) return points;
  const square = (x: number, y: number) => x * x + y * y;
  const ox = (square(ax, ay) * (by - cy) + square(bx, by) * (cy - ay) + square(cx, cy) * (ay - by)) / d;
  const oy = (square(ax, ay) * (cx - bx) + square(bx, by) * (ax - cx) + square(cx, cy) * (bx - ax)) / d;
  const radius = Math.hypot(ax - ox, ay - oy);
  const angle = (x: number, y: number) => Math.atan2(y - oy, x - ox);
  const turn = (a: number) => (a + 4 * Math.PI) % (2 * Math.PI);
  const start = angle(ax, ay);
  const toMiddle = turn(angle(bx, by) - start);
  let sweep = turn(angle(cx, cy) - start);
  // Go the way round that passes the middle point.
  if (toMiddle > sweep) sweep -= 2 * Math.PI;
  return Array.from({ length: 49 }, (_, i) => {
    const a = start + (sweep * i) / 48;
    return [ox + radius * Math.cos(a), oy + radius * Math.sin(a)];
  }).flat();
}

export interface ShapeStyle {
  color: string;
  width: number;
  dashed: boolean;
  filled: boolean;
}

export interface Shape extends ShapeStyle {
  id: string;
  kind: ShapeKind;
  /** Flat [x1, y1, x2, y2, ...]. Two points for everything except polygons and freehand. */
  points: number[];
}

export const DEFAULT_STYLE: ShapeStyle = { color: '#2563eb', width: 2, dashed: false, filled: false };

export const SWATCHES = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#9333ea', '#0f172a', '#94a3b8'];

export const movePoints = (points: number[], by: Point) => points.map((v, i) => v + (i % 2 ? by.y : by.x));

/** Too small to see, such as a click without a drag. */
export function isTooSmall(points: number[]): boolean {
  const xs = points.filter((_, i) => i % 2 === 0);
  const ys = points.filter((_, i) => i % 2 === 1);
  return Math.max(...xs) - Math.min(...xs) < 5 && Math.max(...ys) - Math.min(...ys) < 5;
}
