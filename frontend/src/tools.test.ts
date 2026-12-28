import { beforeEach, describe, expect, it } from 'vitest';
import { bomCsv, checkCircuit, netlist, netlistCsv } from './circuit';
import { loadProject, parseProject, serializeProject } from './project';
import { useEditorStore } from './store/editorStore';
import { pinRef } from './wiring/engine';
import { groupChange, record, redo, resetHistory, undo, useHistory } from './store/history';

const store = () => useEditorStore.getState();
const add = (type: string, x: number, y = 0) => {
  const id = store().addComponent(type, { x, y });
  return store().components.find((c) => c.id === id)!;
};

beforeEach(() => {
  useEditorStore.setState({
    components: [],
    wires: [],
    buses: [],
    cartExtras: {},
    draft: null,
    busDraft: [],
    tool: 'select',
    selectedId: null,
    snapEnabled: true,
  });
  resetHistory();
});

describe('undo and redo', () => {
  it('steps back and forward through changes', () => {
    add('resistor', 0);
    record();
    add('led', 100);
    record();
    undo();
    expect(store().components).toHaveLength(1);
    redo();
    expect(store().components).toHaveLength(2);
    expect(useHistory.getState()).toEqual({ canUndo: true, canRedo: false });
  });

  it('treats one drag as one step', () => {
    const r = add('resistor', 0);
    record();
    for (const x of [10, 20, 30]) {
      groupChange('drag:1');
      store().moveComponent(r.id, { x, y: 0 });
      record();
    }
    undo();
    expect(store().components[0].x).toBe(0);
  });

  it('does not record an unfinished wire', () => {
    store().setTool('wire');
    store().clickCanvas({ x: 0, y: 0 });
    record();
    expect(useHistory.getState().canUndo).toBe(false);
  });
});

describe('project files', () => {
  it('saves and opens a drawing', () => {
    add('resistor', 20);
    const file = serializeProject();
    useEditorStore.setState({ components: [] });
    loadProject(file);
    expect(store().components[0]).toMatchObject({ type: 'resistor', x: 20 });
  });

  it('rejects files that are not projects', () => {
    add('resistor', 20);
    const bad = JSON.parse(serializeProject());
    bad.components[0].type = 'nonsense';
    for (const text of ['{}', '[]', JSON.stringify(bad)]) expect(() => parseProject(text)).toThrow();
  });
});

describe('circuit check', () => {
  it('reports unconnected parts and a missing ground', () => {
    add('resistor', 0);
    const messages = checkCircuit(store().components, store().wires).map((i) => i.message);
    expect(messages).toContain('R1 is not connected');
    expect(messages).toContain('No ground (GND) flag in the circuit');
  });

  it('warns about an LED without a resistor and lists nets', () => {
    const battery = add('battery', 0);
    const led = add('led', 200);
    for (const [from, to] of [['1', '1'], ['2', '2']]) {
      store().clickPin(pinRef(battery.id, from));
      store().clickPin(pinRef(led.id, to));
    }
    const { components, wires } = store();
    expect(checkCircuit(components, wires).map((i) => i.message)).toContain('D1 has no series resistor');
    expect(netlist(components, wires)).toEqual([
      { name: 'N1', pins: ['BT1.1', 'D1.1'] },
      { name: 'N2', pins: ['BT1.2', 'D1.2'] },
    ]);
    expect(netlistCsv(components, wires)).toContain('N1,BT1.1 D1.1');
  });

  it('writes a bill of materials that spreadsheets will not execute', () => {
    const r = add('resistor', 0);
    store().setValue(r.id, '=1+1');
    const csv = bomCsv(store().components, store().cartExtras);
    expect(csv).toContain("1,R1,Resistor,'=1+1,1,2,2");
  });
});
