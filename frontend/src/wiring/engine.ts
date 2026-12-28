// Custom wiring engine: finds tidy 90-degree paths between pins.
import { bodyBounds, orientBounds, orientPoint, type Bounds, type Point } from '../geometry';
import { getDef, getSymbol } from '../library/catalog';
import type { CircuitComponent, Wire } from '../store/editorStore';
import type { WireMode } from '../store/toolOptions';

/** A wire end. `out` is the direction a wire should leave a pin (away from the body). */
export interface End extends Point {
  out?: Point;
}

const STUB = 10;

export const pinRef = (componentId: string, number: string) => `${componentId}.pin${number}`;

export function parsePinRef(ref: string) {
  const [componentId, number] = ref.split('.pin');
  return { componentId, number };
}

/** Canvas position and outward direction of a pin, or null if it does not exist. */
export function pinEnd(components: CircuitComponent[], ref: string): End | null {
  const { componentId, number } = parsePinRef(ref);
  const component = components.find((c) => c.id === componentId);
  const pin = component && getSymbol(component.type, component.value).pins.find((p) => p.number === number);
  if (!component || !pin) return null;
  const at = orientPoint(pin, component);
  const end = { x: component.x + at.x, y: component.y + at.y };
  // Net items (junctions, labels) can be joined from any direction.
  if (!getDef(component.type).symbolId) return end;
  return { ...end, out: orientPoint({ x: -pin.dx || 0, y: -pin.dy || 0 }, component) };
}

const toPoints = (flat: number[]) => Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[i * 2], y: flat[i * 2 + 1] }));

/** Splits a wire path at the point on it nearest to `near`. */
export function splitPath(points: number[], near: Point) {
  const path = toPoints(points);
  let best: { index: number; at: Point; distance: number } | null = null;
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    const clamp = (v: number, p: number, q: number) => Math.min(Math.max(p, q), Math.max(Math.min(p, q), v));
    let at = { x: clamp(near.x, a.x, b.x), y: clamp(near.y, a.y, b.y) };
    if (a.x !== b.x && a.y !== b.y) {
      // Slanted segment: take the nearest point on the line itself.
      const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
      const t = Math.min(1, Math.max(0, ((near.x - a.x) * (b.x - a.x) + (near.y - a.y) * (b.y - a.y)) / length));
      at = { x: Math.round(a.x + t * (b.x - a.x)), y: Math.round(a.y + t * (b.y - a.y)) };
    }
    const distance = Math.hypot(at.x - near.x, at.y - near.y);
    if (!best || distance < best.distance) best = { index: i, at, distance };
  }
  if (!best) return null;
  const { index, at } = best;
  // Slanted wires must not have "straight runs" merged away.
  const slanted = path.some((p, i) => i > 0 && p.x !== path[i - 1].x && p.y !== path[i - 1].y);
  const tidy = slanted ? (p: Point[]) => p.filter((q, i) => !i || !same(q, p[i - 1])) : simplify;
  const head = tidy([...path.slice(0, index), at]);
  const tail = tidy([at, ...path.slice(index)]);
  const flat = (p: Point[]) => p.flatMap((q) => [q.x, q.y]);
  // The bends become fixed corners, so both halves keep their shape.
  return { at, head: flat(head), tail: flat(tail), before: head.slice(1, -1), after: tail.slice(1, -1) };
}

/** Component bodies that wires should go around. */
export function obstaclesOf(components: CircuitComponent[]): Bounds[] {
  return components.filter((c) => getDef(c.type).symbolId).map((c) => {
    const b = orientBounds(bodyBounds(getSymbol(c.type)), c);
    return { x: c.x + b.x, y: c.y + b.y, width: b.width, height: b.height };
  });
}

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const direction = (a: Point, b: Point): Point => ({ x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;

/** Removes repeated points and points in the middle of a straight run. Reversals are kept. */
export function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    if (out.length && same(out[out.length - 1], p)) continue;
    if (out.length > 1 && same(direction(out[out.length - 2], out[out.length - 1]), direction(out[out.length - 1], p))) {
      out.pop();
    }
    out.push({ x: p.x, y: p.y });
  }
  return out;
}

function crosses(a: Point, b: Point, box: Bounds) {
  return (
    Math.max(a.x, b.x) > box.x + 1 &&
    Math.min(a.x, b.x) < box.x + box.width - 1 &&
    Math.max(a.y, b.y) > box.y + 1 &&
    Math.min(a.y, b.y) < box.y + box.height - 1
  );
}

/** Lower is better: short, few bends, leaves pins outwards, stays off component bodies. */
function cost(path: Point[], startOut: Point | undefined, endOut: Point | undefined, obstacles: Bounds[]) {
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    total += Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    if (i > 1) total += dot(direction(path[i - 2], a), direction(a, b)) < 0 ? 1000 : 20;
    total += 500 * obstacles.filter((box) => crosses(a, b, box)).length;
  }
  const leaving = (out: Point | undefined, from: Point, to: Point) => {
    if (!out) return 0;
    const alignment = dot(out, direction(from, to));
    return alignment > 0 ? 0 : alignment < 0 ? 1000 : 40;
  };
  if (path.length > 1) {
    total += leaving(startOut, path[0], path[1]);
    total += leaving(endOut, path[path.length - 1], path[path.length - 2]);
  }
  return total;
}

