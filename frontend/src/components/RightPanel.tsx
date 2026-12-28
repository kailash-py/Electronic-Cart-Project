import { useMemo, useState } from 'react';
import { buildCart } from '../cart/cart';
import { useEditorStore } from '../store/editorStore';
import { useProjectParts } from '../store/useProject';
import CanvasPanel from './CanvasPanel';
import CartPanel from './CartPanel';
import CheckPanel from './CheckPanel';

type Tab = 'shopping' | 'canvas' | 'check';

/** One side panel with tabs: shopping cart, canvas properties and circuit check. */
export default function RightPanel() {
  const [tab, setTab] = useState<Tab>('shopping');
  const components = useProjectParts();
  const extras = useEditorStore((s) => s.cartExtras);
  const { itemCount } = useMemo(() => buildCart(components, extras), [components, extras]);

  const tabButton = (id: Tab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => setTab(id)}
      className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-2 text-xs font-bold ${
        tab === id ? 'border-blue-600 bg-white text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'
      }`}
    >
      {label}
    </button>
  );

  return (
    <aside aria-label="Side panel" className="flex w-72 shrink-0 flex-col border-l border-slate-200 bg-slate-50">
      <div role="tablist" className="flex shrink-0 border-b border-slate-200 bg-slate-100">
        {tabButton('shopping', itemCount ? `Shopping (${itemCount})` : 'Shopping')}
        {tabButton('canvas', 'Canvas')}
        {tabButton('check', 'Check')}
      </div>
      {tab === 'shopping' ? <CartPanel /> : tab === 'canvas' ? <CanvasPanel /> : <CheckPanel />}
    </aside>
  );
}
