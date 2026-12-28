import { useEffect, useState } from 'react';
import ShortcutsDialog from './components/ShortcutsDialog';
import { onKeyDown } from './shortcuts';
import CanvasStage from './components/canvas/CanvasStage';
import RightPanel from './components/RightPanel';
import Header from './components/Header';
import LibraryPanel from './components/LibraryPanel';
import ToolRail from './components/ToolRail';
import { useEditorStore } from './store/editorStore';
import { useProjectParts, useProjectWires } from './store/useProject';
import { TOOLS } from './tools';

export default function App() {
  const parts = useProjectParts().filter((c) => c.ref).length;
  const wireCount = useProjectWires().length;
  const tool = useEditorStore((s) => s.tool);
  const active = TOOLS.find((t) => t.id === tool)!;

  const [help, setHelp] = useState(false);

  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex h-full flex-col text-slate-800">
      <Header onHelp={() => setHelp(true)} />
      {help && <ShortcutsDialog onClose={() => setHelp(false)} />}
      <div className="flex min-h-0 flex-1">
        <LibraryPanel />
        <ToolRail />
        <CanvasStage />
        <RightPanel />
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
