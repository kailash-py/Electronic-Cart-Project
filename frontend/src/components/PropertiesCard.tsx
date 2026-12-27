import { getDef, getSymbol } from '../library/catalog';
import { useEditorStore } from '../store/editorStore';

/** Details of the selected component, with an editable value. */
export default function PropertiesCard() {
  const component = useEditorStore((s) => s.components.find((c) => c.id === s.selectedId));
  if (!component) return null;
  const def = getDef(component.type);
  const pins = def.category === 'Net' || !def.prefix ? [] : getSymbol(component.type).pins;
  const valueLabel =
    component.type === 'text' ? 'Text' : def.category === 'Net' || !def.prefix ? 'Net name' : 'Value';
  const hasValue = component.type !== 'noconnect' && component.type !== 'busentry' && component.type !== 'gnd';

  return (
    <section
      aria-label="Properties"
      className="absolute right-3 top-3 w-52 rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="truncate text-sm font-bold text-slate-800">{def.name}</h3>
        <span className="font-mono text-slate-500">{component.ref}</span>
      </div>
      {hasValue && (
        <label className="mt-2 block text-slate-500">
          {valueLabel}
          <input
            key={component.id}
            value={component.value}
            onChange={(e) => useEditorStore.getState().setValue(component.id, e.target.value)}
            className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </label>
      )}
      <p className="mt-2 font-mono text-[10px] text-slate-400">
        X {component.x} · Y {component.y} · {component.rotation}°
      </p>
      {pins.length > 0 && (
        <table className="mt-2 block max-h-36 overflow-y-auto border-t border-slate-100">
          <tbody>
            {pins.map((p) => (
              <tr key={p.number}>
                <td className="w-10 py-0.5 font-mono text-slate-400">{p.number}</td>
                <td className="text-slate-700">{p.name || `Pin ${p.number}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
