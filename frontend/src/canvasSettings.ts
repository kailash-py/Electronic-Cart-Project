/** Canvas (workspace) preferences and the maths behind grid, rulers and drawing sheet. */

export type Theme = 'white' | 'cream' | 'mint' | 'slate' | 'dark' | 'blueprint';
export type GridStyle = 'lines' | 'dots' | 'none';
export type Unit = 'px' | 'mm' | 'mil';
export type SheetSize = 'A5' | 'A4' | 'A3' | 'A2';

export interface CanvasSettings {
  /** Version of the default look, so saved preferences pick up a new one once. */
  look: number;
  theme: Theme;
  gridStyle: GridStyle;
  gridSize: number;
  /** Every nth grid line is drawn darker. */
  majorEvery: number;
  snapSize: number;
  unit: Unit;
  showRulers: boolean;
  showCrosshair: boolean;
  showOrigin: boolean;
  showSheet: boolean;
  /** The box at the bottom right of the sheet. */
  showTitleBlock: boolean;
  /** Pinned to the corner of the screen, or drawn at its place on the sheet. */
  titlePosition: 'corner' | 'sheet';
  sheetSize: SheetSize;
  author: string;
  revision: string;
  company: string;
  date: string;
  description: string;
  /** Colours the user changed on top of the theme. */
  colors: Partial<Palette>;
  symbolWidth: number;
  wireWidth: number;
  showRefs: boolean;
  showValues: boolean;
  showPinNumbers: boolean;
  showPinNames: boolean;
}

export const DEFAULT_SETTINGS: CanvasSettings = {
  look: 2,
  theme: 'white',
  gridStyle: 'lines',
  gridSize: 10,
  majorEvery: 5,
  snapSize: 10,
  unit: 'px',
  showRulers: true,
  showCrosshair: false,
  showOrigin: false,
  showSheet: true,
  showTitleBlock: true,
  titlePosition: 'sheet',
  sheetSize: 'A4',
  author: '',
  revision: '1.0',
  company: 'Electronic Cart',
  date: '',
  description: '',
  colors: {},
  symbolWidth: 1.5,
  wireWidth: 1.8,
  showRefs: true,
  showValues: true,
  showPinNumbers: true,
  showPinNames: true,
};

export interface Palette {
  background: string;
  gridMinor: string;
  gridMajor: string;
  symbol: string;
  bodyFill: string;
  wire: string;
  bus: string;
  refText: string;
  valueText: string;
  pinText: string;
  netText: string;
  sheetInk: string;
  sheetText: string;
}

const LIGHT: Palette = {
  background: '#ffffff',
  gridMinor: '#efefef',
  gridMajor: '#dddddd',
  symbol: '#9f1239',
  bodyFill: '#fef9c3',
  wire: '#15803d',
  bus: '#1d4ed8',
  refText: '#0f172a',
  valueText: '#1e40af',
  pinText: '#0f766e',
  netText: '#1e3a8a',
  sheetInk: '#800000',
  sheetText: '#1d24b8',
};

export const THEMES: Record<Theme, { name: string; dark: boolean; palette: Palette }> = {
  white: { name: 'Classic', dark: false, palette: LIGHT },
  cream: {
    name: 'Cream',
    dark: false,
    palette: { ...LIGHT, background: '#fdfaf0', gridMinor: '#f1ead4', gridMajor: '#ddd2ae' },
  },
  mint: {
    name: 'Mint',
    dark: false,
    palette: { ...LIGHT, background: '#f4faf6', gridMinor: '#e1efe6', gridMajor: '#c0dbca' },
  },
  slate: {
    name: 'Slate',
    dark: false,
    palette: { ...LIGHT, background: '#eef1f5', gridMinor: '#dfe4ec', gridMajor: '#c3ccd9' },
  },
  dark: {
    name: 'Dark',
    dark: true,
    palette: {
      background: '#0f172a',
      gridMinor: '#1a2439',
      gridMajor: '#2b3852',
      symbol: '#fb7185',
      bodyFill: '#3f3a1c',
      wire: '#4ade80',
      bus: '#60a5fa',
      refText: '#f1f5f9',
      valueText: '#93c5fd',
      pinText: '#5eead4',
      netText: '#c4b5fd',
      sheetInk: '#64748b',
      sheetText: '#e2e8f0',
    },
  },
  blueprint: {
    name: 'Blueprint',
    dark: true,
    palette: {
      background: '#0b3d6e',
      gridMinor: '#154a7c',
      gridMajor: '#2a6197',
      symbol: '#ffffff',
      bodyFill: '#175089',
      wire: '#fde047',
      bus: '#7dd3fc',
      refText: '#ffffff',
      valueText: '#bae6fd',
      pinText: '#a5f3fc',
      netText: '#fef08a',
      sheetInk: '#9cc3e8',
      sheetText: '#ffffff',
    },
  },
};

