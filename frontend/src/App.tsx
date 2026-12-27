import { useEffect } from 'react';
import CanvasStage from './components/canvas/CanvasStage';
import CartPanel from './components/CartPanel';
import Header from './components/Header';
import LibraryPanel from './components/LibraryPanel';
import ToolRail from './components/ToolRail';
import { useEditorStore } from './store/editorStore';
import { TOOLS } from './tools';

export default function App() {
  const parts = useEditorStore((s) => s.components.filter((c) => c.ref).length);
  const wireCount = useEditorStore((s) => s.wires.length);
  const tool = useEditorStore((s) => s.tool);
  const active = TOOLS.find((t) => t.id === tool)!;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Leave typing in text fields alone.
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const s = useEditorStore.getState();
      const shortcut = TOOLS.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        s.deleteSelected();
      } else if (e.key.toLowerCase() === 'r') {
        s.rotateSelected();
      } else if (e.key === 'Enter') {
        s.finishDrawing();
      } else if (e.key === 'Escape') {
        s.escape();
      } else if (shortcut) {
        s.setTool(shortcut.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex h-full flex-col text-slate-800">
      <Header />
      <div className="flex min-h-0 flex-1">
        <LibraryPanel />
        <ToolRail />
        <CanvasStage />
        <CartPanel />
      </div>
      <footer className="flex h-6 shrink-0 items-center gap-3 border-t border-slate-200 bg-white px-3 text-[11px] text-slate-500">
        <span className="font-semibold text-blue-700">{active.name}</span>
        <span className="truncate">{active.hint}</span>
        <span className="ml-auto shrink-0">
          {parts} part{parts === 1 ? '' : 's'} · {wireCount} wire{wireCount === 1 ? '' : 's'}
        </span>
      </footer>
    </div>
  );
}
