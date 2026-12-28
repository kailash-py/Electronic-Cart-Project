/** Undo and redo of everything drawn on the canvas. */
import { create } from 'zustand';
import { useEditorStore } from './editorStore';
import { listSheets } from './sheets';

const LIMIT = 100;

function documentNow() {
  // All sheets, so that only changing which one is on screen is not a step.
  const s = useEditorStore.getState();
  return { sheets: listSheets(s), cartExtras: s.cartExtras };
}
type Doc = ReturnType<typeof documentNow>;

let committed: Doc = documentNow();
let past: Doc[] = [];
let future: Doc[] = [];
let group: string | null = null;
let lastGroup: string | null = null;

export const useHistory = create(() => ({ canUndo: false, canRedo: false }));
const publish = () => useHistory.setState({ canUndo: past.length > 0, canRedo: future.length > 0 });

/** Changes made under the same key (one drag, one edit of a field) undo together. */
export function groupChange(key: string) {
  group = key;
}

/** Stores a step if the drawing changed. Unfinished wires are not steps. */
export function record() {
  const { draft, busDraft } = useEditorStore.getState();
  if (draft || busDraft.length) return;
  const now = documentNow();
  if (JSON.stringify(now) !== JSON.stringify(committed)) {
    if (!group || group !== lastGroup) past = [...past, committed].slice(-LIMIT);
    lastGroup = group;
    future = [];
    publish();
  }
  committed = now;
  group = null;
}

/** Puts a recorded step on screen, moving to the sheet that it changes. */
function show({ sheets, cartExtras }: Doc) {
  const state = useEditorStore.getState();
  const before = new Map(listSheets(state).map((s) => [s.id, JSON.stringify(s)]));
  const changed = sheets.filter((s) => before.get(s.id) !== JSON.stringify(s));
  const active =
    changed.find((s) => s.id === state.activeSheet) ??
    changed[0] ??
    sheets.find((s) => s.id === state.activeSheet) ??
    sheets[0];
  useEditorStore.setState({
    sheets: sheets.map(({ id, name }) => ({ id, name })),
    activeSheet: active.id,
    components: active.components,
    wires: active.wires,
    buses: active.buses,
    shapes: active.shapes,
    stash: Object.fromEntries(
      sheets
        .filter((s) => s !== active)
        .map(({ id, components, wires, buses, shapes }) => [id, { components, wires, buses, shapes }]),
    ),
    cartExtras,
    selectedId: null,
  });
}

function travel(from: () => Doc[], to: () => Doc[]) {
  record();
  useEditorStore.getState().cancelDrawing();
  record();
  const next = from().pop();
  if (!next) return;
  to().push(committed);
  committed = next;
  lastGroup = null;
  show(next);
  publish();
}

export const undo = () => travel(() => past, () => future);
export const redo = () => travel(() => future, () => past);

export function resetHistory() {
  committed = documentNow();
  past = [];
  future = [];
  group = lastGroup = null;
  publish();
}

// One user action may update the store several times; record once it has finished.
let scheduled = false;
useEditorStore.subscribe(() => {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    record();
  });
});
