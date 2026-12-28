import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { assemblyEstimate, buildCart, formatPrice } from '../cart/cart';
import { useEditorStore } from '../store/editorStore';
import { everyComponent, listSheets } from '../store/sheets';
import { useProjectParts } from '../store/useProject';
import { UploadIcon } from './icons';

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const field =
  'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

/** Builds the request file. There is no order server yet, so nothing is sent anywhere. */
function downloadRequest(contact: Record<string, string>, photo: { name: string; data: string } | null) {
  const s = useEditorStore.getState();
  const cart = buildCart(everyComponent(s), s.cartExtras);
  const request = {
    project: s.projectName,
    contact,
    parts: cart.lines.map(({ name, value, quantity, unitPrice }) => ({ name, value, quantity, unitPrice })),
    partsTotal: cart.total,
    assemblyEstimate: assemblyEstimate(cart.itemCount),
    circuit: { sheets: listSheets(s) },
    photo,
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(request, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'assembly-request.json';
  link.click();
  URL.revokeObjectURL(url);
}

export default function AssemblyDialog({ startWithPhoto, onClose }: { startWithPhoto: boolean; onClose: () => void }) {
  const components = useProjectParts();
  const extras = useEditorStore((s) => s.cartExtras);
  const cart = buildCart(components, extras);
  const [photo, setPhoto] = useState<{ name: string; data: string } | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    // Capture phase, so editor shortcuts do not act on the canvas behind the dialog.
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const onPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > MAX_PHOTO_BYTES) {
      setError('Choose an image smaller than 8 MB.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => setPhoto({ name: file.name, data: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!cart.itemCount && !photo) {
      setError('Add components to the canvas or upload a circuit photo first.');
      return;
    }
    setError('');
    downloadRequest(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>, photo);
    setSaved(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Get this project built by us"
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between bg-gradient-to-r from-slate-900 to-blue-900 px-5 py-4 text-white">
          <div>
            <h2 className="text-lg font-bold">Get this project built by us</h2>
            <p className="text-xs text-slate-300">Electronic Cart assembles your circuit and delivers it to you.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-2xl leading-none text-slate-300 hover:text-white">
            ×
          </button>
        </div>

        <form onSubmit={onSubmit} onChange={() => setSaved(false)} className="space-y-3 p-5 text-xs font-medium text-slate-600">
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
            <p>
              <span className="block text-lg font-bold text-slate-900">{cart.itemCount}</span>parts
            </p>
            <p>
              <span className="block text-lg font-bold text-slate-900">{formatPrice(cart.total)}</span>components
            </p>
            <p>
              <span className="block text-lg font-bold text-emerald-700">{formatPrice(assemblyEstimate(cart.itemCount))}</span>
              assembly (sample)
            </p>
          </div>

          <label className="block cursor-pointer rounded-xl border-2 border-dashed border-slate-300 p-3 text-center hover:border-blue-400 hover:bg-blue-50">
            {photo ? (
              <>
                <img src={photo.data} alt="Uploaded circuit" className="mx-auto max-h-32 rounded" />
                <span className="mt-1 block truncate text-slate-500">{photo.name} · click to change</span>
              </>
            ) : (
              <span className="flex flex-col items-center gap-1 text-slate-500">
                <UploadIcon className="h-6 w-6 text-blue-600" />
                <span className="text-sm font-semibold text-slate-700">Upload circuit photo</span>
                We can build the project from a photo or sketch of any circuit
              </span>
            )}
            <input type="file" accept="image/*" onChange={onPhoto} autoFocus={startWithPhoto} className="sr-only" />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label>
              Name
              <input name="name" required className={field} autoFocus={!startWithPhoto} />
            </label>
            <label>
              Phone
              <input name="phone" type="tel" required pattern="[0-9+\- ]{8,15}" className={field} />
            </label>
          </div>
          <label className="block">
            Email
            <input name="email" type="email" required className={field} />
          </label>
          <label className="block">
            Notes for our engineers
            <textarea name="notes" rows={2} className={field} placeholder="Enclosure, power supply, deadline…" />
          </label>

          {error && <p role="alert" className="text-red-600">{error}</p>}
          {saved && (
            <p role="status" className="rounded-lg bg-amber-50 p-2 text-amber-800">
              Saved as assembly-request.json. It has <strong>not been sent</strong>: online ordering is not connected yet.
            </p>
          )}
          <button type="submit" className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700">
            Save assembly request
          </button>
        </form>
      </div>
    </div>
  );
}
