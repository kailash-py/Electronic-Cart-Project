import type { ReactNode } from 'react';
import { useEditorStore } from '../store/editorStore';
import { ChipIcon, FitIcon, GridIcon, MinusIcon, PlusIcon, RotateIcon, TrashIcon } from './icons';

interface ButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  children: ReactNode;
}

function HeaderButton({ label, onClick, disabled, active, children }: ButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:text-slate-600 ${
        active ? 'bg-blue-600 text-white' : 'text-slate-200 enabled:hover:bg-slate-700'
      }`}
    >
      {children}
    </button>
  );
}

const Group = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-0.5 rounded-lg bg-slate-800 p-0.5">{children}</div>
);

export default function Header() {
  const projectName = useEditorStore((s) => s.projectName);
  const selectedId = useEditorStore((s) => s.selectedId);
  const hasComponent = useEditorStore((s) => s.components.some((c) => c.id === s.selectedId));
  const scale = useEditorStore((s) => s.view.scale);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const { rotateSelected, deleteSelected, zoom, fitToContent, toggleSnap, setProjectName } = useEditorStore.getState();

  return (
    <header className="flex h-12 shrink-0 items-center gap-3 bg-slate-900 px-3 text-white">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-emerald-500">
          <ChipIcon className="h-5 w-5" />
        </span>
        <div className="leading-tight">
          <p className="text-sm font-bold tracking-tight">Electronic Cart</p>
          <p className="text-[10px] text-slate-400">Design · Buy · Build</p>
        </div>
      </div>
      <span className="h-6 w-px bg-slate-700" />
      <input
        value={projectName}
        onChange={(e) => setProjectName(e.target.value)}
        aria-label="Project name"
        className="w-52 rounded-md border border-transparent bg-transparent px-2 py-1 text-sm text-slate-100 outline-none hover:border-slate-700 focus:border-blue-500 focus:bg-slate-800"
      />

      <div className="ml-auto flex items-center gap-2">
        <Group>
          <HeaderButton label="Rotate (R)" onClick={rotateSelected} disabled={!hasComponent}>
            <RotateIcon />
            Rotate
          </HeaderButton>
          <HeaderButton label="Delete (Del)" onClick={deleteSelected} disabled={!selectedId}>
            <TrashIcon />
            Delete
          </HeaderButton>
        </Group>
        <Group>
          <HeaderButton label="Zoom out" onClick={() => zoom(1 / 1.2)}>
            <MinusIcon />
          </HeaderButton>
          <span className="w-11 text-center text-xs tabular-nums text-slate-300">{Math.round(scale * 100)}%</span>
          <HeaderButton label="Zoom in" onClick={() => zoom(1.2)}>
            <PlusIcon />
          </HeaderButton>
          <HeaderButton label="Fit all components in view" onClick={fitToContent}>
            <FitIcon />
          </HeaderButton>
        </Group>
        <Group>
          <HeaderButton label="Snap to grid" onClick={toggleSnap} active={snapEnabled}>
            <GridIcon />
            Snap
          </HeaderButton>
        </Group>
      </div>
    </header>
  );
}
