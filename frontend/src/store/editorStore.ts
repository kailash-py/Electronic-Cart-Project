import { create } from 'zustand';
import { cartKey, countByKey, neededFor } from '../cart/cart';
import { clampScale, rotateBounds, snap, symbolBounds, zoomAt, type Point, type View } from '../geometry';
import { getDef, getSymbol } from '../library/catalog';
import {
  obstaclesOf,
  parsePinRef,
  pinEnd,
  pinRef,
  rerouteWires,
  route,
  splitPath,
} from '../wiring/engine';

export interface CircuitComponent {
  id: string;
  type: string;
  x: number;
  y: number;
  rotation: number;
  value: string;
  /** Reference designator shown on the canvas, e.g. R1. Empty for net items. */
  ref: string;
}

export interface Wire {
  id: string;
  fromPin: string;
  toPin: string;
  /** Flat [x1, y1, x2, y2, ...] path with only horizontal and vertical segments. */
  points: number[];
  /** Corners the path must pass through, even after parts move. */
  corners: Point[];
}

/** A bus is drawn freehand and is not attached to pins. */
export interface Bus {
  id: string;
  points: number[];
}

export type Tool =
  | 'select'
  | 'wire'
  | 'bus'
  | 'junction'
  | 'netlabel'
  | 'netport'
  | 'vcc'
  | 'gnd'
  | 'noconnect'
  | 'busentry'
  | 'text';

/** Tools that drop one item where you click. */
export const PLACE_TOOLS: Tool[] = ['netlabel', 'netport', 'vcc', 'gnd', 'noconnect', 'busentry', 'text'];

export interface Size {
  width: number;
  height: number;
}

interface EditorState {
  projectName: string;
  components: CircuitComponent[];
  wires: Wire[];
  buses: Bus[];
  tool: Tool;
  /** Wire being drawn. */
  draft: { fromPin: string; corners: Point[] } | null;
  /** Points of the bus being drawn. */
  busDraft: Point[];
  /** +/- adjustment to the cart quantity, per cart key. */
  cartExtras: Record<string, number>;
  selectedId: string | null;
  view: View;
  canvasSize: Size;
  snapEnabled: boolean;

  addComponent: (type: string, position: Point) => string;
  moveComponent: (id: string, position: Point) => void;
  setValue: (id: string, value: string) => void;
  rotateSelected: () => void;
  /** Deletes the selected component (with its wires), wire or bus. */
  deleteSelected: () => void;
  select: (id: string | null) => void;
  setTool: (tool: Tool) => void;
  /** Starts a wire at this pin, or finishes the one being drawn. */
  clickPin: (ref: string) => void;
  /** Connects to the middle of a wire by adding a junction there. */
  clickWire: (wireId: string, at: Point) => void;
  /** A click on empty canvas; what it does depends on the tool. */
  clickCanvas: (at: Point) => void;
  /** Ends a dangling wire at its last corner, or completes the bus. */
  finishDrawing: () => void;
  cancelDrawing: () => void;
  /** Esc: cancels drawing, then returns to the select tool, then deselects. */
  escape: () => void;
  changeQuantity: (key: string, delta: number) => void;
  setProjectName: (name: string) => void;
  setView: (view: View) => void;
  setCanvasSize: (size: Size) => void;
  /** Zooms about `anchor` (screen px); defaults to the middle of the canvas. */
  zoom: (factor: number, anchor?: Point) => void;
  fitToContent: () => void;
  toggleSnap: () => void;
}

/** Lowest free number for a prefix, so ids and designators are never duplicated. */
function nextNumber(used: string[], prefix: string): number {
  const taken = new Set(used);
  let n = 1;
  while (taken.has(`${prefix}${n}`)) n += 1;
  return n;
}

const nextId = (items: { id: string }[], prefix: string) =>
  `${prefix}${nextNumber(items.map((i) => i.id), prefix)}`;

function createComponent(components: CircuitComponent[], type: string, at: Point): CircuitComponent {
  const def = getDef(type);
  let value = def.value;
  // Each new label or port gets its own net name.
  if (type === 'netlabel' || type === 'netport') {
    const stem = value.replace(/\d+$/, '');
    value = `${stem}${nextNumber(components.map((c) => c.value), stem)}`;
  }
  return {
    id: nextId(components, 'comp_'),
    type,
    x: at.x,
    y: at.y,
    rotation: 0,
    value,
    ref: def.prefix ? `${def.prefix}${nextNumber(components.map((c) => c.ref), def.prefix)}` : '',
  };
}

/** Junctions only exist to join wires, so one without any wire is removed. */
function pruneJunctions(components: CircuitComponent[], wires: Wire[], keep?: string): CircuitComponent[] {
  const used = new Set(wires.flatMap((w) => [w.fromPin, w.toPin]));
  if (keep) used.add(keep);
  return components.filter((c) => c.type !== 'junction' || used.has(pinRef(c.id, '1')));
}