export const paletteOf = (settings: CanvasSettings): Palette => ({
  ...(THEMES[settings.theme] ?? THEMES.white).palette,
  ...settings.colors,
});

export const isDark = (settings: CanvasSettings) => (THEMES[settings.theme] ?? THEMES.white).dark;

/** Colours offered for editing, with their labels. */
export const EDITABLE_COLORS: [keyof Palette, string][] = [
  ['background', 'Background'],
  ['gridMinor', 'Grid'],
  ['gridMajor', 'Darker grid line'],
  ['symbol', 'Components'],
  ['wire', 'Wires'],
  ['bus', 'Buses'],
  ['refText', 'Designators'],
  ['valueText', 'Values'],
  ['netText', 'Net names'],
  ['sheetInk', 'Sheet frame'],
];

export const SYMBOL_WIDTHS: [number, string][] = [
  [1, 'Thin'],
  [1.5, 'Normal'],
  [2, 'Bold'],
  [2.5, 'Extra bold'],
];
export const WIRE_WIDTHS: [number, string][] = [
  [1.2, 'Thin'],
  [1.8, 'Normal'],
  [2.5, 'Bold'],
  [3.5, 'Extra bold'],
];

export const GRID_SIZES = [5, 10, 20, 50];
export const SNAP_SIZES = [5, 10, 20];
export const MAJOR_EVERY = [2, 4, 5, 10];

/** EasyEDA's scale: 1 px is 10 mil, so the 10 px pin grid is 100 mil (2.54 mm). */
export const PER_PX: Record<Unit, number> = { px: 1, mm: 0.254, mil: 10 };

export function formatLength(px: number, unit: Unit): string {
  const value = px * PER_PX[unit];
  // "+ 0" turns -0 into 0.
  return String(Number(value.toFixed(unit === 'mm' ? 2 : 0)) + 0);
}

/** The smallest 1, 2 or 5 times a power of ten that is at least `min`. */
export function niceStep(min: number): number {
  const power = 10 ** Math.floor(Math.log10(min));
  const factor = [1, 2, 5, 10].find((f) => f * power >= min - power * 1e-9)!;
  return Number((factor * power).toPrecision(6));
}

/** Grid spacing to draw: coarser when zoomed out, so lines never merge into grey. */
export function visibleGridStep(gridSize: number, scale: number): number {
  let step = gridSize;
  while (step * scale < 3.5) step *= 5;
  return step;
}

const SHEET_MM: Record<SheetSize, [number, number]> = {
  A5: [210, 148],
  A4: [297, 210],
  A3: [420, 297],
  A2: [594, 420],
};

export const SHEET_SIZES = Object.keys(SHEET_MM) as SheetSize[];

/** Landscape sheet size in canvas px, rounded to the 10 px grid. */
export function sheetPixels(size: SheetSize): { width: number; height: number } {
  const [width, height] = SHEET_MM[size].map((mm) => Math.round(mm / PER_PX.mm / 10) * 10);
  return { width, height };
}

const STORAGE_KEY = 'electronic-cart.canvas';

/** Preferences are remembered in this browser; storage may be unavailable. */
export function loadSettings(): CanvasSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (saved.look !== DEFAULT_SETTINGS.look) {
      // These belong to the look, so the new defaults replace what was stored.
      delete saved.unit;
      delete saved.titlePosition;
      delete saved.showOrigin;
      delete saved.look;
    }
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: CanvasSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Not being able to remember a preference is harmless.
  }
}
