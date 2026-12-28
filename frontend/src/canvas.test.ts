import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, formatLength, niceStep, sheetPixels, visibleGridStep } from './canvasSettings';
import { useEditorStore } from './store/editorStore';

const store = () => useEditorStore.getState();

beforeEach(() => {
  useEditorStore.setState({
    components: [],
    snapEnabled: true,
    settings: DEFAULT_SETTINGS,
    canvasSize: { width: 800, height: 600 },
    view: { x: 0, y: 0, scale: 1 },
  });
});

describe('canvas maths', () => {
  it('picks round ruler steps', () => {
    expect([0.3, 1, 3, 7, 60, 0.07].map(niceStep)).toEqual([0.5, 1, 5, 10, 100, 0.1]);
  });

  it('coarsens the grid when zoomed out', () => {
    expect(visibleGridStep(10, 1)).toBe(10);
    expect(visibleGridStep(10, 0.4)).toBe(10);
    expect(visibleGridStep(10, 0.2)).toBe(50);
    expect(visibleGridStep(5, 0.2)).toBe(25);
  });

  it('converts canvas pixels to real units', () => {
    expect(formatLength(100, 'mm')).toBe('25.4');
    expect(formatLength(10, 'mil')).toBe('100');
    expect(formatLength(-0.4, 'px')).toBe('0');
  });

  it('keeps sheet sizes on the grid', () => {
    expect(sheetPixels('A4')).toEqual({ width: 1170, height: 830 });
  });
});

describe('canvas settings', () => {
  it('snaps new parts to the chosen step', () => {
    store().updateSettings({ snapSize: 20 });
    store().addComponent('resistor', { x: 33, y: 47 });
    expect(store().components[0]).toMatchObject({ x: 40, y: 40 });
  });

  it('fits the whole sheet in the canvas', () => {
    store().fitSheet();
    const { view } = store();
    const sheet = sheetPixels('A4');
    expect(view.x).toBeGreaterThan(0);
    expect(view.x + sheet.width * view.scale).toBeLessThan(800);
    expect(view.y + sheet.height * view.scale).toBeLessThan(600);
  });
});