/** Never leave spares for a part that is gone, or a negative quantity. */
function tidyExtras(extras: Record<string, number>, components: CircuitComponent[]) {
  const out: Record<string, number> = {};
  for (const [key, extra] of Object.entries(extras)) {
    const used = countByKey(components, key);
    if (used) out[key] = Math.max(extra, -neededFor(key, used));
  }
  return out;
}

export const useEditorStore = create<EditorState>()((set, get) => {
  function connect(fromPin: string, toPin: string) {
    const { components, wires, draft } = get();
    const corners = draft?.corners ?? [];
    const joined = wires.some(
      (w) => (w.fromPin === fromPin && w.toPin === toPin) || (w.fromPin === toPin && w.toPin === fromPin),
    );
    const from = pinEnd(components, fromPin);
    const to = pinEnd(components, toPin);
    if (fromPin === toPin || joined || !from || !to) {
      set({ draft: null, components: pruneJunctions(components, wires) });
      return;
    }
    const wire: Wire = {
      id: nextId(wires, 'wire_'),
      fromPin,
      toPin,
      corners,
      points: route(from, corners, to, obstaclesOf(components)),
    };
    set({ wires: [...wires, wire], draft: null });
  }

  /** Adds a junction component and returns its pin. */
  function addJunction(at: Point) {
    const { components } = get();
    const junction = createComponent(components, 'junction', at);
    set({ components: [...components, junction] });
    return pinRef(junction.id, '1');
  }

  return {
    projectName: 'Untitled circuit',
    components: [],
    wires: [],
    buses: [],
    tool: 'select',
    draft: null,
    busDraft: [],
    cartExtras: {},
    selectedId: null,
    view: { x: 0, y: 0, scale: 1 },
    canvasSize: { width: 0, height: 0 },
    snapEnabled: true,

    addComponent: (type, position) => {
      const { components, snapEnabled } = get();
      const place = snapEnabled ? snap : Math.round;
      const component = createComponent(components, type, { x: place(position.x), y: place(position.y) });
      set({ components: [...components, component], selectedId: component.id });
      return component.id;
    },

    moveComponent: (id, position) =>
      set((s) => {
        const components = s.components.map((c) => (c.id === id ? { ...c, x: position.x, y: position.y } : c));
        return { components, wires: rerouteWires(s.wires, components, id) };
      }),

    setValue: (id, value) =>
      set((s) => {
        const before = s.components.find((c) => c.id === id);
        if (!before) return s;
        const components = s.components.map((c) => (c.id === id ? { ...c, value } : c));
        // Spares follow the part when the only one of its kind changes value.
        const cartExtras = { ...s.cartExtras };
        const oldKey = cartKey(before);
        if (oldKey in cartExtras && !countByKey(components, oldKey)) {
          cartExtras[cartKey({ type: before.type, value })] = cartExtras[oldKey];
          delete cartExtras[oldKey];
        }
        return { components, cartExtras };
      }),

    rotateSelected: () =>
      set((s) => {
        const id = s.selectedId;
        if (!id || !s.components.some((c) => c.id === id)) return s;
        const components = s.components.map((c) => (c.id === id ? { ...c, rotation: (c.rotation + 90) % 360 } : c));
        return { components, wires: rerouteWires(s.wires, components, id) };
      }),

    deleteSelected: () =>
      set((s) => {
        const id = s.selectedId;
        if (!id) return s;
        const attached = (ref: string) => parsePinRef(ref).componentId === id;
        const wires = s.wires.filter((w) => w.id !== id && !attached(w.fromPin) && !attached(w.toPin));
        const components = pruneJunctions(
          s.components.filter((c) => c.id !== id),
          wires,
        );
        return {
          components,
          wires,
          buses: s.buses.filter((b) => b.id !== id),
          cartExtras: tidyExtras(s.cartExtras, components),
          draft: s.draft && attached(s.draft.fromPin) ? null : s.draft,
          selectedId: null,
        };
      }),

    select: (selectedId) => set({ selectedId }),

    setTool: (tool) => {
      get().cancelDrawing();
      set({ tool, selectedId: null });
    },

    clickPin: (ref) => {
      const { tool, draft, components } = get();
      if (tool === 'bus') return;
      if (tool === 'junction') return;
      if (PLACE_TOOLS.includes(tool)) {
        const end = pinEnd(components, ref);
        if (end) get().addComponent(tool, end);
        return;
      }
      if (!draft) set({ draft: { fromPin: ref, corners: [] }, selectedId: null });
      else connect(draft.fromPin, ref);
    },

    clickWire: (wireId, at) => {
      const { tool, draft, wires, components } = get();
      const wire = wires.find((w) => w.id === wireId);
      if (!wire) return;
      if (PLACE_TOOLS.includes(tool)) {
        get().addComponent(tool, at);
        return;
      }
      if (tool === 'bus') return;
      if (tool === 'select' && !draft) {
        set({ selectedId: wireId });
        return;
      }
      const split = splitPath(wire.points, at);
      if (!split) return;

      // Clicking on the end of a wire means its pin; anywhere else gets a junction.
      const [x1, y1] = wire.points;
      const [x2, y2] = wire.points.slice(-2);
      let target: string;
      if (split.at.x === x1 && split.at.y === y1) target = wire.fromPin;
      else if (split.at.x === x2 && split.at.y === y2) target = wire.toPin;
      else {
        const junction = createComponent(components, 'junction', split.at);
        target = pinRef(junction.id, '1');
        const first: Wire = { ...wire, toPin: target, corners: split.before, points: split.head };
        const second: Wire = {
          id: nextId(wires, 'wire_'),
          fromPin: target,
          toPin: wire.toPin,
          corners: split.after,
          points: split.tail,
        };
        set({
          components: [...components, junction],
          wires: [...wires.map((w) => (w.id === wireId ? first : w)), second],
        });
      }
      if (tool === 'junction') return;
      if (draft) connect(draft.fromPin, target);
      else set({ draft: { fromPin: target, corners: [] } });
    },

    clickCanvas: (at) => {
      const { tool, draft, busDraft } = get();
      if (tool === 'bus') {
        const last = busDraft[busDraft.length - 1];
        // A diagonal click becomes a horizontal step followed by a vertical one.
        const elbow = last && last.x !== at.x && last.y !== at.y ? [{ x: at.x, y: last.y }] : [];
        set({ busDraft: [...busDraft, ...elbow, at] });
      } else if (PLACE_TOOLS.includes(tool)) {
        get().addComponent(tool, at);
      } else if (draft) {
        set({ draft: { ...draft, corners: [...draft.corners, at] } });
      } else if (tool === 'wire') {
        set({ draft: { fromPin: addJunction(at), corners: [] } });
      }
    },

    finishDrawing: () => {
      const { draft, busDraft, buses } = get();
      if (busDraft.length) {
        const points = busDraft.filter((p, i) => !i || p.x !== busDraft[i - 1].x || p.y !== busDraft[i - 1].y);
        set({
          busDraft: [],
          buses:
            points.length > 1
              ? [...buses, { id: nextId(buses, 'bus_'), points: points.flatMap((p) => [p.x, p.y]) }]
              : buses,
        });
        return;
      }
      if (!draft || !draft.corners.length) return;
      const end = draft.corners[draft.corners.length - 1];
      // Drop repeated clicks on the end point, which is what a double-click produces.
      const corners = draft.corners.filter((c) => c.x !== end.x || c.y !== end.y);
      const start = pinEnd(get().components, draft.fromPin);
      if (!corners.length && start?.x === end.x && start.y === end.y) {
        get().cancelDrawing();
        return;
      }
      set({ draft: { ...draft, corners } });
      connect(draft.fromPin, addJunction(end));
    },

    cancelDrawing: () =>
      set((s) => ({ draft: null, busDraft: [], components: pruneJunctions(s.components, s.wires) })),

    escape: () => {
      const { draft, busDraft, tool } = get();
      if (draft || busDraft.length) get().cancelDrawing();
      else if (tool !== 'select') set({ tool: 'select' });
      else set({ selectedId: null });
    },

    changeQuantity: (key, delta) =>
      set((s) => {
        const needed = neededFor(key, countByKey(s.components, key));
        // The quantity (needed + extra) can never go below zero.
        const extra = Math.max(-needed, (s.cartExtras[key] ?? 0) + delta);
        return { cartExtras: { ...s.cartExtras, [key]: extra } };
      }),

    setProjectName: (projectName) => set({ projectName }),
    setView: (view) => set({ view }),
    setCanvasSize: (canvasSize) => set({ canvasSize }),

    zoom: (factor, anchor) =>
      set((s) => ({
        view: zoomAt(s.view, anchor ?? { x: s.canvasSize.width / 2, y: s.canvasSize.height / 2 }, factor),
      })),

    fitToContent: () => {
      const { components, canvasSize } = get();
      if (!components.length) {
        set({ view: { x: 0, y: 0, scale: 1 } });
        return;
      }
      const boxes = components.map((c) => {
        const b = rotateBounds(symbolBounds(getSymbol(c.type, c.value)), c.rotation);
        return { left: c.x + b.x, top: c.y + b.y, right: c.x + b.x + b.width, bottom: c.y + b.y + b.height };
      });
      const left = Math.min(...boxes.map((b) => b.left));
      const top = Math.min(...boxes.map((b) => b.top));
      const right = Math.max(...boxes.map((b) => b.right));
      const bottom = Math.max(...boxes.map((b) => b.bottom));
      const margin = 80;
      const scale = clampScale(
        Math.min(2, canvasSize.width / (right - left + margin * 2), canvasSize.height / (bottom - top + margin * 2)),
      );
      set({
        view: {
          scale,
          x: canvasSize.width / 2 - ((left + right) / 2) * scale,
          y: canvasSize.height / 2 - ((top + bottom) / 2) * scale,
        },
      });
    },

    toggleSnap: () => set((s) => ({ snapEnabled: !s.snapEnabled })),
  };
});