/** Best orthogonal path for one leg of a wire. */
function leg(p: End, q: End, obstacles: Bounds[]): Point[] {
  const stub = (end: End) => (end.out ? { x: end.x + end.out.x * STUB, y: end.y + end.out.y * STUB } : end);
  const s = stub(p);
  const t = stub(q);
  const xs = new Set([p.x, q.x, s.x, t.x, Math.round((p.x + q.x) / 20) * 10]);
  const ys = new Set([p.y, q.y, s.y, t.y, Math.round((p.y + q.y) / 20) * 10]);
  // Also try running just outside the bodies of the parts at either end and in between.
  const area = {
    x: Math.min(p.x, q.x) - 60,
    y: Math.min(p.y, q.y) - 60,
    width: Math.abs(q.x - p.x) + 120,
    height: Math.abs(q.y - p.y) + 120,
  };
  const near = obstacles.filter(
    (b) => b.x < area.x + area.width && b.x + b.width > area.x && b.y < area.y + area.height && b.y + b.height > area.y,
  );
  for (const b of near) {
    xs.add(Math.floor(b.x / 10) * 10 - 10).add(Math.ceil((b.x + b.width) / 10) * 10 + 10);
    ys.add(Math.floor(b.y / 10) * 10 - 10).add(Math.ceil((b.y + b.height) / 10) * 10 + 10);
  }

  const candidates: Point[][] = [
    [p, { x: q.x, y: p.y }, q],
    [p, { x: p.x, y: q.y }, q],
  ];
  for (const x of xs) {
    candidates.push([p, { x, y: p.y }, { x, y: q.y }, q]);
    candidates.push([p, s, { x, y: s.y }, { x, y: t.y }, t, q]);
  }
  for (const y of ys) {
    candidates.push([p, { x: p.x, y }, { x: q.x, y }, q]);
    candidates.push([p, s, { x: s.x, y }, { x: t.x, y }, t, q]);
  }

  let best = simplify(candidates[0]);
  let bestCost = Infinity;
  for (const candidate of candidates) {
    const path = simplify(candidate);
    const c = cost(path, p.out, q.out, obstacles);
    if (c < bestCost) {
      best = path;
      bestCost = c;
    }
  }
  return best;
}

/** Routes from one end to the other, passing through the corners the user clicked. */
export function route(from: End, corners: Point[], to: End, obstacles: Bounds[] = []): number[] {
  const stops: End[] = [from, ...corners, to];
  let path: Point[] = [from];
  for (let i = 1; i < stops.length; i += 1) {
    let start = stops[i - 1];
    if (i > 1 && path.length > 1) {
      // Carry on in the direction of travel instead of doubling back.
      start = { ...start, out: direction(path[path.length - 2], path[path.length - 1]) };
    }
    path = [...path, ...leg(start, stops[i], obstacles).slice(1)];
  }
  return simplify(path).flatMap((p) => [p.x, p.y]);
}

/** A route in the chosen style: 90 degree (auto-routed), 45 degree or straight. */
export function routeWire(mode: WireMode | undefined, from: End, corners: Point[], to: End, obstacles: Bounds[] = []) {
  if (!mode || mode === 'orthogonal') return route(from, corners, to, obstacles);
  const stops: Point[] = [from, ...corners, to];
  const path: Point[] = [stops[0]];
  for (let i = 1; i < stops.length; i += 1) {
    const a = stops[i - 1];
    const b = stops[i];
    if (mode === '45') {
      // A diagonal step, then whatever is left straight.
      const d = Math.min(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      path.push({ x: a.x + Math.sign(b.x - a.x) * d, y: a.y + Math.sign(b.y - a.y) * d });
    }
    path.push(b);
  }
  return path.filter((p, i) => !i || !same(p, path[i - 1])).flatMap((p) => [p.x, p.y]);
}

/**
 * Drags one straight segment of a 90 degree wire sideways to `value` (a y for horizontal
 * segments, an x for vertical ones). The two ends stay on their pins.
 */
export function moveSegment(points: number[], index: number, value: number): number[] {
  const path = toPoints(points);
  const a = path[index];
  const b = path[index + 1];
  if (!a || !b || (a.x !== b.x && a.y !== b.y)) return points;
  const shift = (p: Point) => (a.y === b.y ? { x: p.x, y: value } : { x: value, y: p.y });
  const moved = [
    ...path.slice(0, index),
    ...(index === 0 ? [a] : []),
    shift(a),
    shift(b),
    ...(index === path.length - 2 ? [b] : []),
    ...path.slice(index + 2),
  ];
  return simplify(moved).flatMap((p) => [p.x, p.y]);
}

/** Recomputes the path of every wire attached to one of the changed components. */
export function rerouteWires(wires: Wire[], components: CircuitComponent[], changedId: string): Wire[] {
  const obstacles = obstaclesOf(components);
  return wires.map((wire) => {
    if (![wire.fromPin, wire.toPin].some((ref) => parsePinRef(ref).componentId === changedId)) return wire;
    const from = pinEnd(components, wire.fromPin);
    const to = pinEnd(components, wire.toPin);
    return from && to ? { ...wire, points: routeWire(wire.mode, from, wire.corners, to, obstacles) } : wire;
  });
}
