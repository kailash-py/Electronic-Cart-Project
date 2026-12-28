/** Every keyboard shortcut of the editor. */
import { saveProjectFile } from './components/Header';
import { useEditorStore, type CircuitComponent } from './store/editorStore';
import { groupChange, redo, undo } from './store/history';
import { TOOLS } from './tools';

let clipboard: CircuitComponent | null = null;
let pastes = 0;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function onKeyDown(e: KeyboardEvent) {
  const s = useEditorStore.getState();
  const key = e.key.toLowerCase();
  const command = e.ctrlKey || e.metaKey;

  // Save and open work even while typing.
  if (command && key === 's') {
    e.preventDefault();
    saveProjectFile();
    return;
  }
  if (command && key === 'o') {
    e.preventDefault();
    document.querySelector<HTMLInputElement>('[data-testid="open-input"]')?.click();
    return;
  }

  // Otherwise leave text fields and dialogs alone.
  if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [role="dialog"]')) return;
  if (e.altKey) return;

  const selected = s.components.find((c) => c.id === s.selectedId);
  if (command && key === 'd' && s.shapes.some((i) => i.id === s.selectedId)) {
    e.preventDefault();
    s.duplicateShape(s.selectedId!);
    return;
  }
  if (command) {
    if (key === 'z' || key === 'y') {
      e.preventDefault();
      if (key === 'y' || e.shiftKey) redo();
      else undo();
    } else if (key === 'c' && selected) {
      clipboard = selected;
      pastes = 0;
    } else if (key === 'v' && clipboard) {
      e.preventDefault();
      pastes += 1;
      s.pasteComponent(clipboard, { x: clipboard.x + pastes * 40, y: clipboard.y + pastes * 40 });
    } else if (key === 'd' && selected) {
      e.preventDefault();
      s.pasteComponent(selected, { x: selected.x + 40, y: selected.y + 40 });
    }
    return;
  }

  const shortcut = TOOLS.find((t) => t.key?.toLowerCase() === key);
  if (e.key in ARROWS && selected) {
    e.preventDefault();
    const [dx, dy] = ARROWS[e.key];
    const step = s.settings.snapSize;
    // Holding the key down is a single undo step.
    if (e.repeat) groupChange(`nudge:${selected.id}`);
    s.moveComponent(selected.id, { x: selected.x + dx * step, y: selected.y + dy * step });
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    s.deleteSelected();
  } else if (key === 'r') {
    s.transformSelected(e.shiftKey ? 'ccw' : 'cw');
  } else if (key === 'h') {
    s.transformSelected(e.shiftKey ? 'flipV' : 'flipH');
  } else if (key === 'l' && selected) {
    s.updateComponent(selected.id, { locked: !selected.locked });
  } else if (e.key === 'F2' && selected) {
    e.preventDefault();
    window.dispatchEvent(new Event('rename-part'));
  } else if (e.key === 'Enter') {
    s.finishDrawing();
  } else if (e.key === 'Escape') {
    s.escape();
  } else if (shortcut) {
    s.setTool(shortcut.id);
  }
}
