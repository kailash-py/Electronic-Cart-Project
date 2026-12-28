import { useState } from 'react';
import type Konva from 'konva';
import { Circle, Group, Line, Rect } from 'react-konva';
import { isShapeKind } from '../../drawing';
import { groupChange } from '../../store/history';
import { useToolOptions } from '../../store/toolOptions';

let segmentDrags = 0;
import { paletteOf } from '../../canvasSettings';
import { netPins } from '../../circuit';
import { screenToCanvas, snap, type Point } from '../../geometry';
import { useEditorStore } from '../../store/editorStore';
import { obstaclesOf, pinEnd, routeWire } from '../../wiring/engine';

const SELECTED = '#f59e0b';

/** The snapped canvas position under the pointer. */
export function canvasPointer(stage: Konva.Stage | null): Point | null {
  const screen = stage?.getPointerPosition();
  if (!screen) return null;
  const { view, snapEnabled, settings } = useEditorStore.getState();
  const p = screenToCanvas(view, screen);
  return snapEnabled ? { x: snap(p.x, settings.snapSize), y: snap(p.y, settings.snapSize) } : p;
}

/** Wires and buses, plus a preview of the one being drawn towards the pointer. */
export default function WireLayer({ pointer }: { pointer: Point | null }) {
  const wires = useEditorStore((s) => s.wires);
  const buses = useEditorStore((s) => s.buses);
  const components = useEditorStore((s) => s.components);
  const selectedId = useEditorStore((s) => s.selectedId);
  const draft = useEditorStore((s) => s.draft);
  const busDraft = useEditorStore((s) => s.busDraft);
  const tool = useEditorStore((s) => s.tool);
  const settings = useEditorStore((s) => s.settings);
  const { wire: wireColor, bus: busColor } = paletteOf(settings);

  const wireMode = useToolOptions((s) => s.wireMode);
  // Path of the wire whose segment is being dragged, as it was when the drag began.
  const [dragging, setDragging] = useState<number[] | null>(null);
  const selected = tool === 'select' && !draft ? wires.find((w) => w.id === selectedId) : undefined;
  const handlePath = selected && (dragging ?? selected.points);

  const netRef = useToolOptions((s) => s.netRef);
  const net = netRef ? netPins(components, wires, netRef) : [];

  const from = draft && pinEnd(components, draft.fromPin);
  const preview =
    draft && from && pointer && routeWire(wireMode, from, draft.corners, pointer, obstaclesOf(components));
  const last = busDraft[busDraft.length - 1];
  const busPreview = last && [
    ...busDraft.flatMap((p) => [p.x, p.y]),
    ...(pointer ? [pointer.x, last.y, pointer.x, pointer.y] : []),
  ];

  const press = (id: string) => (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if ('button' in e.evt && e.evt.button !== 0) return;
    // Keeps the stage from panning or deselecting.
    e.cancelBubble = true;
    const at = canvasPointer(e.target.getStage());
    if (at) useEditorStore.getState().clickWire(id, at);
  };

  return (
    <Group>
      {/* Glow under the highlighted net. */}
      {wires
        .filter((w) => net.includes(w.fromPin))
        .map((w) => (
          <Line key={`net-${w.id}`} name="overlay" points={w.points} stroke="#facc15" strokeWidth={9} opacity={0.75} lineCap="round" lineJoin="round" listening={false} />
        ))}
      {net.map((ref) => {
        const at = pinEnd(components, ref);
        return at && <Circle key={ref} name="overlay" x={at.x} y={at.y} radius={6} fill="#facc15" opacity={0.85} listening={false} />;
      })}
      {buses.map((bus) => (
        <Line
          key={bus.id}
          points={bus.points}
          stroke={bus.id === selectedId ? SELECTED : busColor}
          strokeWidth={5}
          hitStrokeWidth={12}
          lineJoin="round"
          lineCap="round"
          listening={(tool === 'select' || tool === 'erase') && !draft}
          onMouseDown={(e) => {
            e.cancelBubble = true;
            useEditorStore.getState()[tool === 'erase' ? 'erase' : 'select'](bus.id);
          }}
          onTap={() => useEditorStore.getState()[tool === 'erase' ? 'erase' : 'select'](bus.id)}
        />
      ))}
      {wires.map((wire) => (
        <Line
          key={wire.id}
          points={wire.points}
          stroke={wire.id === selectedId ? SELECTED : (wire.color ?? wireColor)}
          strokeWidth={(wire.width ?? settings.wireWidth) + (wire.id === selectedId ? 1.2 : 0)}
          dash={wire.dashed ? [8, 5] : undefined}
          hitStrokeWidth={10}
          lineCap="round"
          lineJoin="round"
          listening={tool !== 'bus' && !isShapeKind(tool)}
          onMouseDown={press(wire.id)}
          onTouchStart={press(wire.id)}
          onClick={(e) => (e.cancelBubble = true)}
          onTap={(e) => (e.cancelBubble = true)}
        />
      ))}
      {/* Handles on the straight segments of the selected wire. */}
      {selected &&
        handlePath &&
        Array.from({ length: handlePath.length / 2 - 1 }, (_, i) => {
          const [ax, ay, bx, by] = handlePath.slice(i * 2, i * 2 + 4);
          const horizontal = ay === by;
          if (!horizontal && ax !== bx) return null;
          return (
            <Rect
              key={i}
              name="overlay"
              x={(ax + bx) / 2}
              y={(ay + by) / 2}
              offsetX={4}
              offsetY={4}
              width={8}
              height={8}
              fill="#ffffff"
              stroke={SELECTED}
              strokeWidth={1.5}
              hitStrokeWidth={8}
              draggable
              onMouseDown={(e) => (e.cancelBubble = true)}
              onDragStart={() => {
                segmentDrags += 1;
                setDragging(selected.points);
              }}
              onDragMove={(e) => {
                const at = canvasPointer(e.target.getStage());
                if (!at) return;
                const value = horizontal ? at.y : at.x;
                // The handle only slides across its segment.
                e.target.position(horizontal ? { x: (ax + bx) / 2, y: value } : { x: value, y: (ay + by) / 2 });
                groupChange(`segment:${segmentDrags}`);
                useEditorStore.getState().moveWireSegment(selected.id, handlePath, i, value);
              }}
              onDragEnd={() => setDragging(null)}
              onMouseEnter={(e) => {
                const container = e.target.getStage()?.container();
                if (container) container.style.cursor = horizontal ? 'ns-resize' : 'ew-resize';
              }}
              onMouseLeave={(e) => {
                const container = e.target.getStage()?.container();
                if (container) container.style.cursor = '';
              }}
            />
          );
        })}
      {preview && <Line points={preview} stroke="#2563eb" strokeWidth={1.5} dash={[6, 4]} listening={false} />}
      {busPreview && <Line points={busPreview} stroke={busColor} strokeWidth={4} opacity={0.5} listening={false} />}
      {draft?.corners.map((c, i) => (
        <Circle key={i} x={c.x} y={c.y} radius={2.5} fill="#2563eb" listening={false} />
      ))}
    </Group>
  );
}
