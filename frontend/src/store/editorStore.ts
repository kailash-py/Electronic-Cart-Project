import { create } from 'zustand';
import { loadSettings, saveSettings, sheetPixels, type CanvasSettings } from '../canvasSettings';
import { cartKey, countByKey, neededFor } from '../cart/cart';
import { clampScale, orientBounds, snap, symbolBounds, turned, zoomAt, type Point, type Turn, type View } from '../geometry';
import { getDef, getSymbol } from '../library/catalog';
import {
  obstaclesOf,
  parsePinRef,
  pinEnd,
  pinRef,
  rerouteWires,
  moveSegment,
  routeWire,
  splitPath,
} from '../wiring/engine';
import {
  dragPoints,
  isClickShape,
  isShapeKind,
  isStroke,
  isTooSmall,
  movePoints,
  type Shape,
  type ShapeKind,
} from '../drawing';
import { useToolOptions, type WireMode } from './toolOptions';
import { contentOf, everyComponent, FIRST_SHEET, showSheet, type Content, type SheetInfo } from './sheets';

export interface CircuitComponent {
  id: string;
  type: string;
  x: number;
  y: number;
  rotation: number;
  value: string;
  /** Reference designator shown on the canvas, e.g. R1. Empty for net items. */
  ref: string;
  mirrored?: boolean;
  /** A locked part cannot be moved, turned or deleted. */
  locked?: boolean;
  /** The user's own name for the part, e.g. "Current limiter". */
  name?: string;
  footprint?: string;
  partNumber?: string;
  notes?: string;
}

export type ComponentDetails = Partial<
  Pick<CircuitComponent, 'ref' | 'name' | 'footprint' | 'partNumber' | 'notes' | 'locked'>
>;

export interface Wire {
  id: string;
  fromPin: string;
  toPin: string;
  /** Flat [x1, y1, x2, y2, ...] path with only horizontal and vertical segments. */
  points: number[];
  /** Corners the path must pass through, even after parts move. */
  corners: Point[];
  /** 90 degree when absent. */
  mode?: WireMode;
  /** Own colour, thickness and dashing; the canvas theme applies when absent. */
  color?: string;
  width?: number;
  dashed?: boolean;
}

export type WireStyle = Pick<Wire, 'color' | 'width' | 'dashed'>;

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
  | 'text'
  | 'v5'
  | 'agnd'
  | 'earth'
  | 'probe'
  | 'highlight'
  | 'erase'
  | ShapeKind;

/** Tools that drop one item where you click. */
export const PLACE_TOOLS: Tool[] = [
  'netlabel',
  'netport',
  'vcc',
  'v5',
  'gnd',
  'agnd',
  'earth',
  'probe',
  'noconnect',
  'busentry',
  'text',
];

/** Flags that only work when they are electrically on the wire under them. */
const CONNECTING: Tool[] = ['netlabel', 'netport', 'vcc', 'v5', 'gnd', 'agnd', 'earth', 'probe'];

export interface Size {
  width: number;
  height: number;
}

interface EditorState {
  projectName: string;
  sheets: SheetInfo[];
  activeSheet: string;
  /** Contents of the sheets that are not on screen. */
  stash: Record<string, Content>;
  components: CircuitComponent[];
  wires: Wire[];
  buses: Bus[];
  shapes: Shape[];
  /** Restyles one wire. */
  styleWire: (id: string, style: WireStyle) => void;
  /** Drags a segment of `from`, the wire's path when the drag began. */
  moveWireSegment: (id: string, from: number[], index: number, value: number) => void;
  /** Deletes one part, wire, bus or shape. */
  erase: (id: string) => void;
  updateShape: (id: string, changes: Partial<Omit<Shape, 'id' | 'kind'>>) => void;
  duplicateShape: (id: string) => void;
  /** Press, drag and release of a drawing tool. */
  startShape: (at: Point) => void;
  dragShape: (at: Point) => void;
  endShape: () => void;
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
  settings: CanvasSettings;

