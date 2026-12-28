import { useCallback, useEffect, useRef, useState, type DragEvent as ReactDragEvent } from 'react';
import PartActions from './PartActions';
import type Konva from 'konva';
import { Layer, Stage } from 'react-konva';
import { formatLength, isDark, niceStep, paletteOf, PER_PX, sheetPixels } from '../../canvasSettings';
import { stageHandle } from '../../exportImage';
import { screenToCanvas, type Point } from '../../geometry';
import { isComponentType } from '../../library/catalog';
import { useEditorStore } from '../../store/editorStore';
import { DRAG_TYPE } from '../LibraryPanel';
import PropertiesCard from '../PropertiesCard';
import ComponentNode from './ComponentNode';
import GridLayer from './GridLayer';
import PinLayer from './PinLayer';
import PinnedTitleBlock from './PinnedTitleBlock';
import Ruler, { RULER } from './Rulers';
import SheetLayer from './SheetLayer';
import SheetTabs from './SheetTabs';
import ShapeLayer from './ShapeLayer';
import ToolOptionsBar from './ToolOptionsBar';
import { isClickShape, isShapeKind, isStroke } from '../../drawing';
import { useToolOptions } from '../../store/toolOptions';
import WireLayer, { canvasPointer } from './WireLayer';

export default function CanvasStage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const components = useEditorStore((s) => s.components);
  // Nothing on this sheet yet, so the "start here" hint is not in anyone's way.
  const blank = useEditorStore((s) => !(s.components.length || s.wires.length || s.buses.length || s.shapes.length));
  const view = useEditorStore((s) => s.view);
  const size = useEditorStore((s) => s.canvasSize);
  const tool = useEditorStore((s) => s.tool);
  const settings = useEditorStore((s) => s.settings);
  const projectName = useEditorStore((s) => s.projectName);
  const sheets = useEditorStore((s) => s.sheets);
  const sheetIndex = useEditorStore((s) => s.sheets.findIndex((i) => i.id === s.activeSheet));
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);
  const [pointer, setPointer] = useState<Point | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [renameRequest, setRenameRequest] = useState(0);
  const rename = useCallback(() => setRenameRequest((n) => n + 1), []);
  const closeMenu = useCallback(() => setMenu(null), []);

  // F2 is handled with the other shortcuts, which announce it with this event.
  useEffect(() => {
    window.addEventListener('rename-part', rename);
    return () => window.removeEventListener('rename-part', rename);
  }, [rename]);

  useEffect(() => {
    const element = containerRef.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      useEditorStore.getState().setCanvasSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Open with the whole sheet in view, once the canvas has been measured.
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !size.width || !size.height) return;
    fitted.current = true;
    const { settings, components, shapes, fitSheet, fitToContent } = useEditorStore.getState();
    // A drawing that runs past the sheet must not open with parts out of sight.
    const { width, height } = sheetPixels(settings.sheetSize);
    const outside = (x: number, y: number) => x < 0 || y < 0 || x > width || y > height;
    const spills =
      components.some((c) => outside(c.x, c.y)) ||
      shapes.some((s) => s.points.some((v, i) => i % 2 === 0 && outside(v, s.points[i + 1])));
    if (spills) fitToContent();
    else if (settings.showSheet) fitSheet();
  }, [size]);

  // Space + drag pans, even when the pointer is over a component.
  useEffect(() => {
    const isFormField = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea, select, button');
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || isFormField(e.target)) return;
      e.preventDefault();
      setSpaceHeld(true);
    };
    const up = (e: KeyboardEvent) => e.code === 'Space' && setSpaceHeld(false);
    const blur = () => setSpaceHeld(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  // A shape ends wherever the button or finger is lifted, even outside the canvas.
  useEffect(() => {
    const end = () => useEditorStore.getState().endShape();
    const events = ['mouseup', 'touchend', 'touchcancel'];
    events.forEach((name) => window.addEventListener(name, end));
    return () => events.forEach((name) => window.removeEventListener(name, end));
  }, []);

  const onDrop = (e: ReactDragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData(DRAG_TYPE);
    if (!isComponentType(type)) return;
    const rect = containerRef.current!.getBoundingClientRect();
    const { view, addComponent } = useEditorStore.getState();
    addComponent(type, screenToCanvas(view, { x: e.clientX - rect.left, y: e.clientY - rect.top }));
  };

  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const at = e.target.getStage()?.getPointerPosition();
    if (at) useEditorStore.getState().zoom(Math.exp(-e.evt.deltaY * 0.0015), at);
  };

  // A click (not a drag) on empty canvas.
  const onStageClick = (e: Konva.KonvaEventObject<Event>) => {
    const stage = e.target.getStage();
    const point = canvasPointer(stage);
    if (point && e.target === stage) useEditorStore.getState().clickCanvas(point);
  };

  // Freehand follows the pointer exactly; other shapes snap.
  const shapePointer = (stage: Konva.Stage | null) => {
    const screen = stage?.getPointerPosition();
    if (!screen) return null;
    return isStroke(tool) ? screenToCanvas(view, screen) : canvasPointer(stage);
  };

  const startDrawing = (stage: Konva.Stage | null) => {
    const at = shapePointer(stage);
    if (at) useEditorStore.getState().startShape(at);
  };
  const moveDrawing = (stage: Konva.Stage | null) => {
    const at = shapePointer(stage);
    if (at) useEditorStore.getState().dragShape(at);
  };

  // Konva reports any two quick clicks as a double-click, so require the same spot.
  const onStageDoubleClick = () => {
    const { draft, busDraft, finishDrawing } = useEditorStore.getState();
    const polygon = useToolOptions.getState().shapeDraft;
    const corners = draft ? draft.corners : busDraft;
    const [a, b] =
      polygon && isClickShape(polygon.kind)
        ? [-4, -2].map((i) => ({ x: polygon.points.at(i), y: polygon.points.at(i + 1) }))
        : corners.slice(-2);
    if (a && b && a.x === b.x && a.y === b.y) finishDrawing();
  };

  // Drag events bubble up from components, so only react to the stage itself.
  const onStageDrag = (e: Konva.KonvaEventObject<DragEvent>) => {
    const stage = e.target.getStage();
    if (e.target !== stage) return;
    useEditorStore.getState().setView({ x: stage.x(), y: stage.y(), scale: view.scale });
  };

  const cursor = panning ? 'cursor-grabbing' : spaceHeld ? 'cursor-grab' : tool === 'select' ? 'cursor-default' : 'cursor-crosshair';

  const marker = pointer && { x: pointer.x * view.scale + view.x, y: pointer.y * view.scale + view.y };
  const perUnit = view.scale / PER_PX[settings.unit];
  const barLength = niceStep(60 / perUnit);
  const dark = isDark(settings);
  const ruler = { scale: view.scale, unit: settings.unit, dark };
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {settings.showRulers && (
        <div className="flex shrink-0">
          <div
            title={`Ruler units: ${settings.unit}`}
            className={`flex shrink-0 items-center justify-center border-b border-r text-[9px] ${
              dark ? 'border-slate-600 bg-slate-800 text-slate-300' : 'border-neutral-300 bg-white text-neutral-400'
            }`}
            style={{ width: RULER, height: RULER }}
          >
            {settings.unit}
          </div>
          <Ruler axis="x" offset={view.x} length={size.width} marker={marker ? marker.x : null} {...ruler} />
        </div>
      )}
      <div className="flex min-h-0 flex-1">
      {settings.showRulers && (
        <div className="shrink-0 overflow-hidden" style={{ width: RULER }}>
          <Ruler axis="y" offset={view.y} length={size.height} marker={marker ? marker.y : null} {...ruler} />
        </div>
      )}
    <div
      ref={containerRef}
      onMouseLeave={() => setPointer(null)}
      style={{ backgroundColor: paletteOf(settings).background }}
      data-testid="canvas"
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onContextMenu={(e) => {
        e.preventDefault();
        useEditorStore.getState().cancelDrawing();
      }}
      className={`relative min-w-0 flex-1 touch-none overflow-hidden ${cursor}`}
    >
      <Stage
        ref={(stage) => {
          stageHandle.current = stage;
        }}
        width={size.width}
        height={size.height}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        // Drawing tools use the drag themselves; Space still pans.
        draggable={spaceHeld || !isShapeKind(tool)}
        onWheel={onWheel}
        onDragStart={(e) => e.target === e.target.getStage() && setPanning(true)}
        onDragMove={onStageDrag}
        onDragEnd={(e) => {
          onStageDrag(e);
          setPanning(false);
        }}
        onMouseDown={(e) => {
          if (e.target !== e.target.getStage()) return;
          useEditorStore.getState().select(null);
          if (e.evt.button === 0 && !spaceHeld) startDrawing(e.target.getStage());
        }}
        onTouchStart={(e) => e.target === e.target.getStage() && startDrawing(e.target.getStage())}
        onTouchMove={(e) => moveDrawing(e.target.getStage())}
        onClick={(e) => e.evt.button === 0 && onStageClick(e)}
        onTap={(e) => {
          if (e.target === e.target.getStage()) useEditorStore.getState().select(null);
          onStageClick(e);
        }}
        onDblClick={onStageDoubleClick}
        onDblTap={onStageDoubleClick}
        onPointerMove={(e) => {
          setPointer(canvasPointer(e.target.getStage()));
          if (e.evt.pointerType !== 'touch') moveDrawing(e.target.getStage());
        }}
      >
        <GridLayer view={view} width={size.width} height={size.height} settings={settings} />
        {settings.showSheet && (
          <SheetLayer
            settings={settings}
            projectName={projectName}
            sheetName={sheets[sheetIndex]?.name ?? ''}
            sheetNumber={sheetIndex + 1}
            sheetCount={sheets.length}
          />
        )}
        {/* Not listening while Space is held, so the drag goes to the stage. */}
        <Layer listening={!spaceHeld}>
          {components
            .filter((c) => c.type !== 'junction')
            .map((c) => (
              <ComponentNode key={c.id} component={c} onMenu={setMenu} onRename={rename} />
            ))}
          <WireLayer pointer={pointer} />
          <PinLayer />
          <ShapeLayer pointer={pointer} />
        </Layer>
      </Stage>

      <PartActions onRename={rename} menu={menu} closeMenu={closeMenu} />
      <PropertiesCard renameRequest={renameRequest} />

      {settings.showCrosshair && marker && (
        <>
          <span className="pointer-events-none absolute inset-y-0 w-px bg-blue-500/40" style={{ left: marker.x }} />
          <span className="pointer-events-none absolute inset-x-0 h-px bg-blue-500/40" style={{ top: marker.y }} />
        </>
      )}

      {pointer && (
        <p className="pointer-events-none absolute bottom-0 left-0 rounded-tr border-r border-t border-neutral-300 bg-white/95 px-2 py-0.5 font-mono text-[11px] text-neutral-600">
          X {formatLength(pointer.x, settings.unit)} · Y {formatLength(pointer.y, settings.unit)} {settings.unit}
        </p>
      )}

      {/* The rulers already show the scale. */}
      {!settings.showRulers && (
        <div
          data-testid="scale-bar"
          // Moves above the pinned title block.
          style={{ bottom: settings.showTitleBlock && settings.titlePosition === 'corner' ? 100 : 8 }}
          className={`pointer-events-none absolute right-2 text-center font-mono text-[10px] ${
            dark ? 'text-slate-200' : 'text-slate-600'
          }`}
        >
          <p>
            {barLength} {settings.unit}
          </p>
          <span className="block h-1.5 border-x border-b border-current" style={{ width: barLength * perUnit }} />
        </div>
      )}

      <PinnedTitleBlock />
      <ToolOptionsBar />

      {blank && (
        <p className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-sm text-neutral-400">
          Drag a component here to start · scroll to zoom
        </p>
      )}
    </div>
      </div>
      <SheetTabs />
    </div>
  );
}
