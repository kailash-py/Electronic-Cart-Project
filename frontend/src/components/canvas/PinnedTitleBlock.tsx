import { paletteOf } from '../../canvasSettings';
import { useEditorStore } from '../../store/editorStore';

/** The title block held at the bottom right of the canvas, readable at any zoom. */
export default function PinnedTitleBlock() {
  const settings = useEditorStore((s) => s.settings);
  const projectName = useEditorStore((s) => s.projectName);
  const sheets = useEditorStore((s) => s.sheets);
  const active = useEditorStore((s) => s.activeSheet);
  if (!settings.showTitleBlock || settings.titlePosition !== 'corner') return null;

  const { sheetInk: ink, sheetText, background } = paletteOf(settings);
  const index = sheets.findIndex((s) => s.id === active);
  const date = settings.date || new Date().toLocaleDateString('en-CA');
  const border = { borderColor: ink };
  const field = (label: string, value: string) => (
    <p className="truncate px-1.5 py-0.5">
      <span style={{ color: ink }}>{label}: </span>
      {value}
    </p>
  );

  return (
    <section
      aria-label="Title block"
      className="pointer-events-none absolute bottom-2 right-2 w-80 border text-[11px]"
      style={{ ...border, color: sheetText, backgroundColor: background }}
    >
      <div className="flex border-b" style={border}>
        <div className="min-w-0 flex-1 px-1.5 py-1">
          <p className="truncate text-sm">
            <span className="text-[10px]" style={{ color: ink }}>
              TITLE:{' '}
            </span>
            {sheets[index]?.name}
          </p>
          <p className="truncate text-[9px]" style={{ color: ink }}>
            {[projectName, settings.description].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex w-20 shrink-0 items-center border-l" style={border}>
          {field('REV', settings.revision)}
        </div>
      </div>
      <div className="flex">
        <div className="flex w-20 shrink-0 flex-col items-center justify-center border-r text-xs font-bold" style={border}>
          <span className="text-blue-500">Electronic</span>
          <span className="text-emerald-500">Cart</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex border-b" style={border}>
            <div className="min-w-0 flex-1">{field('Company', settings.company)}</div>
            <div className="w-20 shrink-0 border-l" style={border}>
              {field('Sheet', `${index + 1}/${sheets.length}`)}
            </div>
          </div>
          <div className="flex justify-between">
            {field('Date', date)}
            <div className="min-w-0">{field('By', settings.author)}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
