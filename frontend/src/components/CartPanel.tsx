import { useCallback, useMemo, useState } from 'react';
import { buildCart, formatPrice, type CartLine } from '../cart/cart';
import { useEditorStore } from '../store/editorStore';
import { useProjectParts } from '../store/useProject';
import AssemblyDialog from './AssemblyDialog';
import { CartIcon, MinusIcon, PlusIcon, ToolIcon, UploadIcon } from './icons';
import SymbolThumbnail from './SymbolThumbnail';

function CartItem({ line }: { line: CartLine }) {
  const changeQuantity = useEditorStore.getState().changeQuantity;
  const difference = line.quantity - line.needed;
  const button =
    'flex h-6 w-6 items-center justify-center text-slate-600 enabled:hover:bg-emerald-50 enabled:hover:text-emerald-700 disabled:cursor-not-allowed disabled:text-slate-300';
  return (
    <li data-cart={line.type} className="rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
      <div className="flex gap-2.5">
        <div className="flex w-14 shrink-0 items-center rounded-lg bg-slate-50 p-1">
          <SymbolThumbnail type={line.type} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-slate-800">{line.name}</p>
          <p className="truncate text-[11px] text-slate-500">
            {line.value} · {formatPrice(line.unitPrice)} each
          </p>
          <div className="mt-1 flex items-center justify-between">
            <div className="flex items-center overflow-hidden rounded-md border border-slate-300">
              <button
                type="button"
                className={button}
                aria-label={`Decrease ${line.name}`}
                onClick={() => changeQuantity(line.key, -1)}
                disabled={line.quantity === 0}
              >
                <MinusIcon className="h-3 w-3" />
              </button>
              <span data-testid="quantity" className="w-7 border-x border-slate-300 text-center text-xs font-bold tabular-nums">
                {line.quantity}
              </span>
              <button type="button" className={button} aria-label={`Increase ${line.name}`} onClick={() => changeQuantity(line.key, 1)}>
                <PlusIcon className="h-3 w-3" />
              </button>
            </div>
            <span data-testid="line-total" className="text-sm font-bold tabular-nums text-slate-900">
              {formatPrice(line.total)}
            </span>
          </div>
        </div>
      </div>
      <p className="mt-1 text-[10px] text-slate-400">
        {line.gatesPerChip
          ? `${line.used} gate${line.used === 1 ? '' : 's'} in circuit · ${line.gatesPerChip} gates per chip`
          : `${line.used} in circuit`}
        {difference > 0 && <span className="text-emerald-600"> · {difference} spare</span>}
        {difference < 0 && <span className="text-amber-600"> · {-difference} short of circuit</span>}
      </p>
    </li>
  );
}

export default function CartPanel() {
  const components = useProjectParts();
  const extras = useEditorStore((s) => s.cartExtras);
  const { lines, itemCount, total } = useMemo(() => buildCart(components, extras), [components, extras]);
  const [dialog, setDialog] = useState<'form' | 'photo' | null>(null);
  const closeDialog = useCallback(() => setDialog(null), []);

  return (
    <section aria-label="Shopping cart" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-2.5 text-white">
        <CartIcon className="h-5 w-5" />
        <h2 className="text-sm font-bold">Your Cart</h2>
        <span className="ml-auto rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
          {itemCount} item{itemCount === 1 ? '' : 's'}
        </span>
      </div>

      {lines.length ? (
        <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
          {lines.map((line) => (
            <CartItem key={line.key} line={line} />
          ))}
        </ul>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <CartIcon className="h-10 w-10 text-slate-300" />
          <p className="text-sm text-slate-500">Components you drop on the canvas are added here automatically.</p>
        </div>
      )}

      <div className="border-t border-slate-200 bg-white px-3 py-2">
        {lines.length > 0 && (
          <div className="mb-1 max-h-16 overflow-y-auto border-b border-dashed border-slate-300 pb-1">
            {lines
              .filter((l) => l.quantity > 0)
              .map((l) => (
                <div key={l.key} className="flex justify-between gap-2 text-[11px] text-slate-500">
                  <span className="truncate">
                    {l.name} ({l.value}) × {l.quantity}
                  </span>
                  <span className="tabular-nums">{formatPrice(l.total)}</span>
                </div>
              ))}
          </div>
        )}
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-semibold text-slate-700">Total</span>
          <span data-testid="cart-total" className="text-xl font-bold tabular-nums text-emerald-700">
            {formatPrice(total)}
          </span>
        </div>
        <p className="text-[10px] text-slate-400">Sample prices, for demonstration only.</p>
      </div>

      <div className="bg-gradient-to-br from-slate-900 to-blue-900 p-3 text-white">
        <p className="flex items-center gap-1.5 text-sm font-bold">
          <ToolIcon className="h-4 w-4 text-amber-400" />
          Get This Project Built By Us
        </p>
        <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
          We assemble your project and deliver it to your doorstep.
        </p>
        <button
          type="button"
          onClick={() => setDialog('form')}
          className="mt-2 w-full rounded-lg bg-amber-400 py-1.5 text-sm font-bold text-slate-900 hover:bg-amber-300"
        >
          Assemble my project
        </button>
        <button
          type="button"
          onClick={() => setDialog('photo')}
          className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/30 py-1.5 text-xs font-semibold hover:bg-white/10"
        >
          <UploadIcon className="h-3.5 w-3.5" />
          Upload circuit photo
        </button>
      </div>

      {dialog && <AssemblyDialog startWithPhoto={dialog === 'photo'} onClose={closeDialog} />}
    </section>
  );
}
