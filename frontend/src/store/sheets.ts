/**
 * A project can have several sheets. The one on screen lives in `components`, `wires` and `buses`;
 * the others wait in `stash`.
 */
import type { Shape } from '../drawing';
import type { Bus, CircuitComponent, Wire } from './editorStore';

export interface SheetInfo {
  id: string;
  name: string;
}

export interface Content {
  components: CircuitComponent[];
  wires: Wire[];
  buses: Bus[];
  shapes: Shape[];
}

export interface Sheeted extends Content {
  sheets: SheetInfo[];
  activeSheet: string;
  stash: Record<string, Content>;
}

export const FIRST_SHEET: SheetInfo = { id: 'sheet_1', name: 'Sheet_1' };

export function contentOf(s: Sheeted, id: string): Content {
  if (id === s.activeSheet) return { components: s.components, wires: s.wires, buses: s.buses, shapes: s.shapes };
  return s.stash[id] ?? { components: [], wires: [], buses: [], shapes: [] };
}

export const listSheets = (s: Sheeted) => s.sheets.map((info) => ({ ...info, ...contentOf(s, info.id) }));

/** Parts of the whole project: designators, cart and circuit check span all sheets. */
export const everyComponent = (s: Sheeted) =>
  s.sheets.length > 1 ? listSheets(s).flatMap((sheet) => sheet.components) : s.components;

export const everyWire = (s: Sheeted) => (s.sheets.length > 1 ? listSheets(s).flatMap((sheet) => sheet.wires) : s.wires);

/** Which sheet each part is on. */
export const sheetOfParts = (s: Sheeted) =>
  new Map(listSheets(s).flatMap((sheet) => sheet.components.map((c) => [c.id, sheet.id] as const)));

/** The state change that brings another sheet on screen. */
export function showSheet(s: Sheeted, id: string) {
  const { [id]: next = { components: [], wires: [], buses: [], shapes: [] }, ...stash } = {
    ...s.stash,
    [s.activeSheet]: contentOf(s, s.activeSheet),
  };
  return { ...next, stash, activeSheet: id };
}
