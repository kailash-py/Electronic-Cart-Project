import { beforeEach, describe, expect, it } from 'vitest';
import { checkCircuit } from './circuit';
import { loadProject, newProject, parseProject, serializeProject } from './project';
import { useEditorStore } from './store/editorStore';
import { record, resetHistory, undo } from './store/history';
import { everyComponent, sheetOfParts } from './store/sheets';

const store = () => useEditorStore.getState();
const add = (type: string, x = 0) => store().addComponent(type, { x, y: 0 });
const refs = () => everyComponent(store()).map((c) => c.ref);

beforeEach(() => {
  newProject();
  resetHistory();
});

describe('sheets', () => {
  it('keeps each drawing and numbers parts across all of them', () => {
    add('resistor');
    store().addSheet();
    expect(store().components).toEqual([]);
    add('resistor');
    expect(refs()).toEqual(['R1', 'R2']);
    store().switchSheet('sheet_1');
    expect(store().components.map((c) => c.ref)).toEqual(['R1']);
  });

  it('does not treat parts at the same spot on different sheets as joined', () => {
    add('resistor');
    store().addSheet();
    add('resistor');
    const messages = checkCircuit(everyComponent(store()), [], sheetOfParts(store())).map((i) => i.message);
    expect(messages).toEqual(expect.arrayContaining(['R1 is not connected', 'R2 is not connected']));
  });

  it('deletes a sheet but never the last one, and undo brings it back', () => {
    add('resistor');
    record();
    store().addSheet();
    add('led');
    record();
    store().deleteSheet('sheet_2');
    record();
    store().deleteSheet('sheet_1');
    expect(store().sheets).toHaveLength(1);
    expect(refs()).toEqual(['R1']);
    undo();
    expect(refs()).toEqual(['R1', 'D1']);
  });

  it('does not make an undo step out of changing sheets', () => {
    store().addSheet();
    record();
    add('resistor');
    record();
    store().switchSheet('sheet_1');
    record();
    undo();
    // The part is removed, and its sheet comes on screen.
    expect(store().activeSheet).toBe('sheet_2');
    expect(refs()).toEqual([]);
  });

  it('saves and opens every sheet, and still opens older files', () => {
    add('resistor');
    store().addSheet();
    store().renameSheet('sheet_2', 'Power supply');
    add('led');
    const file = serializeProject();
    newProject();
    loadProject(file);
    expect(store().sheets.map((s) => s.name)).toEqual(['Sheet_1', 'Power supply']);
    expect(refs()).toEqual(['R1', 'D1']);

    const old = JSON.parse(file);
    delete old.sheets;
    delete old.activeSheet;
    delete old.stash;
    expect(parseProject(JSON.stringify(old)).sheets).toHaveLength(1);
    const broken = JSON.parse(file);
    delete broken.stash.sheet_1;
    expect(() => parseProject(JSON.stringify(broken))).toThrow();
  });
});
