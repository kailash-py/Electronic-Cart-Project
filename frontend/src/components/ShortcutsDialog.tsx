import { TOOLS } from '../tools';

const EDITING: [string, string][] = [
  ['Ctrl + Z', 'Undo'],
  ['Ctrl + Y', 'Redo'],
  ['Ctrl + C / V', 'Copy and paste a part'],
  ['Ctrl + D', 'Duplicate'],
  ['Arrow keys', 'Nudge the selected part'],
  ['R / Shift + R', 'Rotate right / left'],
  ['H / Shift + H', 'Flip horizontal / vertical'],
  ['F2', 'Rename (or double-click)'],
  ['L', 'Lock or unlock'],
  ['Delete', 'Delete'],
  ['Enter', 'Finish a wire or bus'],
  ['Esc', 'Cancel'],
  ['Space + drag', 'Pan'],
  ['Mouse wheel', 'Zoom'],
  ['Ctrl + S / O', 'Save / open project'],
];

export default function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const column = (title: string, rows: [string, string][]) => (
    <div>
      <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">{title}</h3>
      {rows.map(([key, what]) => (
        <p key={key} className="flex items-center justify-between gap-3 py-0.5 text-xs text-slate-700">
          {what}
          <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 font-mono text-[10px]">{key}</kbd>
        </p>
      ))}
    </div>
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-800">Keyboard shortcuts</h2>
          <button type="button" autoFocus onClick={onClose} className="rounded-md px-2 text-slate-500 hover:bg-slate-100">
            Close
          </button>
        </div>
        <div className="grid grid-cols-2 gap-6">
          {column('Editing', EDITING)}
          {column('Tools', TOOLS.filter((t) => t.key).map((t) => [t.key!, t.name]))}
        </div>
      </section>
    </div>
  );
}
