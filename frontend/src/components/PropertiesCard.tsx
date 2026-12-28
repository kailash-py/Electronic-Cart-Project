import { useEffect, useRef, type ReactNode } from 'react';
import { getDef, getSymbol } from '../library/catalog';
import { footprintOptions, VALUE_OPTIONS } from '../library/options';
import { useEditorStore } from '../store/editorStore';
import { groupChange } from '../store/history';

let editCount = 0;

const input =
  'mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mt-1.5 block text-[11px] text-slate-500">
      {label}
      {children}
    </label>
  );
}

/** Every editable detail of the selected component. */
export default function PropertiesCard({ renameRequest }: { renameRequest: number }) {
  const component = useEditorStore((s) => s.components.find((c) => c.id === s.selectedId));
  const nameInput = useRef<HTMLInputElement>(null);

  // Rename (F2, double-click or menu) puts the cursor in the name field.
  const handled = useRef(renameRequest);
  useEffect(() => {
    if (renameRequest === handled.current) return;
    handled.current = renameRequest;
    nameInput.current?.focus();
    nameInput.current?.select();
  }, [renameRequest]);

  if (!component || component.type === 'junction') return null;
  const def = getDef(component.type);
  const isPart = !!def.prefix;
  const pins = isPart ? getSymbol(component.type).pins : [];
  const valueLabel = component.type === 'text' ? 'Text' : isPart ? 'Value' : 'Net name';
  const hasValue = component.type !== 'noconnect' && component.type !== 'busentry' && !['gnd', 'agnd', 'earth'].includes(component.type);
  const { id } = component;
  const store = useEditorStore.getState();

  /** Props for a text field: one visit to the field is one undo step. */
  const edit = (field: string, value: string, change: (text: string) => void) => ({
    value,
    className: input,
    onFocus: () => (editCount += 1),
    onChange: (e: { target: { value: string } }) => {
      groupChange(`${field}:${id}:${editCount}`);
      change(e.target.value);
    },
  });
  const move = (axis: 'x' | 'y', text: string) => {
    const n = Number(text);
    if (text !== '' && Number.isFinite(n)) store.moveComponent(id, { x: component.x, y: component.y, [axis]: n });
  };

  return (
    <section
      aria-label="Properties"
      className="absolute right-3 top-3 max-h-[calc(100%-2.5rem)] w-60 overflow-y-auto rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="truncate text-sm font-bold text-slate-800">{def.name}</h3>
        <span className="font-mono text-slate-500">{component.ref}</span>
      </div>

      {isPart && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Designator">
              <input
                {...edit('ref', component.ref, (ref) => store.updateComponent(id, { ref }))}
                // A part always keeps a designator.
                onBlur={(e) => {
                  if (e.target.value.trim()) return;
                  let n = 1;
                  const used = new Set(useEditorStore.getState().components.map((c) => c.ref));
                  while (used.has(`${def.prefix}${n}`)) n += 1;
                  store.updateComponent(id, { ref: `${def.prefix}${n}` });
                }}
              />
            </Field>
            <div className="col-span-2">
              <Field label="Name (shown on canvas)">
                <input
                  ref={nameInput}
                  placeholder={def.name}
                  {...edit('name', component.name ?? '', (name) => store.updateComponent(id, { name }))}
                />
              </Field>
            </div>
          </div>
        </>
      )}
      {hasValue && (
        <Field label={valueLabel}>
          <input
            ref={isPart ? undefined : nameInput}
            list="value-options"
            {...edit('value', component.value, (value) => store.setValue(id, value))}
          />
        </Field>
      )}
      <datalist id="value-options">
        {(VALUE_OPTIONS[component.type] ?? []).map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      {isPart && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Footprint / package">
              <input
                list="footprint-options"
                {...edit('footprint', component.footprint ?? '', (footprint) => store.updateComponent(id, { footprint }))}
              />
            </Field>
            <Field label="Part number">
              <input
                {...edit('partNumber', component.partNumber ?? '', (partNumber) =>
                  store.updateComponent(id, { partNumber }),
                )}
              />
            </Field>
          </div>
          <datalist id="footprint-options">
            {footprintOptions(def.prefix).map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
          <Field label="Notes">
            <textarea
              rows={2}
              {...edit('notes', component.notes ?? '', (notes) => store.updateComponent(id, { notes }))}
            />
          </Field>
        </>
      )}

      <div className="grid grid-cols-3 items-end gap-2">
        {(['x', 'y'] as const).map((axis) => (
          <Field key={axis} label={`${axis.toUpperCase()} (px)`}>
            <input
              type="number"
              step={10}
              disabled={component.locked}
              {...edit(axis, String(component[axis]), (text) => move(axis, text))}
            />
          </Field>
        ))}
        <p className="pb-1 text-[11px] text-slate-500">
          {component.rotation}°{component.mirrored ? ' · mirrored' : ''}
        </p>
      </div>
      <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-600">
        <input
          type="checkbox"
          checked={!!component.locked}
          onChange={() => store.updateComponent(id, { locked: !component.locked })}
          className="accent-blue-600"
        />
        Lock position
      </label>

      {pins.length > 0 && (
        <table className="mt-2 block max-h-28 overflow-y-auto border-t border-slate-100">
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
