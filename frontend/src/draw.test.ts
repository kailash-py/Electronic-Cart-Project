import { beforeEach, describe, expect, it } from 'vitest';
import { netlist, netPins } from './circuit';
import { arcPoints, isClickShape, SHAPE_KINDS } from './drawing';
import { loadProject, newProject, serializeProject } from './project';
import { useEditorStore } from './store/editorStore';
import { record, resetHistory, undo } from './store/history';
import { useToolOptions } from './store/toolOptions';
import { moveSegment, pinRef, routeWire, splitPath } from './wiring/engine';

const store = () => useEditorStore.getState();

beforeEach(() => {
  newProject();
  useEditorStore.setState({ tool: 'select', snapEnabled: true });
  useToolOptions.setState({ wireMode: 'orthogonal', flagName: 'VCC', shapeDraft: null });
  resetHistory();
});

describe('wiring tools', () => {
  it('drags a segment while both ends stay put', () => {
    expect(moveSegment([0, 0, 100, 0], 0, 40)).toEqual([0, 0, 0, 40, 100, 40, 100, 0]);
    expect(moveSegment([0, 0, 0, 40, 100, 40, 100, 80], 1, 60)).toEqual([0, 0, 0, 60, 100, 60, 100, 80]);
  });

  it('routes at 45 degrees or straight', () => {
    const from = { x: 0, y: 0 };
    const to = { x: 100, y: 40 };
    expect(routeWire('45', from, [], to)).toEqual([0, 0, 40, 40, 100, 40]);
    expect(routeWire('free', from, [], to)).toEqual([0, 0, 100, 40]);
    expect(splitPath([0, 0, 100, 100], { x: 60, y: 40 })!.at).toEqual({ x: 50, y: 50 });
  });

  it('keeps the chosen routing and style on a wire', () => {
    useToolOptions.setState({ wireMode: 'free' });
    const a = store().addComponent('resistor', { x: 0, y: 0 });
    const b = store().addComponent('resistor', { x: 200, y: 100 });
    store().clickPin(pinRef(a, '1'));
    store().clickPin(pinRef(b, '1'));
    store().styleWire('wire_1', { color: '#ff0000' });
    store().moveComponent(b, { x: 300, y: 100 });
    expect(store().wires[0]).toMatchObject({ mode: 'free', color: '#ff0000' });
    expect(store().wires[0].points).toHaveLength(4);
  });

  it('connects a label or flag dropped on the middle of a wire', () => {
    const a = store().addComponent('resistor', { x: 0, y: 0 });
    const b = store().addComponent('resistor', { x: 200, y: 0 });
    store().clickPin(pinRef(a, '2'));
    store().clickPin(pinRef(b, '2'));
    useEditorStore.setState({ tool: 'netlabel' });
    store().clickWire('wire_1', { x: 100, y: 30 });
    const [net] = netlist(store().components, store().wires);
    expect(net.pins).toEqual(['R1.2', 'R2.2']);
    expect(net.name).toBe('NET1');
  });

  it('keeps each kind of ground on its own net and places +5V', () => {
    for (const tool of ['gnd', 'agnd', 'earth', 'v5'] as const) {
      useEditorStore.setState({ tool });
      store().clickCanvas({ x: store().components.length * 100, y: 0 });
    }
    expect(store().components.map((c) => c.value)).toEqual(['GND', 'AGND', 'EARTH', '+5V']);
    const [g, ag] = store().components;
    expect(netPins(store().components, store().wires, pinRef(g.id, '1'))).not.toContain(pinRef(ag.id, '1'));
  });

  it('erases by clicking', () => {
    const a = store().addComponent('resistor', { x: 0, y: 0 });
    const b = store().addComponent('resistor', { x: 200, y: 0 });
    store().clickPin(pinRef(a, '2'));
    store().clickPin(pinRef(b, '2'));
    useEditorStore.setState({ tool: 'erase' });
    store().clickWire('wire_1', { x: 100, y: 30 });
    expect(store().wires).toHaveLength(0);
    store().erase(a);
    expect(store().components.map((c) => c.id)).toEqual([b]);
  });

  it('places the chosen supply flag', () => {
    useToolOptions.setState({ flagName: '+5V' });
    store().addComponent('vcc', { x: 0, y: 0 });
    expect(store().components[0].value).toBe('+5V');
  });
});

describe('drawing tools', () => {
  const draw = (tool: 'rect' | 'line', x: number) => {
    useEditorStore.setState({ tool });
    store().startShape({ x: 0, y: 0 });
    store().dragShape({ x, y: x });
    store().endShape();
  };

  it('draws by dragging and ignores a plain click', () => {
    draw('rect', 0);
    draw('rect', 100);
    expect(store().shapes).toHaveLength(1);
    expect(store().shapes[0]).toMatchObject({ kind: 'rect', points: [0, 0, 100, 100] });
  });

  it('draws every drag tool and keeps it through save and open', () => {
    const dragged = SHAPE_KINDS.filter((k) => !isClickShape(k));
    for (const tool of dragged) {
      useEditorStore.setState({ tool });
      store().startShape({ x: 100, y: 100 });
      store().dragShape({ x: 160, y: 180 });
      store().endShape();
    }
    expect(store().shapes.map((s) => s.kind)).toEqual(dragged);
    // A circle grows from its centre.
    expect(store().shapes.find((s) => s.kind === 'circle')!.points).toEqual([0, 0, 200, 200]);
    const file = serializeProject();
    newProject();
    loadProject(file);
    expect(store().shapes).toHaveLength(dragged.length);
  });

  it('runs an arc through all three of its points', () => {
    const line = arcPoints([0, 0, 50, -50, 100, 0]);
    expect(Math.min(...line.filter((_, i) => i % 2))).toBeCloseTo(-50);
    expect(line.slice(-2)[0]).toBeCloseTo(100);
  });

  it('finishes an open polyline with two points', () => {
    useEditorStore.setState({ tool: 'polyline' });
    store().clickCanvas({ x: 0, y: 0 });
    store().clickCanvas({ x: 90, y: 40 });
    store().finishDrawing();
    expect(store().shapes[0]).toMatchObject({ kind: 'polyline', points: [0, 0, 90, 40] });
  });

  it('closes a clicked polygon', () => {
    useEditorStore.setState({ tool: 'polygon' });
    for (const [x, y] of [[0, 0], [100, 0], [50, 80], [50, 80]]) store().clickCanvas({ x, y });
    store().finishDrawing();
    expect(store().shapes[0].points).toEqual([0, 0, 100, 0, 50, 80]);
  });

  it('can be deleted, undone, saved per sheet and reopened', () => {
    draw('line', 100);
    record();
    useEditorStore.setState({ selectedId: 'shape_1' });
    store().deleteSelected();
    record();
    undo();
    expect(store().shapes).toHaveLength(1);
    store().addSheet();
    const file = serializeProject();
    newProject();
    loadProject(file);
    store().switchSheet('sheet_1');
    expect(store().shapes[0].kind).toBe('line');
  });
});
