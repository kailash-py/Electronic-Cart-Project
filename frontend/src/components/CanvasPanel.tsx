import type { ReactNode } from 'react';
import {
  DEFAULT_SETTINGS,
  EDITABLE_COLORS,
  formatLength,
  paletteOf,
  SYMBOL_WIDTHS,
  WIRE_WIDTHS,
  GRID_SIZES,
  MAJOR_EVERY,
  SHEET_SIZES,
  sheetPixels,
  SNAP_SIZES,
  THEMES,
  type CanvasSettings,
  type GridStyle,
  type Theme,
  type Unit,
} from '../canvasSettings';
import { useEditorStore } from '../store/editorStore';

const field =
  'w-32 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 outline-none focus:border-blue-500';
const button = 'rounded-md border border-slate-300 bg-white py-1 text-xs font-semibold text-slate-700 hover:bg-blue-50';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 border-b border-slate-200 p-3">
      <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-2 text-xs text-slate-700">
      {label}
      {children}
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <Row label={label}>
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 accent-blue-600" />
    </Row>
  );
}

/** Settings of the workspace itself: appearance, grid, snap, view and drawing sheet. */
export default function CanvasPanel() {
  const settings = useEditorStore((s) => s.settings);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const scale = useEditorStore((s) => s.view.scale);
  const projectName = useEditorStore((s) => s.projectName);
  const parts = useEditorStore((s) => s.components.filter((c) => c.ref).length);
  const wires = useEditorStore((s) => s.wires.length);
  const buses = useEditorStore((s) => s.buses.length);
  const { updateSettings, toggleSnap, zoom, fitToContent, fitSheet, setProjectName } = useEditorStore.getState();

  const palette = paletteOf(settings);
  const sheet = sheetPixels(settings.sheetSize);
  const length = (px: number) => `${formatLength(px, settings.unit)} ${settings.unit}`;

  /** A drop-down bound to one setting. */
  const choose = <K extends keyof CanvasSettings>(key: K, options: [CanvasSettings[K], string][]) => (
    <select
      className={field}
      value={String(settings[key])}
      onChange={(e) => {
        const picked = options.find(([value]) => String(value) === e.target.value);
        if (picked) updateSettings({ [key]: picked[0] });
      }}
    >
      {options.map(([value, label]) => (
        <option key={String(value)} value={String(value)}>
          {label}
        </option>
      ))}
    </select>
  );

  return (
    <div aria-label="Canvas properties" className="min-h-0 flex-1 overflow-y-auto">
      <Section title="Theme">
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(THEMES) as Theme[]).map((theme) => {
            const { name, palette: swatch } = THEMES[theme];
            return (
              <button
                key={theme}
                type="button"
                aria-pressed={settings.theme === theme}
                // A theme replaces any colours picked by hand.
                onClick={() => updateSettings({ theme, colors: {} })}
                className={`rounded-md border-2 py-1.5 text-[11px] font-semibold ${
                  settings.theme === theme ? 'border-blue-600' : 'border-slate-200'
                }`}
                style={{ backgroundColor: swatch.background, color: swatch.refText }}
              >
                {name}
                <span className="mt-1 flex justify-center gap-1">
                  {[swatch.symbol, swatch.wire, swatch.bus].map((color) => (
                    <span key={color} className="h-1.5 w-3 rounded-full" style={{ backgroundColor: color }} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Colours">
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
          {EDITABLE_COLORS.map(([key, label]) => (
            <label key={key} className="flex items-center gap-1.5 text-[11px] text-slate-700">
              <input
                type="color"
                value={palette[key]}
                onChange={(e) => updateSettings({ colors: { ...settings.colors, [key]: e.target.value } })}
                className="h-6 w-7 shrink-0 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
              />
              {label}
            </label>
          ))}
        </div>
        <button
          type="button"
          className={`${button} w-full disabled:opacity-40`}
          disabled={!Object.keys(settings.colors).length}
          onClick={() => updateSettings({ colors: {} })}
        >
          Use theme colours
        </button>
      </Section>

      <Section title="Lines and labels">
        <Row label="Component lines">{choose('symbolWidth', SYMBOL_WIDTHS)}</Row>
        <Row label="Wire thickness">{choose('wireWidth', WIRE_WIDTHS)}</Row>
        {(
          [
            ['showRefs', 'Designators (R1, U1)'],
            ['showValues', 'Values'],
            ['showPinNumbers', 'Pin numbers'],
            ['showPinNames', 'Pin names'],
          ] as const
        ).map(([key, label]) => (
          <Toggle key={key} label={label} checked={settings[key]} onChange={() => updateSettings({ [key]: !settings[key] })} />
        ))}
      </Section>

      <Section title="Grid">
        <Row label="Style">
          {choose('gridStyle', (['lines', 'dots', 'none'] as GridStyle[]).map((v) => [v, v[0].toUpperCase() + v.slice(1)]))}
        </Row>
        <Row label="Spacing">{choose('gridSize', GRID_SIZES.map((v) => [v, length(v)]))}</Row>
        <Row label="Darker line every">{choose('majorEvery', MAJOR_EVERY.map((v) => [v, `${v} squares`]))}</Row>
      </Section>

      <Section title="Snap">
        <Toggle label="Snap to grid" checked={snapEnabled} onChange={toggleSnap} />
        <Row label="Snap step">{choose('snapSize', SNAP_SIZES.map((v) => [v, length(v)]))}</Row>
      </Section>

      <Section title="View and scale">
        <Row label="Units">
          {choose('unit', [
            ['mm', 'Millimetres'],
            ['mil', 'Mils'],
            ['px', 'Pixels'],
          ] as [Unit, string][])}
        </Row>
        <Row label={`Zoom ${Math.round(scale * 100)}%`}>
          <input
            type="range"
            aria-label="Zoom"
            min={20}
            max={400}
            step={5}
            value={Math.round(scale * 100)}
            onChange={(e) => zoom(Number(e.target.value) / 100 / scale)}
            className="w-32 accent-blue-600"
          />
        </Row>
        <div className="grid grid-cols-4 gap-1">
          {[50, 100, 150, 200].map((percent) => (
            <button key={percent} type="button" className={button} onClick={() => zoom(percent / 100 / scale)}>
              {percent}%
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button type="button" className={button} onClick={fitToContent}>
            Fit parts
          </button>
          <button type="button" className={button} onClick={fitSheet}>
            Fit sheet
          </button>
        </div>
      </Section>

      <Section title="Guides">
        <Toggle
          label="Rulers"
          checked={settings.showRulers}
          onChange={() => updateSettings({ showRulers: !settings.showRulers })}
        />
        <Toggle
          label="Crosshair cursor"
          checked={settings.showCrosshair}
          onChange={() => updateSettings({ showCrosshair: !settings.showCrosshair })}
        />
        <Toggle
          label="Origin marker"
          checked={settings.showOrigin}
          onChange={() => updateSettings({ showOrigin: !settings.showOrigin })}
        />
      </Section>

      <Section title="Drawing sheet">
        <Toggle
          label="Show sheet border"
          checked={settings.showSheet}
          onChange={() => updateSettings({ showSheet: !settings.showSheet })}
        />
        <Toggle
          label="Show title block"
          checked={settings.showTitleBlock}
          onChange={() => updateSettings({ showTitleBlock: !settings.showTitleBlock })}
        />
        <Row label="Title position">
          {choose('titlePosition', [
            ['corner', 'Screen corner'],
            ['sheet', 'On the sheet'],
          ])}
        </Row>
        <Row label="Size">{choose('sheetSize', SHEET_SIZES.map((v) => [v, `${v} landscape`]))}</Row>
        <p className="text-right text-[10px] text-slate-400">
          {length(sheet.width)} × {length(sheet.height)}
        </p>
        <Row label="Title">
          <input className={field} value={projectName} onChange={(e) => setProjectName(e.target.value)} />
        </Row>
        {(
          [
            ['description', 'Description'],
            ['author', 'Drawn by'],
            ['company', 'College / Co.'],
          ] as const
        ).map(([key, label]) => (
          <Row key={key} label={label}>
            <input className={field} value={settings[key]} onChange={(e) => updateSettings({ [key]: e.target.value })} />
          </Row>
        ))}
        <Row label="Date">
          <input
            type="date"
            className={field}
            value={settings.date}
            onChange={(e) => updateSettings({ date: e.target.value })}
          />
        </Row>
        <Row label="Revision">
          <input className={field} value={settings.revision} onChange={(e) => updateSettings({ revision: e.target.value })} />
        </Row>
      </Section>

      <Section title="Circuit">
        <p className="text-xs text-slate-600">
          Parts {parts} · Wires {wires} · Buses {buses}
        </p>
        <button
          type="button"
          className={`${button} w-full`}
          onClick={() => {
            const { author, revision, company, date, description } = settings;
            // Keeps what the user typed; only the look of the canvas is reset.
            updateSettings({ ...DEFAULT_SETTINGS, author, revision, company, date, description });
          }}
        >
          Reset canvas settings
        </button>
      </Section>
    </div>
  );
}
