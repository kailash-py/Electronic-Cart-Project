import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { bomCsv, netlistCsv } from '../circuit';
import { exportPng } from '../exportImage';
import { downloadText, fileName, loadProject, newProject, serializeProject } from '../project';
import { useEditorStore } from '../store/editorStore';
import { everyComponent, everyWire, sheetOfParts } from '../store/sheets';
import { redo, undo, useHistory } from '../store/history';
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

export const saveProjectFile = () => downloadText(fileName('.ecart.json'), serializeProject(), 'application/json');

function ExportMenu() {
  const [open, setOpen] = useState(false);
  const items = [
    { label: 'Picture (PNG)', run: () => void exportPng() },
    {
      label: 'Bill of materials (CSV)',
      run: () => {
        const s = useEditorStore.getState();
        downloadText(fileName('-bom.csv'), bomCsv(everyComponent(s), s.cartExtras), 'text/csv');
      },
    },
    {
      label: 'Netlist (CSV)',
      run: () => {
        const s = useEditorStore.getState();
        const netlistText = netlistCsv(everyComponent(s), everyWire(s), sheetOfParts(s));
        downloadText(fileName('-netlist.csv'), netlistText, 'text/csv');
      },
    },
  ];
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Group>
        <HeaderButton label="Export" onClick={() => setOpen(!open)} active={open}>
          Export ▾
        </HeaderButton>
      </Group>
      {open && (
        <ul className="absolute right-0 top-10 z-20 w-52 rounded-lg border border-slate-200 bg-white py-1 shadow-xl">
          {items.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                className="w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-blue-50"
                onClick={() => {
                  setOpen(false);
                  item.run();
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Header({ onHelp }: { onHelp: () => void }) {
  const projectName = useEditorStore((s) => s.projectName);
  const selectedId = useEditorStore((s) => s.selectedId);
  const hasComponent = useEditorStore((s) => s.components.some((c) => c.id === s.selectedId));
  const scale = useEditorStore((s) => s.view.scale);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const { canUndo, canRedo } = useHistory();
  const { rotateSelected, deleteSelected, zoom, fitToContent, toggleSnap, setProjectName } = useEditorStore.getState();
  const fileInput = useRef<HTMLInputElement>(null);

  const openFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Lets the same file be picked again.
    e.target.value = '';
    if (!file) return;
    try {
      loadProject(await file.text());
      fitToContent();
    } catch {
      window.alert('Could not open this file. Choose a project saved from Electronic Cart.');
    }
  };

  return (
    <header className="flex h-12 shrink-0 items-center gap-3 bg-slate-900 px-3 text-white">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-emerald-500">
          <ChipIcon className="h-5 w-5" />
        </span>
        <div className="hidden leading-tight xl:block">
          <p className="text-sm font-bold tracking-tight">Electronic Cart</p>
          <p className="text-[10px] text-slate-400">Design · Buy · Build</p>
        </div>
      </div>
      <span className="h-6 w-px bg-slate-700" />
      <input
        value={projectName}
        onChange={(e) => setProjectName(e.target.value)}
        aria-label="Project name"
        className="w-40 min-w-0 rounded-md border border-transparent bg-transparent px-2 py-1 text-sm text-slate-100 outline-none hover:border-slate-700 focus:border-blue-500 focus:bg-slate-800"
      />
      <Group>
        <HeaderButton
          label="New project"
          onClick={() => {
            newProject();
            const { settings, fitSheet } = useEditorStore.getState();
            if (settings.showSheet) fitSheet();
          }}
        >
          New
        </HeaderButton>
        <HeaderButton label="Open project (Ctrl+O)" onClick={() => fileInput.current?.click()}>
          Open
        </HeaderButton>
        <HeaderButton label="Save project (Ctrl+S)" onClick={saveProjectFile}>
          Save
        </HeaderButton>
      </Group>
      <input
        ref={fileInput}
        data-testid="open-input"
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={openFile}
      />

      <div className="ml-auto flex items-center gap-2">
        <Group>
          <HeaderButton label="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo}>
            ↶
          </HeaderButton>
          <HeaderButton label="Redo (Ctrl+Y)" onClick={redo} disabled={!canRedo}>
            ↷
          </HeaderButton>
        </Group>
        <Group>
          <HeaderButton label="Rotate (R)" onClick={rotateSelected} disabled={!hasComponent}>
            <RotateIcon />
          </HeaderButton>
          <HeaderButton label="Delete (Del)" onClick={deleteSelected} disabled={!selectedId}>
            <TrashIcon />
          </HeaderButton>
        </Group>
        <Group>
          <HeaderButton label="Zoom out" onClick={() => zoom(1 / 1.2)}>
            <MinusIcon />
          </HeaderButton>
          <HeaderButton label="Reset zoom to 100%" onClick={() => zoom(1 / scale)}>
            <span className="w-9 tabular-nums">{Math.round(scale * 100)}%</span>
          </HeaderButton>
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
        <ExportMenu />
        <Group>
          <HeaderButton label="Keyboard shortcuts" onClick={onHelp}>
            ?
          </HeaderButton>
        </Group>
      </div>
    </header>
  );
}
