import { beforeEach, describe, expect, it } from 'vitest';
import { assemblyEstimate, buildCart } from './cart/cart';
import { CATALOG } from './library/catalog';
import { useEditorStore } from './store/editorStore';
import { TOOLS } from './tools';
import { pinEnd, splitPath } from './wiring/engine';

const store = () => useEditorStore.getState();

beforeEach(() => {
  useEditorStore.setState({
    components: [],
    wires: [],
    buses: [],
    tool: 'select',
    draft: null,
    busDraft: [],
    cartExtras: {},
    selectedId: null,
    snapEnabled: true,
  });
});

/** Every wire starts and ends on its pins and only has horizontal or vertical segments. */
function expectAttached() {
  for (const wire of store().wires) {
    const from = pinEnd(store().components, wire.fromPin)!;
    const to = pinEnd(store().components, wire.toPin)!;
    expect(wire.points.slice(0, 2)).toEqual([from.x, from.y]);
    expect(wire.points.slice(-2)).toEqual([to.x, to.y]);
    for (let i = 2; i < wire.points.length; i += 2) {
      expect(wire.points[i] === wire.points[i - 2] || wire.points[i + 1] === wire.points[i - 1]).toBe(true);
    }
  }
}

const connect = () => {
  store().addComponent('resistor', { x: 100, y: 100 });
  store().addComponent('led', { x: 300, y: 200 });
  store().clickPin('comp_1.pin2');
  store().clickPin('comp_2.pin1');
};

const junctions = () => store().components.filter((c) => c.type === 'junction');

describe('wiring', () => {
  it('connects two pins with a 90-degree wire', () => {
    connect();
    expect(store().wires).toHaveLength(1);
    expect(store().wires[0]).toMatchObject({ id: 'wire_1', fromPin: 'comp_1.pin2', toPin: 'comp_2.pin1' });
    expectAttached();
  });

  it('keeps wires attached when parts move and rotate', () => {
    connect();
    store().moveComponent('comp_1', { x: 500, y: 20 });
    expectAttached();
    store().select('comp_2');
    store().rotateSelected();
    expectAttached();
  });

  it('passes through clicked corners', () => {
    store().addComponent('resistor', { x: 100, y: 100 });
    store().addComponent('resistor', { x: 300, y: 100 });
    store().clickPin('comp_1.pin2');
    store().clickCanvas({ x: 200, y: 300 });
    store().clickPin('comp_2.pin2');
    const hit = splitPath(store().wires[0].points, { x: 200, y: 300 })!;
    expect(hit.at).toEqual({ x: 200, y: 300 });
    expectAttached();
  });

  it('ignores duplicate wires and self-connections', () => {
    connect();
    store().clickPin('comp_2.pin1');
    store().clickPin('comp_1.pin2');
    store().clickPin('comp_1.pin1');
    store().clickPin('comp_1.pin1');
    expect(store().wires).toHaveLength(1);
    expect(store().draft).toBeNull();
  });

  it('branches off the middle of a wire with a junction', () => {
    connect();
    store().addComponent('capacitor', { x: 500, y: 100 });
    store().setTool('wire');
    store().clickPin('comp_3.pin1');
    const [x1, y1, x2, y2] = store().wires[0].points;
    store().clickWire('wire_1', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 });
    expect(junctions()).toHaveLength(1);
    expect(store().wires).toHaveLength(3);
    expectAttached();
    // Removing the junction takes its three wires with it.
    store().select(junctions()[0].id);
    store().deleteSelected();
    expect(store().wires).toHaveLength(0);
  });

  it('can end a wire on empty canvas, and tidies up the junction with it', () => {
    store().addComponent('resistor', { x: 100, y: 100 });
    store().clickPin('comp_1.pin2');
    store().clickCanvas({ x: 250, y: 200 });
    store().finishDrawing();
    expect(store().wires).toHaveLength(1);
    expectAttached();
    store().select('wire_1');
    store().deleteSelected();
    expect(junctions()).toHaveLength(0);
  });

  it('leaves no stray junction after cancelling', () => {
    store().setTool('wire');
    store().clickCanvas({ x: 40, y: 40 });
    expect(junctions()).toHaveLength(1);
    store().escape();
    expect(junctions()).toHaveLength(0);
    expect(store().tool).toBe('wire');
    store().escape();
    expect(store().tool).toBe('select');
  });

  it('draws an orthogonal bus', () => {
    store().setTool('bus');
    store().clickCanvas({ x: 0, y: 0 });
    store().clickCanvas({ x: 100, y: 80 });
    store().finishDrawing();
    expect(store().buses[0].points).toEqual([0, 0, 100, 0, 100, 80]);
  });

  it('places net items with the tools, each label with its own name', () => {
    for (const { id } of TOOLS.filter((t) => !['select', 'wire', 'bus', 'junction'].includes(t.id))) {
      store().setTool(id);
      store().clickCanvas({ x: 100, y: 100 });
    }
    expect(store().components).toHaveLength(11);
    store().setTool('netlabel');
    store().clickCanvas({ x: 0, y: 0 });
    const names = store().components.filter((c) => c.type === 'netlabel').map((c) => c.value);
    expect(names).toEqual(['NET1', 'NET2']);
    expect(buildCart(store().components, {}).lines).toEqual([]);
  });
});

