/** Options of the active tool, or of the selected shape or wire, above the canvas. */
import type { ReactNode } from 'react';
import { paletteOf, WIRE_WIDTHS } from '../../canvasSettings';
import { isShapeKind, SWATCHES, type ShapeStyle } from '../../drawing';
import { useEditorStore } from '../../store/editorStore';
import { useToolOptions, type WireMode } from '../../store/toolOptions';
import { parsePinRef } from '../../wiring/engine';

const MODES: [WireMode, string][] = [
  ['orthogonal', '90°'],
  ['45', '45°'],
  ['free', 'Free'],
];
const SUPPLIES = ['VCC', '+3V3', '+5V', '+12V', '-12V'];

const chip = (on: boolean) =>
  `rounded-md border px-2 py-0.5 font-semibold ${
    on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-blue-50'
  }`;
const select = 'rounded-md border border-slate-300 bg-white px-1 py-0.5';

function Colors({ value, onPick }: { value: string; onPick: (color: string) => void }) {
  return (
    <span className="flex items-center gap-1">
      {SWATCHES.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`Colour ${color}`}
          onClick={() => onPick(color)}
          className={`h-4 w-4 rounded-full border-2 ${value === color ? 'border-slate-900' : 'border-white'}`}
          style={{ backgroundColor: color }}
        />
      ))}
      <input
        type="color"
        aria-label="Custom colour"
        value={value}
        onChange={(e) => onPick(e.target.value)}
        className="h-5 w-6 cursor-pointer"
      />
    </span>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex items-center gap-1">
      <input type="checkbox" checked={checked} onChange={onChange} />
      {label}
    </label>
  );
}

export default function ToolOptionsBar() {
  const tool = useEditorStore((s) => s.tool);
  const shape = useEditorStore((s) => s.shapes.find((i) => i.id === s.selectedId));
  const wire = useEditorStore((s) => s.wires.find((w) => w.id === s.selectedId));
  const components = useEditorStore((s) => s.components);
  const settings = useEditorStore((s) => s.settings);
  const { style, wireMode, flagName, netRef } = useToolOptions();

  let content: ReactNode = null;

  if (shape || isShapeKind(tool)) {
    const current: ShapeStyle = shape ?? style;
    const change = (patch: Partial<ShapeStyle>) => {
      useToolOptions.setState({ style: { ...useToolOptions.getState().style, ...patch } });
      if (shape) useEditorStore.getState().updateShape(shape.id, patch);
    };
    content = (
      <>
        <Colors value={current.color} onPick={(color) => change({ color })} />
        <select aria-label="Line width" className={select} value={current.width} onChange={(e) => change({ width: Number(e.target.value) })}>
          {[1, 2, 3, 5, 8].map((w) => (
            <option key={w} value={w}>
              {w} px
            </option>
          ))}
        </select>
        <Check label="Dashed" checked={current.dashed} onChange={() => change({ dashed: !current.dashed })} />
        <Check label="Fill" checked={current.filled} onChange={() => change({ filled: !current.filled })} />
      </>
    );
  } else if (wire) {
    const { styleWire } = useEditorStore.getState();
    const end = (ref: string) => {
      const { componentId, number } = parsePinRef(ref);
      const part = components.find((c) => c.id === componentId);
      return part?.ref ? `${part.ref}.${number}` : 'open';
    };
    let length = 0;
    for (let i = 2; i < wire.points.length; i += 2) {
      length += Math.hypot(wire.points[i] - wire.points[i - 2], wire.points[i + 1] - wire.points[i - 1]);
    }
    content = (
      <>
        <span className="font-mono font-semibold">
          {end(wire.fromPin)} → {end(wire.toPin)}
        </span>
        <span className="text-slate-500">{Math.round(length)} px</span>
        <Colors value={wire.color ?? paletteOf(settings).wire} onPick={(color) => styleWire(wire.id, { color })} />
        <select
          aria-label="Wire thickness"
          className={select}
          value={wire.width ?? settings.wireWidth}
          onChange={(e) => styleWire(wire.id, { width: Number(e.target.value) })}
        >
          {WIRE_WIDTHS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <Check label="Dashed" checked={!!wire.dashed} onChange={() => styleWire(wire.id, { dashed: !wire.dashed })} />
        <button
          type="button"
          className={chip(false)}
          onClick={() => styleWire(wire.id, { color: undefined, width: undefined, dashed: undefined })}
        >
          Default style
        </button>
      </>
    );
  } else if (tool === 'highlight') {
    content = <span>{netRef ? 'Net highlighted · click empty canvas to clear' : 'Click a wire or pin to highlight its whole net'}</span>;
  } else if (tool === 'erase') {
    content = <span>Click a part, wire, bus or shape to delete it · Ctrl+Z brings it back</span>;
  } else if (tool === 'wire') {
    content = (
      <>
        <span className="text-slate-500">Routing</span>
        {MODES.map(([mode, label]) => (
          <button key={mode} type="button" className={chip(wireMode === mode)} onClick={() => useToolOptions.setState({ wireMode: mode })}>
            {label}
          </button>
        ))}
      </>
    );
  } else if (tool === 'vcc') {
    content = (
      <>
        <span className="text-slate-500">Supply</span>
        {SUPPLIES.map((name) => (
          <button key={name} type="button" className={chip(flagName === name)} onClick={() => useToolOptions.setState({ flagName: name })}>
            {name}
          </button>
        ))}
        <input
          aria-label="Supply name"
          value={flagName}
          onChange={(e) => useToolOptions.setState({ flagName: e.target.value })}
          className="w-16 rounded-md border border-slate-300 px-1.5 py-0.5"
        />
      </>
    );
  }

  if (!content) return null;
  return (
    <div
      role="toolbar"
      aria-label="Tool options"
      className="absolute left-2 top-2 z-10 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs text-slate-700 shadow-lg"
    >
      {content}
    </div>
  );
}
