import { useState } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { contentOf } from '../../store/sheets';

/** Sheet tabs under the canvas, with the title block switch at the right. */
export default function SheetTabs() {
  const sheets = useEditorStore((s) => s.sheets);
  const active = useEditorStore((s) => s.activeSheet);
  const settings = useEditorStore((s) => s.settings);
  const [renaming, setRenaming] = useState<string | null>(null);
  const { addSheet, switchSheet, renameSheet, deleteSheet, updateSettings } = useEditorStore.getState();

  const remove = (id: string, name: string) => {
    const empty = !contentOf(useEditorStore.getState(), id).components.length;
    if (empty || window.confirm(`Delete ${name} and everything on it? You can undo this.`)) deleteSheet(id);
  };

  return (
    <nav aria-label="Sheets" className="flex h-8 shrink-0 items-center gap-1 border-t border-slate-300 bg-slate-100 px-2">
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
        {sheets.map((sheet) => (
          <div
            key={sheet.id}
            className={`flex h-6 shrink-0 items-center rounded-md border text-xs ${
              sheet.id === active
                ? 'border-blue-500 bg-white font-semibold text-blue-700'
                : 'border-slate-300 bg-slate-50 text-slate-600 hover:bg-white'
            }`}
          >
            {renaming === sheet.id ? (
              <input
                autoFocus
                aria-label="Sheet name"
                defaultValue={sheet.name}
                onFocus={(e) => e.target.select()}
                onBlur={(e) => {
                  renameSheet(sheet.id, e.target.value);
                  setRenaming(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') e.currentTarget.value = sheet.name;
                  if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
                }}
                className="w-24 rounded-md px-2 outline-none"
              />
            ) : (
              <button
                type="button"
                aria-current={sheet.id === active ? 'page' : undefined}
                title="Double-click to rename"
                onClick={() => switchSheet(sheet.id)}
                onDoubleClick={() => setRenaming(sheet.id)}
                className="h-full px-2.5"
              >
                {sheet.name}
              </button>
            )}
            {sheets.length > 1 && (
              <button
                type="button"
                aria-label={`Delete ${sheet.name}`}
                onClick={() => remove(sheet.id, sheet.name)}
                className="mr-1 rounded px-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={addSheet}
        className="h-6 shrink-0 rounded-md border border-dashed border-slate-400 px-2 text-xs font-semibold text-slate-600 hover:bg-white"
      >
        + Add sheet
      </button>
      <label className="ml-auto flex shrink-0 items-center gap-1.5 text-[11px] text-slate-600">
        <input
          type="checkbox"
          checked={settings.showTitleBlock}
          onChange={() => updateSettings({ showTitleBlock: !settings.showTitleBlock })}
          className="accent-blue-600"
        />
        Title block
      </label>
    </nav>
  );
}
