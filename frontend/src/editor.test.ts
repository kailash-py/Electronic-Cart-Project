import { beforeEach, describe, expect, it } from 'vitest';
import { GRID, rotatePoint, screenToCanvas, zoomAt } from './geometry';
import { CATALOG, getSymbol, searchCatalog } from './library/catalog';
import { useEditorStore } from './store/editorStore';

const store = () => useEditorStore.getState();

beforeEach(() => {
  useEditorStore.setState({ components: [], selectedId: null, view: { x: 0, y: 0, scale: 1 }, snapEnabled: true });
});

describe('component library', () => {
  it.each(CATALOG.map((d) => [d.type]))('%s has a symbol with numbered pins on the grid', (type) => {
    const symbol = getSymbol(type);
    expect(symbol.pins.length).toBeGreaterThan(0);
    const numbers = symbol.pins.map((p) => p.number);
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const pin of symbol.pins) {
      expect(Math.abs(pin.x % GRID)).toBe(0);
      expect(Math.abs(pin.y % GRID)).toBe(0);
    }
  });

  it('gives ICs their full pin count', () => {
    expect(getSymbol('ne555').pins).toHaveLength(8);
    expect(getSymbol('lm358').pins).toHaveLength(8);
    expect(getSymbol('lm7805').pins).toHaveLength(3);
  });

  it('searches by name, value and keyword', () => {
    expect(searchCatalog('555').map((d) => d.type)).toEqual(['ne555']);
    expect(searchCatalog('inverter').map((d) => d.type)).toEqual(['not']);
    expect(searchCatalog('zzz')).toEqual([]);
  });
});

describe('editor store', () => {
  it('adds components snapped to the grid with unique ids and designators', () => {
    store().addComponent('resistor', { x: 203, y: 148 });
    store().addComponent('resistor', { x: 300, y: 150 });
    expect(store().components[0]).toMatchObject({ id: 'comp_1', ref: 'R1', x: 200, y: 150, value: '220 ohm' });
    expect(store().components[1]).toMatchObject({ id: 'comp_2', ref: 'R2' });
  });

  it('keeps ids unique after a delete', () => {
    store().addComponent('led', { x: 0, y: 0 });
    store().addComponent('led', { x: 0, y: 0 });
    store().select('comp_1');
    store().deleteSelected();
    store().addComponent('led', { x: 0, y: 0 });
    expect(store().components.map((c) => c.id).sort()).toEqual(['comp_1', 'comp_2']);
    expect(store().components.map((c) => c.ref).sort()).toEqual(['D1', 'D2']);
  });

  it('rotates in quarter turns', () => {
    store().addComponent('diode', { x: 0, y: 0 });
    for (let i = 0; i < 4; i += 1) store().rotateSelected();
    expect(store().components[0].rotation).toBe(0);
    expect(rotatePoint({ x: 30, y: 0 }, 90)).toEqual({ x: 0, y: 30 });
  });
});

describe('view', () => {
  it('keeps the anchor point still while zooming, within limits', () => {
    const anchor = { x: 120, y: 80 };
    const before = { x: 15, y: -20, scale: 1 };
    const after = zoomAt(before, anchor, 2);
    expect(screenToCanvas(after, anchor)).toEqual(screenToCanvas(before, anchor));
    expect(zoomAt(before, anchor, 1000).scale).toBe(4);
    expect(zoomAt(before, anchor, 0.0001).scale).toBe(0.2);
  });
});
