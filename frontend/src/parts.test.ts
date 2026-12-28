import { beforeEach, describe, expect, it } from 'vitest';
import { bomCsv, checkCircuit } from './circuit';
import { orientPoint, turned, type Turn } from './geometry';
import { parseProject, serializeProject } from './project';
import { useEditorStore } from './store/editorStore';
import { pinEnd, pinRef } from './wiring/engine';

const store = () => useEditorStore.getState();
const first = () => store().components[0];

beforeEach(() => {
  useEditorStore.setState({ components: [], wires: [], selectedId: null, snapEnabled: true, cartExtras: {} });
});

describe('turning parts', () => {
  it('flips what is on screen, whatever the rotation', () => {
    const point = { x: 30, y: 10 };
    for (const rotation of [0, 90, 180, 270]) {
      for (const mirrored of [false, true]) {
        const before = orientPoint(point, { rotation, mirrored });
        const after = (turn: Turn) => orientPoint(point, turned({ rotation, mirrored }, turn));
        expect(after('flipH')).toEqual({ x: -before.x || 0, y: before.y });
        expect(after('flipV')).toEqual({ x: before.x, y: -before.y || 0 });
      }
    }
  });

  it('keeps wires on the pins after a flip', () => {
    const a = store().addComponent('led', { x: 0, y: 0 });
    const b = store().addComponent('led', { x: 200, y: 0 });
    store().clickPin(pinRef(a, '1'));
    store().clickPin(pinRef(b, '1'));
    store().select(a);
    const before = pinEnd(store().components, pinRef(a, '1'))!;
    store().transformSelected('flipH');
    const after = pinEnd(store().components, pinRef(a, '1'))!;
    expect(after.x).toBe(-before.x);
    expect(store().wires[0].points.slice(0, 2)).toEqual([after.x, after.y]);
  });
});

describe('part details', () => {
  it('does not move, turn or delete a locked part', () => {
    const id = store().addComponent('resistor', { x: 0, y: 0 });
    store().updateComponent(id, { locked: true });
    store().moveComponent(id, { x: 50, y: 50 });
    store().rotateSelected();
    store().deleteSelected();
    expect(first()).toMatchObject({ x: 0, y: 0, rotation: 0 });
  });

  it('keeps details in copies, files and the bill of materials', () => {
    const id = store().addComponent('resistor', { x: 0, y: 0 });
    store().updateComponent(id, { name: 'Limiter', footprint: '0805', partNumber: 'RC-220' });
    store().pasteComponent(first(), { x: 40, y: 40 });
    expect(store().components[1]).toMatchObject({ ref: 'R2', name: 'Limiter', footprint: '0805' });
    expect(parseProject(serializeProject()).components[0].partNumber).toBe('RC-220');
    expect(bomCsv(store().components, {})).toContain('0805,RC-220');
  });

  it('reports a repeated designator', () => {
    store().addComponent('resistor', { x: 0, y: 0 });
    const second = store().addComponent('resistor', { x: 100, y: 0 });
    store().updateComponent(second, { ref: 'R1' });
    const messages = checkCircuit(store().components, []).map((i) => i.message);
    expect(messages).toContain('Designator R1 is used more than once');
  });
});
