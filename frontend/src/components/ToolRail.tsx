import { useEffect, useRef, useState } from 'react';
import { useEditorStore } from '../store/editorStore';
import { TOOLS, type ToolInfo } from '../tools';
import { ChevronIcon, JunctionIcon, RectIcon } from './icons';

const STORAGE_KEY = 'electronic-cart.tools';
const GROUPS = [
  { title: 'Wire', label: 'Wiring tools', Icon: JunctionIcon, tools: TOOLS.filter((t) => !t.group) },
  { title: 'Draw', label: 'Drawing tools', Icon: RectIcon, tools: TOOLS.filter((t) => t.group === 'draw') },
];
/** Used so often that they stay on the minimised strip. */
const QUICK = TOOLS.filter((t) => ['select', 'wire', 'erase'].includes(t.id));

const tone = (on: boolean) => (on ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900');

function loadExpanded(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'expanded';
  } catch {
    return false;
  }
}

function ToolButton({ tool: { id, name, key, Icon }, onPick }: { tool: ToolInfo; onPick?: () => void }) {
  const active = useEditorStore((s) => s.tool === id);
  return (
    <button
      type="button"
      onClick={() => {
        useEditorStore.getState().setTool(id);
        onPick?.();
      }}
      aria-label={name}
      aria-pressed={active}
      title={key ? `${name} (${key})` : name}
      className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${tone(active)}`}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}

function Grid({ tools, columns, onPick }: { tools: ToolInfo[]; columns: string; onPick?: () => void }) {
  return (
    <div className={`grid justify-items-center gap-0.5 ${columns}`}>
      {tools.map((t) => (
        <ToolButton key={t.id} tool={t} onPick={onPick} />
      ))}
    </div>
  );
}

const Heading = ({ children }: { children: string }) => (
  <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">{children}</p>
);

/**
 * EasyEDA-style wiring and drawing tools. Minimised to a thin strip by default, so the canvas
 * gets the room; each group then opens as a pop-out that closes once a tool is picked.
 */
export default function ToolRail() {
  const active = useEditorStore((s) => s.tool);
  const [expanded, setExpanded] = useState(loadExpanded);
  const [open, setOpen] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);

  const toggle = () => {
    setOpen(null);
    setExpanded(!expanded);
    try {
      localStorage.setItem(STORAGE_KEY, expanded ? 'minimised' : 'expanded');
    } catch {
      // The choice just does not survive a reload.
    }
  };

  // A click elsewhere or Escape closes the pop-out.
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => !nav.current?.contains(e.target as Node) && setOpen(null);
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Only closes the pop-out; the tool stays.
      e.stopPropagation();
      setOpen(null);
    };
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', escape, true);
    return () => {
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', escape, true);
    };
  }, [open]);

  const collapse = (
    <button
      type="button"
      onClick={toggle}
      aria-label={expanded ? 'Minimise tools' : 'Expand tools'}
      aria-expanded={expanded}
      title={expanded ? 'Minimise tools' : 'Expand tools'}
      className={`mx-auto mb-1 flex h-6 w-8 items-center justify-center rounded-md ${tone(false)}`}
    >
      <ChevronIcon className={`h-4 w-4 ${expanded ? 'rotate-180' : ''}`} />
    </button>
  );

  if (expanded) {
    return (
      <nav aria-label="Tools" className="w-[112px] shrink-0 overflow-y-auto border-r border-slate-200 bg-white px-1 py-1">
        {collapse}
        {GROUPS.map(({ title, tools }) => (
          <div key={title} className="mb-2">
            <Heading>{title}</Heading>
            <Grid tools={tools} columns="grid-cols-3" />
          </div>
        ))}
      </nav>
    );
  }

  const current = TOOLS.find((t) => t.id === active);
  return (
    <nav ref={nav} aria-label="Tools" className="relative z-20 flex w-11 shrink-0 flex-col items-center gap-1 border-r border-slate-200 bg-white py-1">
      {collapse}
      {QUICK.map((t) => (
        <ToolButton key={t.id} tool={t} onPick={() => setOpen(null)} />
      ))}
      <div className="my-1 h-px w-7 bg-slate-200" />
      {GROUPS.map(({ title, label, Icon, tools }) => {
        // The group button shows which of its tools is in use.
        const inUse = current && !QUICK.includes(current) && tools.includes(current) ? current : undefined;
        const Shown = inUse?.Icon ?? Icon;
        return (
          <button
            key={title}
            type="button"
            onClick={() => setOpen(open === title ? null : title)}
            aria-label={label}
            aria-expanded={open === title}
            title={inUse ? `${label} · ${inUse.name}` : label}
            className={`flex w-9 flex-col items-center rounded-lg py-1 text-[9px] font-bold uppercase ${
              inUse ? tone(true) : open === title ? 'bg-slate-200 text-slate-900' : tone(false)
            }`}
          >
            <Shown className="h-5 w-5" />
            {title}
          </button>
        );
      })}
      {GROUPS.filter((g) => g.title === open).map(({ title, label, tools }) => (
        <div
          key={title}
          role="group"
          aria-label={label}
          className="absolute left-full top-1 ml-1 max-h-[calc(100%-0.5rem)] w-44 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-2xl"
        >
          <Heading>{label}</Heading>
          <Grid tools={tools} columns="grid-cols-5" onPick={() => setOpen(null)} />
        </div>
      ))}
    </nav>
  );
}