describe('cart', () => {
  const cart = () => buildCart(store().components, store().cartExtras);

  it('prices every library part except power flags', () => {
    expect(CATALOG.filter((d) => d.price === undefined).map((d) => d.type)).toEqual(['vcc', 'gnd']);
  });

  it('adds placed parts and totals the bill', () => {
    store().addComponent('resistor', { x: 0, y: 0 });
    store().addComponent('resistor', { x: 50, y: 0 });
    store().addComponent('ne555', { x: 200, y: 0 });
    expect(cart()).toMatchObject({ itemCount: 3, total: 16 });
    expect(assemblyEstimate(3)).toBe(229);
  });

  it('lists different values separately and keeps spares with the part', () => {
    store().addComponent('resistor', { x: 0, y: 0 });
    store().addComponent('resistor', { x: 50, y: 0 });
    store().setValue('comp_2', '1 kohm');
    expect(cart().lines.map((l) => [l.value, l.quantity])).toEqual([
      ['220 ohm', 1],
      ['1 kohm', 1],
    ]);
    store().changeQuantity('resistor|1 kohm', 2);
    store().setValue('comp_2', '10 kohm');
    expect(cart().lines[1]).toMatchObject({ value: '10 kohm', quantity: 3 });
  });

  it('changes quantity with + and -, never below zero', () => {
    store().addComponent('led', { x: 0, y: 0 });
    store().changeQuantity('led|Red', 2);
    expect(cart()).toMatchObject({ itemCount: 3, total: 9 });
    for (let i = 0; i < 5; i += 1) store().changeQuantity('led|Red', -1);
    expect(cart()).toMatchObject({ itemCount: 0, total: 0 });
    store().changeQuantity('led|Red', 1);
    expect(cart().itemCount).toBe(1);
  });

  it('buys one chip for up to four AND gates', () => {
    for (let i = 0; i < 4; i += 1) store().addComponent('and', { x: i * 200, y: 0 });
    expect(cart().lines[0]).toMatchObject({ used: 4, quantity: 1 });
    store().addComponent('and', { x: 900, y: 0 });
    expect(cart().lines[0]).toMatchObject({ used: 5, quantity: 2 });
  });

  it('forgets spares when the last part of a kind is deleted', () => {
    store().addComponent('led', { x: 0, y: 0 });
    store().changeQuantity('led|Red', 3);
    store().select('comp_1');
    store().deleteSelected();
    expect(cart().lines).toEqual([]);
    store().addComponent('led', { x: 0, y: 0 });
    expect(cart().itemCount).toBe(1);
  });
});
