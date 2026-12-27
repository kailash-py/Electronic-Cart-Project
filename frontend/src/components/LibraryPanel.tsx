import { useState, type DragEvent } from 'react';
import { CATALOG, CATEGORIES, searchCatalog, type ComponentDef } from '../library/catalog';
import { formatPrice } from '../cart/cart';
import { ChevronIcon, SearchIcon } from './icons';
import SymbolThumbnail from './SymbolThumbnail';

export const DRAG_TYPE = 'application/x-component-type';

function LibraryItem({ def }: { def: ComponentDef }) {
  const onDragStart = (e: DragEvent) => {
    e.dataTransfer.setData(DRAG_TYPE, def.type);
    e.dataTransfer.effectAllowed = 'copy';
  };
  return (
    <div
      draggable
      onDragStart={onDragStart}
      data-component={def.type}
      title={`Drag ${def.name} onto the canvas`}
      className="flex cursor-grab flex-col items-center rounded-lg border border-slate-200 bg-white p-1.5 transition hover:-translate-y-px hover:border-blue-400 hover:shadow-md active:cursor-grabbing"
    >
      <SymbolThumbnail type={def.type} />
      <span className="mt-1 text-center text-[11px] font-semibold leading-tight text-slate-700">{def.name}</span>
      <span className="mt-0.5 text-[10px] text-slate-400">
        {def.price === undefined ? def.value : formatPrice(def.price)}
      </span>
    </div>
  );
}

export default function LibraryPanel() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({ Passives: true });
  const results = searchCatalog(query);
  const searching = query.trim() !== '';

  return (
    <aside aria-label="Component library" className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-slate-50">
      <div className="border-b border-slate-200 bg-white p-2.5">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">Components</h2>
          <span className="text-[10px] text-slate-400">{CATALOG.length} parts</span>
        </div>
        <label className="flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-2 text-slate-400 focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100">
          <SearchIcon />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search parts…"
            aria-label="Search components"
            className="w-full bg-transparent py-1.5 text-sm text-slate-800 outline-none"
          />
        </label>
      </div>

      <div className="flex-1 overflow-y-auto">
        {CATEGORIES.map((category) => {
          const items = results.filter((d) => d.category === category);
          if (!items.length) return null;
          const expanded = searching || !!open[category];
          return (
            <section key={category} className="border-b border-slate-200">
              <button
                type="button"
                onClick={() => setOpen({ ...open, [category]: !expanded })}
                aria-expanded={expanded}
                className="flex w-full items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ChevronIcon className={`h-3.5 w-3.5 text-slate-400 transition-transform ${expanded ? 'rotate-90' : ''}`} />
                {category}
                <span className="ml-auto rounded-full bg-slate-200 px-1.5 text-[10px] text-slate-500">{items.length}</span>
              </button>
              {expanded && (
                <div className="grid grid-cols-2 gap-1.5 px-2 pb-2">
                  {items.map((d) => (
                    <LibraryItem key={d.type} def={d} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
        {!results.length && <p className="p-3 text-sm text-slate-500">No components match “{query}”.</p>}
      </div>
    </aside>
  );
}
