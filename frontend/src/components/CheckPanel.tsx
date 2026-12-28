import { useMemo } from 'react';
import { checkCircuit, netlist, type Issue } from '../circuit';
import { useEditorStore } from '../store/editorStore';
import { sheetOfParts } from '../store/sheets';
import { useProjectParts, useProjectWires } from '../store/useProject';

const STYLE: Record<Issue['severity'], string> = {
  error: 'border-red-200 bg-red-50 text-red-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  info: 'border-sky-200 bg-sky-50 text-sky-800',
};

/** Live design check and net list, to catch wiring mistakes before buying parts. */
export default function CheckPanel() {
  const components = useProjectParts();
  const wires = useProjectWires();
  const { issues, nets } = useMemo(() => {
    const sheetOf = sheetOfParts(useEditorStore.getState());
    return { issues: checkCircuit(components, wires, sheetOf), nets: netlist(components, wires, sheetOf) };
  }, [components, wires]);
  const heading = 'text-[11px] font-bold uppercase tracking-wide text-slate-500';

  return (
    <div aria-label="Circuit check" className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
      <section className="space-y-1.5">
        <h3 className={heading}>Design check</h3>
        {!components.length ? (
          <p className="text-xs text-slate-500">Place some components and the check runs by itself.</p>
        ) : !issues.length ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-800">
            No problems found.
          </p>
        ) : (
          <ul className="space-y-1">
            {issues.map((issue, i) => (
              <li key={i}>
                <button
                  type="button"
                  disabled={!issue.componentId}
                  onClick={() => useEditorStore.getState().focusOn(issue.componentId!)}
                  className={`w-full rounded-lg border p-2 text-left text-xs enabled:hover:brightness-95 ${STYLE[issue.severity]}`}
                >
                  {issue.message}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[10px] text-slate-400">
          Checks connections only. It is not a simulation and does not check voltages or currents.
        </p>
      </section>

      <section className="space-y-1.5">
        <h3 className={heading}>Nets ({nets.length})</h3>
        <table className="w-full text-xs">
          <tbody>
            {nets.map((net, i) => (
              <tr key={i} className="border-b border-slate-200 align-top">
                <td className="py-1 pr-2 font-mono font-semibold text-slate-700">{net.name}</td>
                <td className="py-1 font-mono text-slate-500">{net.pins.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
