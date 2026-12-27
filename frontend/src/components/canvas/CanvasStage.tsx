import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from 'react';
import type Konva from 'konva';
import { Layer, Stage } from 'react-konva';
import { screenToCanvas, type Point } from '../../geometry';
import { isComponentType } from '../../library/catalog';
import { useEditorStore } from '../../store/editorStore';
import { DRAG_TYPE } from '../LibraryPanel';
import PropertiesCard from '../PropertiesCard';
import ComponentNode from './ComponentNode';
import GridLayer from './GridLayer';
import PinLayer from './PinLayer';
import WireLayer, { canvasPointer } from './WireLayer';

export default function CanvasStage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const components = useEditorStore((s) => s.components);
  const view = useEditorStore((s) => s.view);
  const size = useEditorStore((s) => s.canvasSize);
  const tool = useEditorStore((s) => s.tool);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);
  const [pointer, setPointer] = useState<Point | null>(null);

  useEffect(() => {
    const element = containerRef.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      useEditorStore.getState().setCanvasSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Space + drag pans, even when the pointer is over a component.
  useEffect(() => {
    const isFormField = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea, button');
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

  // Konva reports any two quick clicks as a double-click, so require the same spot.
  const onStageDoubleClick = () => {
    const { draft, busDraft, finishDrawing } = useEditorStore.getState();
    const [a, b] = (draft ? draft.corners : busDraft).slice(-2);
    if (a && b && a.x === b.x && a.y === b.y) finishDrawing();
  };

  // Drag events bubble up from components, so only react to the stage itself.
  const onStageDrag = (e: Konva.KonvaEventObject<DragEvent>) => {
    const stage = e.target.getStage();
    if (e.target !== stage) return;
    useEditorStore.getState().setView({ x: stage.x(), y: stage.y(), scale: view.scale });
  };

  const cursor = panning ? 'cursor-grabbing' : spaceHeld ? 'cursor-grab' : tool === 'select' ? 'cursor-default' : 'cursor-crosshair';

  return (
    <div
      ref={containerRef}
      data-testid="canvas"
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onContextMenu={(e) => {
        e.preventDefault();
        useEditorStore.getState().cancelDrawing();
      }}
      className={`relative min-w-0 flex-1 overflow-hidden bg-white ${cursor}`}
    >
      <Stage
        width={size.width}
        height={size.height}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        draggable
        onWheel={onWheel}
        onDragStart={(e) => e.target === e.target.getStage() && setPanning(true)}
        onDragMove={onStageDrag}
        onDragEnd={(e) => {
          onStageDrag(e);
          setPanning(false);
        }}
        onMouseDown={(e) => {
          if (e.target === e.target.getStage()) useEditorStore.getState().select(null);
        }}
        onClick={(e) => e.evt.button === 0 && onStageClick(e)}
        onTap={(e) => {
          if (e.target === e.target.getStage()) useEditorStore.getState().select(null);
          onStageClick(e);
        }}
        onDblClick={onStageDoubleClick}
        onDblTap={onStageDoubleClick}
        onPointerMove={(e) => setPointer(canvasPointer(e.target.getStage()))}
      >
        <GridLayer view={view} width={size.width} height={size.height} />
        {/* Not listening while Space is held, so the drag goes to the stage. */}
        <Layer listening={!spaceHeld}>
          {components
            .filter((c) => c.type !== 'junction')
            .map((c) => (
              <ComponentNode key={c.id} component={c} />
            ))}
          <WireLayer pointer={pointer} />
          <PinLayer />
        </Layer>
      </Stage>

      <PropertiesCard />

      {pointer && (
        <p className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-slate-900/80 px-2 py-1 font-mono text-[10px] text-white">
          X {Math.round(pointer.x)} · Y {Math.round(pointer.y)}
        </p>
      )}

      {!components.length && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/90 px-8 py-6 text-center shadow-sm">
            <p className="text-base font-semibold text-slate-700">Start your circuit</p>
            <p className="mt-1 text-sm text-slate-500">Drag a component from the library and drop it here</p>
          </div>
        </div>
      )}
    </div>
  );
}
