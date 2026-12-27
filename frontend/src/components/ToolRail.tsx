import { useEditorStore } from '../store/editorStore';
import { TOOLS } from '../tools';

/** EasyEDA-style wiring tools. */
export default function ToolRail() {
  const active = useEditorStore((s) => s.tool);
  return (
    <nav aria-label="Wiring tools" className="flex w-12 shrink-0 flex-col items-center gap-0.5 overflow-y-auto border-r border-slate-200 bg-white py-2">
      {TOOLS.map(({ id, name, key, Icon, divider }) => (
        <div key={id} className="flex flex-col items-center">
          {divider && <span className="my-1 h-px w-6 bg-slate-200" />}
          <button
            type="button"
            onClick={() => useEditorStore.getState().setTool(id)}
            aria-label={name}
            aria-pressed={active === id}
            title={`${name} (${key})`}
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              active === id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className="h-5 w-5" />
          </button>
        </div>
      ))}
    </nav>
  );
}