  addComponent: (type: string, position: Point) => string;
  moveComponent: (id: string, position: Point) => void;
  setValue: (id: string, value: string) => void;
  rotateSelected: () => void;
  /** Rotates or mirrors the selected part. */
  transformSelected: (turn: Turn) => void;
  updateComponent: (id: string, details: ComponentDetails) => void;
  /** Deletes the selected component (with its wires), wire or bus. */
  deleteSelected: () => void;
  select: (id: string | null) => void;
  addSheet: () => void;
  switchSheet: (id: string) => void;
  renameSheet: (id: string, name: string) => void;
  deleteSheet: (id: string) => void;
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
  updateSettings: (patch: Partial<CanvasSettings>) => void;
  /** Shows the whole drawing sheet. */
  fitSheet: () => void;
  /** Places a copy of a part, keeping its value and rotation. */
  pasteComponent: (source: CircuitComponent, at: Point) => void;
  /** Selects a part and brings it to the middle of the canvas. */
  focusOn: (id: string) => void;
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
  let value = type === 'vcc' ? useToolOptions.getState().flagName.trim() || def.value : def.value;
  // Each new label or port gets its own net name.
  if (type === 'netlabel' || type === 'netport' || type === 'probe') {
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
      mode: useToolOptions.getState().wireMode,
      points: routeWire(useToolOptions.getState().wireMode, from, corners, to, obstaclesOf(components)),
    };
    set({ wires: [...wires, wire], draft: null });
  }

  /** Adds a junction component and returns its pin. */
  function addJunction(at: Point) {
    const { components } = get();
    // Ids and designators are unique across all sheets.
    const junction = createComponent(everyComponent(get()), 'junction', at);
    set({ components: [...components, junction] });
    return pinRef(junction.id, '1');
  }

  /** Drops whatever the placing tool stands for. */
  function placeWith(tool: Tool, at: Point) {
    if (tool !== 'v5') {
      get().addComponent(tool, at);
      return;
    }
    const id = get().addComponent('vcc', at);
    get().setValue(id, '+5V');
  }

  /** Cuts a wire at `at` with a junction, unless that is one of its ends, and returns the pin there. */
  function tapWire(wire: Wire, at: Point): { pin: string; at: Point } | null {
    const split = splitPath(wire.points, at);
    if (!split) return null;
    const [x1, y1] = wire.points;
    const [x2, y2] = wire.points.slice(-2);
    if (split.at.x === x1 && split.at.y === y1) return { pin: wire.fromPin, at: split.at };
    if (split.at.x === x2 && split.at.y === y2) return { pin: wire.toPin, at: split.at };

    const { components, wires } = get();
    const junction = createComponent(everyComponent(get()), 'junction', split.at);
    const pin = pinRef(junction.id, '1');
    const first: Wire = { ...wire, toPin: pin, corners: split.before, points: split.head };
    const second: Wire = {
      ...wire,
      id: nextId(wires, 'wire_'),
      fromPin: pin,
      corners: split.after,
      points: split.tail,
    };
    set({
      components: [...components, junction],
      wires: [...wires.map((w) => (w.id === wire.id ? first : w)), second],
    });
    return { pin, at: split.at };
  }

  return {
    projectName: 'Untitled circuit',
    sheets: [FIRST_SHEET],
    activeSheet: FIRST_SHEET.id,
    stash: {},
    components: [],
    wires: [],
    buses: [],
    shapes: [],
    tool: 'select',

    styleWire: (id, style) => set((s) => ({ wires: s.wires.map((w) => (w.id === id ? { ...w, ...style } : w)) })),

    moveWireSegment: (id, from, index, value) =>
      set((s) => {
        const points = moveSegment(from, index, value);
        // The bends become fixed corners, so the shape survives moving parts.
        const corners = Array.from({ length: points.length / 2 - 2 }, (_, i) => ({
          x: points[i * 2 + 2],
          y: points[i * 2 + 3],
        }));
        return { wires: s.wires.map((w) => (w.id === id ? { ...w, points, corners } : w)) };
      }),

    updateShape: (id, changes) => set((s) => ({ shapes: s.shapes.map((i) => (i.id === id ? { ...i, ...changes } : i)) })),

    duplicateShape: (id) => {
      const source = get().shapes.find((i) => i.id === id);
      if (!source) return;
      const copy = { ...source, id: nextId(get().shapes, 'shape_'), points: movePoints(source.points, { x: 20, y: 20 }) };
      set({ shapes: [...get().shapes, copy], selectedId: copy.id });
    },

    startShape: (at) => {
      const { tool } = get();
      // Polygons and polylines are built from clicks instead.
      if (!isShapeKind(tool) || isClickShape(tool)) return;
      const points = isStroke(tool) ? [at.x, at.y] : [at.x, at.y, at.x, at.y];
      useToolOptions.setState({ shapeDraft: { kind: tool, points } });
    },

    dragShape: (at) => {
      const draft = useToolOptions.getState().shapeDraft;
      if (!draft || isClickShape(draft.kind)) return;
      useToolOptions.setState({ shapeDraft: { ...draft, points: dragPoints(draft.kind, draft.points, at) } });
    },

    endShape: () => {
      const { shapeDraft, style } = useToolOptions.getState();
      if (!shapeDraft || isClickShape(shapeDraft.kind)) return;
      useToolOptions.setState({ shapeDraft: null });
      if (isTooSmall(shapeDraft.points)) return;
      set((s) => ({
        shapes: [...s.shapes, { ...style, ...shapeDraft, id: nextId(s.shapes, 'shape_') }],
      }));
    },
    draft: null,
    busDraft: [],
    cartExtras: {},
    selectedId: null,
    view: { x: 30, y: 30, scale: 1 },
    canvasSize: { width: 0, height: 0 },
    snapEnabled: true,
    settings: loadSettings(),

    addComponent: (type, position) => {
      const { components, snapEnabled, settings } = get();
      const place = (v: number) => (snapEnabled ? snap(v, settings.snapSize) : Math.round(v));
      const component = createComponent(everyComponent(get()), type, { x: place(position.x), y: place(position.y) });
      set({ components: [...components, component], selectedId: component.id });
      return component.id;
    },

    moveComponent: (id, position) =>
      set((s) => {
        if (s.components.find((c) => c.id === id)?.locked) return s;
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
        if (oldKey in cartExtras && !countByKey(everyComponent({ ...s, components }), oldKey)) {
          cartExtras[cartKey({ type: before.type, value })] = cartExtras[oldKey];
          delete cartExtras[oldKey];
        }
        return { components, cartExtras };
      }),

    rotateSelected: () => get().transformSelected('cw'),

    transformSelected: (turn) =>
      set((s) => {
        const id = s.selectedId;
        const part = s.components.find((c) => c.id === id);
        if (!id || !part || part.locked) return s;
        const components = s.components.map((c) => (c.id === id ? { ...c, ...turned(c, turn) } : c));
        return { components, wires: rerouteWires(s.wires, components, id) };
      }),

    updateComponent: (id, details) =>
      set((s) => ({ components: s.components.map((c) => (c.id === id ? { ...c, ...details } : c)) })),

    deleteSelected: () =>
      set((s) => {
        const id = s.selectedId;
        if (!id || s.components.find((c) => c.id === id)?.locked) return s;
        const attached =(ref: string) => parsePinRef(ref).componentId === id;
        const wires = s.wires.filter((w) => w.id !== id && !attached(w.fromPin) && !attached(w.toPin));
        const components = pruneJunctions(
          s.components.filter((c) => c.id !== id),
          wires,
        );
        return {
          components,
          wires,
          buses: s.buses.filter((b) => b.id !== id),
          shapes: s.shapes.filter((i) => i.id !== id),
          cartExtras: tidyExtras(s.cartExtras, everyComponent({ ...s, components })),
          draft: s.draft && attached(s.draft.fromPin) ? null : s.draft,
          selectedId: null,
        };
      }),

    erase: (id) => {
      set({ selectedId: id });
      get().deleteSelected();
      // A locked part survives, but should not stay selected under the eraser.
      set({ selectedId: null });
    },

    select: (selectedId) => set({ selectedId }),

    addSheet: () => {
      get().cancelDrawing();
      const s = get();
      const n = nextNumber(s.sheets.map((i) => i.id), 'sheet_');
      const sheet = { id: `sheet_${n}`, name: `Sheet_${n}` };
      set({ ...showSheet(s, sheet.id), sheets: [...s.sheets, sheet], selectedId: null });
    },

    switchSheet: (id) => {
      if (id === get().activeSheet || !get().sheets.some((i) => i.id === id)) return;
      get().cancelDrawing();
      set({ ...showSheet(get(), id), selectedId: null });
    },

    renameSheet: (id, name) =>
      set((s) => ({ sheets: s.sheets.map((i) => (i.id === id && name.trim() ? { ...i, name: name.trim() } : i)) })),

    deleteSheet: (id) => {
      const { sheets, activeSheet } = get();
      const index = sheets.findIndex((i) => i.id === id);
      if (sheets.length < 2 || index < 0) return;
      if (id === activeSheet) get().switchSheet(sheets[index ? index - 1 : 1].id);
      set((s) => {
        const stash = { ...s.stash };
        delete stash[id];
        const next = { ...s, stash, sheets: s.sheets.filter((i) => i.id !== id) };
        return { stash, sheets: next.sheets, cartExtras: tidyExtras(s.cartExtras, everyComponent(next)) };
      });
    },

    setTool: (tool) => {
      get().cancelDrawing();
      set({ tool, selectedId: null });
    },

    clickPin: (ref) => {
      const { tool, draft, components } = get();
      if (tool === 'bus') return;
      if (tool === 'junction' || tool === 'erase') return;
      if (tool === 'highlight') {
        useToolOptions.setState({ netRef: ref });
        return;
      }
      if (PLACE_TOOLS.includes(tool)) {
        const end = pinEnd(components, ref);
        if (end) placeWith(tool, end);
        return;
      }
      if (!draft) set({ draft: { fromPin: ref, corners: [] }, selectedId: null });
      else connect(draft.fromPin, ref);
    },

    clickWire: (wireId, at) => {
      const { tool, draft, wires } = get();
      const wire = wires.find((w) => w.id === wireId);
      if (!wire) return;
      if (tool === 'erase') {
        get().erase(wireId);
        return;
      }
      if (tool === 'highlight') {
        useToolOptions.setState({ netRef: wire.fromPin });
        return;
      }
      if (PLACE_TOOLS.includes(tool)) {
        const tap = CONNECTING.includes(tool) ? tapWire(wire, at) : null;
        placeWith(tool, tap?.at ?? at);
        return;
      }
      if (tool === 'bus') return;
      if (tool === 'select' && !draft) {
        set({ selectedId: wireId });
        return;
      }
      // Clicking on the end of a wire means its pin; anywhere else gets a junction.
      const tap = tapWire(wire, at);
      if (!tap || tool === 'junction') return;
      if (draft) connect(draft.fromPin, tap.pin);
      else set({ draft: { fromPin: tap.pin, corners: [] } });
    },

    clickCanvas: (at) => {
      const { tool, draft, busDraft } = get();
      if (isShapeKind(tool)) {
        if (!isClickShape(tool)) return;
        const before = useToolOptions.getState().shapeDraft?.points ?? [];
        useToolOptions.setState({ shapeDraft: { kind: tool, points: [...before, at.x, at.y] } });
      } else if (tool === 'highlight') {
        useToolOptions.setState({ netRef: null });
      } else if (tool === 'bus') {
        const last = busDraft[busDraft.length - 1];
        // A diagonal click becomes a horizontal step followed by a vertical one.
        const elbow = last && last.x !== at.x && last.y !== at.y ? [{ x: at.x, y: last.y }] : [];
        set({ busDraft: [...busDraft, ...elbow, at] });
      } else if (PLACE_TOOLS.includes(tool)) {
        placeWith(tool, at);
      } else if (draft) {
        set({ draft: { ...draft, corners: [...draft.corners, at] } });
      } else if (tool === 'wire') {
        set({ draft: { fromPin: addJunction(at), corners: [] } });
      }
    },

    finishDrawing: () => {
      const { draft, busDraft, buses } = get();
      const { shapeDraft, style } = useToolOptions.getState();
      if (shapeDraft && isClickShape(shapeDraft.kind)) {
        // Drop the repeated point of a double-click.
        const p = shapeDraft.points;
        const points = p.filter((_, i) => i < 2 || p[i - (i % 2)] !== p[i - (i % 2) - 2] || p[i - (i % 2) + 1] !== p[i - (i % 2) - 1]);
        useToolOptions.setState({ shapeDraft: null });
        const { kind } = shapeDraft;
        if (points.length >= (kind === 'polygon' ? 6 : 4)) {
          set((s) => ({ shapes: [...s.shapes, { ...style, kind, points, id: nextId(s.shapes, 'shape_') }] }));
        }
        return;
      }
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

    cancelDrawing: () => {
      useToolOptions.setState({ shapeDraft: null, netRef: null });
      set((s) => ({ draft: null, busDraft: [], components: pruneJunctions(s.components, s.wires) }));
    },

    escape: () => {
      const { draft, busDraft, tool } = get();
      if (draft || busDraft.length || useToolOptions.getState().shapeDraft) get().cancelDrawing();
      else if (tool !== 'select') set({ tool: 'select' });
      else set({ selectedId: null });
    },

    changeQuantity: (key, delta) =>
      set((s) => {
        const needed = neededFor(key, countByKey(everyComponent(s), key));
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
      const { components, shapes, canvasSize } = get();
      if (!components.length && !shapes.length) {
        set({ view: { x: 0, y: 0, scale: 1 } });
        return;
      }
      const boxes = components.map((c) => {
        const b = orientBounds(symbolBounds(getSymbol(c.type, c.value)), c);
        return { left: c.x + b.x, top: c.y + b.y, right: c.x + b.x + b.width, bottom: c.y + b.y + b.height };
      });
      for (const { points } of shapes) {
        const xs = points.filter((_, i) => i % 2 === 0);
        const ys = points.filter((_, i) => i % 2 === 1);
        boxes.push({ left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) });
      }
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

    updateSettings: (patch) => {
      const settings = { ...get().settings, ...patch };
      saveSettings(settings);
      set({ settings });
    },

    pasteComponent: (source, at) => {
      if (source.type === 'junction') return;
      const id = get().addComponent(source.type, at);
      set((s) => ({
        components: s.components.map((c) =>
          c.id === id
            ? {
                ...c,
                value: source.value,
                rotation: source.rotation,
                mirrored: source.mirrored,
                name: source.name,
                footprint: source.footprint,
                partNumber: source.partNumber,
                notes: source.notes,
              }
            : c,
        ),
      }));
    },

    focusOn: (id) => {
      const home = get().sheets.find((i) => contentOf(get(), i.id).components.some((c) => c.id === id));
      if (home) get().switchSheet(home.id);
      const { components, canvasSize, view } = get();
      const c = components.find((item) => item.id === id);
      if (!c) return;
      const scale = Math.max(1, view.scale);
      set({
        selectedId: id,
        view: { scale, x: canvasSize.width / 2 - c.x * scale, y: canvasSize.height / 2 - c.y * scale },
      });
    },

    fitSheet: () => {
      const { canvasSize, settings } = get();
      const sheet = sheetPixels(settings.sheetSize);
      const scale = clampScale(
        Math.min(canvasSize.width / (sheet.width + 40), canvasSize.height / (sheet.height + 40)),
      );
      set({
        view: {
          scale,
          x: (canvasSize.width - sheet.width * scale) / 2,
          y: (canvasSize.height - sheet.height * scale) / 2,
        },
      });
    },
  };
});
