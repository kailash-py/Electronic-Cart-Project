/** Quick toolbar above the selected part, and the same actions as a right-click menu. */
import { useEffect } from 'react';
import { orientBounds, symbolBounds } from '../../geometry';
import { getDef, getSymbol } from '../../library/catalog';
import { useEditorStore, type CircuitComponent } from '../../store/editorStore';

export interface Action {
  label: string;
  icon: string;
  keys: string;
  disabled?: boolean;
  run: () => void;
}

export function partActions(component: CircuitComponent, onRename: () => void): Action[] {
  const s = useEditorStore.getState();
  const { locked } = component;
  return [
    { label: 'Rotate left', icon: '↺', keys: 'Shift+R', disabled: locked, run: () => s.transformSelected('ccw') },
    { label: 'Rotate right', icon: '↻', keys: 'R', disabled: locked, run: () => s.transformSelected('cw') },
    { label: 'Flip horizontal', icon: '⇋', keys: 'H', disabled: locked, run: () => s.transformSelected('flipH') },
    { label: 'Flip vertical', icon: '⇅', keys: 'Shift+H', disabled: locked, run: () => s.transformSelected('flipV') },
    { label: 'Rename', icon: '✎', keys: 'F2', run: onRename },
    {
      label: 'Duplicate',
      icon: '⧉',
      keys: 'Ctrl+D',
      run: () => s.pasteComponent(component, { x: component.x + 40, y: component.y + 40 }),
    },
    {
      label: locked ? 'Unlock' : 'Lock',
      icon: locked ? '🔒' : '🔓',
      keys: 'L',
      run: () => s.updateComponent(component.id, { locked: !locked }),
    },
    { label: 'Delete', icon: '🗑', keys: 'Del', disabled: locked, run: () => s.deleteSelected() },
  ];
}

interface Props {
  onRename: () => void;
  menu: { x: number; y: number } | null;
  closeMenu: () => void;
}

export default function PartActions({ onRename, menu, closeMenu }: Props) {
  const component = useEditorStore((s) => s.components.find((c) => c.id === s.selectedId));
  const view = useEditorStore((s) => s.view);
  const tool = useEditorStore((s) => s.tool);

  // The menu closes on a click elsewhere or Escape.
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest('[role="menu"]')) closeMenu();
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', close);
    };
  }, [menu, closeMenu]);

  if (!component || tool !== 'select' || getDef(component.type).category === 'Net' && component.type === 'junction') {
    return null;
  }
  const actions = partActions(component, onRename);
  const box = orientBounds(symbolBounds(getSymbol(component.type, component.value)), component);
  const center = component.x * view.scale + view.x;
  // Above the part and its labels, or below it when there is no room.
  const above = (component.y + box.y - 34) * view.scale + view.y - 34;
  const top = above > 4 ? above : (component.y + box.y + box.height + 26) * view.scale + view.y;

  return (
    <>
      <div
        role="toolbar"
        aria-label="Part actions"
        className="absolute z-10 flex -translate-x-1/2 gap-0.5 rounded-lg bg-slate-900 p-1 shadow-xl"
        style={{ left: center, top }}
      >
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            aria-label={a.label}
            title={`${a.label} (${a.keys})`}
            disabled={a.disabled}
            onClick={a.run}
            className="h-6 w-6 rounded text-sm leading-none text-white enabled:hover:bg-blue-600 disabled:opacity-35"
          >
            {a.icon}
          </button>
        ))}
      </div>

      {menu && (
        <ul
          role="menu"
          className="fixed z-30 w-48 rounded-lg border border-slate-200 bg-white py-1 text-xs text-slate-700 shadow-2xl"
          style={{
            left: Math.min(menu.x, window.innerWidth - 200),
            top: Math.min(menu.y, window.innerHeight - 250),
          }}
        >
          {actions.map((a) => (
            <li key={a.label}>
              <button
                type="button"
                role="menuitem"
                disabled={a.disabled}
                onClick={() => {
                  closeMenu();
                  a.run();
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left enabled:hover:bg-blue-50 disabled:text-slate-300"
              >
                <span className="w-4 text-center">{a.icon}</span>
                {a.label}
                <span className="ml-auto font-mono text-[10px] text-slate-400">{a.keys}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
