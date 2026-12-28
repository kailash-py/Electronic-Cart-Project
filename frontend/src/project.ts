/** Project files: save, open, new, and autosave in this browser. */
import { isShapeKind } from './drawing';
import { isComponentType } from './library/catalog';
import { useEditorStore } from './store/editorStore';
import { FIRST_SHEET, type Content, type SheetInfo } from './store/sheets';

const STORAGE_KEY = 'electronic-cart.project';

export function serializeProject(): string {
  const { projectName, components, wires, buses, shapes, cartExtras, sheets, activeSheet, stash } =
    useEditorStore.getState();
  // The sheet on screen is at the top level, so files from before sheets still open.
  return JSON.stringify({
    app: 'electronic-cart',
    version: 1,
    projectName,
    components,
    wires,
    buses,
    shapes,
    cartExtras,
    sheets,
    activeSheet,
    stash,
  });
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown) => typeof v === 'string';
const isNumbers = (v: unknown) => Array.isArray(v) && v.every((n) => Number.isFinite(n));

/** Checks a file before it replaces the drawing. Throws if it is not a valid project. */
export function parseProject(text: string) {
  const data: unknown = JSON.parse(text);
  const fail = () => new Error('This file is not an Electronic Cart project.');
  if (!isObject(data) || data.app !== 'electronic-cart' || data.version !== 1) throw fail();
  const { components, wires, buses, cartExtras, projectName } = data;
  if (!isObject(cartExtras)) throw fail();

  const componentOk = (c: unknown) =>
    isObject(c) &&
    isText(c.id) &&
    isText(c.type) &&
    isComponentType(c.type as string) &&
    isText(c.value) &&
    isText(c.ref) &&
    isNumbers([c.x, c.y, c.rotation]) &&
    ['name', 'footprint', 'partNumber', 'notes'].every((k) => c[k] === undefined || isText(c[k])) &&
    ['mirrored', 'locked'].every((k) => c[k] === undefined || typeof c[k] === 'boolean');

  const busOk = (b: unknown) => isObject(b) && isText(b.id) && isNumbers(b.points);
  const shapeOk = (i: unknown) =>
    isObject(i) &&
    isText(i.id) &&
    isText(i.kind) &&
    isShapeKind(i.kind as string) &&
    isNumbers(i.points) &&
    isText(i.color) &&
    Number.isFinite(i.width);
  /** Wires must join parts on their own sheet. */
  const contentOk = (content: unknown) => {
    if (!isObject(content)) return false;
    const { components, wires, buses } = content;
    if (!Array.isArray(components) || !Array.isArray(wires) || !Array.isArray(buses)) return false;
    if (!components.every(componentOk)) return false;
    const ids = new Set(components.map((c) => c.id));
    const pinOk = (ref: unknown) => typeof ref === 'string' && ids.has(ref.split('.')[0]);
    const wireOk = (w: unknown) =>
      isObject(w) && isText(w.id) && pinOk(w.fromPin) && pinOk(w.toPin) && isNumbers(w.points) && Array.isArray(w.corners);
    const shapes = content.shapes ?? [];
    return wires.every(wireOk) && buses.every(busOk) && Array.isArray(shapes) && shapes.every(shapeOk);
  };

  // Files saved before sheets existed hold a single drawing.
  const sheets = data.sheets ?? [FIRST_SHEET];
  const activeSheet = data.activeSheet ?? FIRST_SHEET.id;
  const stash = data.stash ?? {};
  const sheetOk = (s: unknown) => isObject(s) && isText(s.id) && isText(s.name);
  if (!Array.isArray(sheets) || !sheets.every(sheetOk) || !isObject(stash)) throw fail();
  const sheetIds = (sheets as SheetInfo[]).map((s) => s.id);
  const waiting = sheetIds.filter((id) => id !== activeSheet);
  if (new Set(sheetIds).size !== sheetIds.length || waiting.length !== sheetIds.length - 1) throw fail();

  const extrasOk = Object.entries(cartExtras).every(
    ([key, n]) => isComponentType(key.split('|')[0]) && Number.isFinite(n),
  );
  if (!contentOk(data) || !waiting.every((id) => contentOk(stash[id])) || !extrasOk) throw fail();

  return {
    projectName: typeof projectName === 'string' ? projectName : 'Untitled circuit',
    components,
    wires,
    buses,
    // Files saved before drawing tools existed have no shapes.
    shapes: data.shapes ?? [],
    cartExtras,
    sheets,
    activeSheet,
    stash: Object.fromEntries(waiting.map((id) => [id, { shapes: [], ...(stash[id] as Omit<Content, 'shapes'> & Partial<Content>) }])),
  } as Pick<
    ReturnType<typeof useEditorStore.getState>,
    'projectName' | 'components' | 'wires' | 'buses' | 'shapes' | 'cartExtras' | 'sheets' | 'activeSheet' | 'stash'
  >;
}

export function loadProject(text: string) {
  const project = parseProject(text);
  useEditorStore.getState().cancelDrawing();
  useEditorStore.setState({ ...project, selectedId: null });
}

export function newProject() {
  useEditorStore.setState({
    projectName: 'Untitled circuit',
    sheets: [FIRST_SHEET],
    activeSheet: FIRST_SHEET.id,
    stash: {},
    components: [],
    wires: [],
    buses: [],
    shapes: [],
    cartExtras: {},
    draft: null,
    busDraft: [],
    selectedId: null,
  });
}

/** Brings back the last autosaved drawing and keeps saving from now on. */
export function startAutosave() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) loadProject(saved);
  } catch {
    // A damaged or unavailable autosave just means starting empty.
  }
  let timer: number | undefined;
  const save = () => {
    window.clearTimeout(timer);
    // An unfinished wire is not saved.
    const { draft, busDraft } = useEditorStore.getState();
    if (draft || busDraft.length) return;
    try {
      localStorage.setItem(STORAGE_KEY, serializeProject());
    } catch {
      // Storage full or blocked: the Save button still works.
    }
  };
  useEditorStore.subscribe(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(save, 400);
  });
  window.addEventListener('pagehide', save);
}

export const fileName = (suffix: string) =>
  `${useEditorStore.getState().projectName.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'circuit'}${suffix}`;

export function download(name: string, href: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.click();
}

export function downloadText(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  download(name, url);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
