import type Konva from 'konva';
import { Circle, Group, Line } from 'react-konva';
import { screenToCanvas, snap, type Point } from '../../geometry';
import { useEditorStore } from '../../store/editorStore';
import { obstaclesOf, pinEnd, route } from '../../wiring/engine';

const WIRE = '#15803d';
const BUS = '#1d4ed8';
const SELECTED = '#f59e0b';

/** The snapped canvas position under the pointer. */
export function canvasPointer(stage: Konva.Stage | null): Point | null {
  const screen = stage?.getPointerPosition();
  if (!screen) return null;
  const { view, snapEnabled } = useEditorStore.getState();
  const p = screenToCanvas(view, screen);
  return snapEnabled ? { x: snap(p.x), y: snap(p.y) } : p;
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

  const from = draft && pinEnd(components, draft.fromPin);
  const preview = draft && from && pointer && route(from, draft.corners, pointer, obstaclesOf(components));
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
      {buses.map((bus) => (
        <Line
          key={bus.id}
          points={bus.points}
          stroke={bus.id === selectedId ? SELECTED : BUS}
          strokeWidth={5}
          hitStrokeWidth={12}
          lineJoin="round"
          lineCap="round"
          listening={tool === 'select' && !draft}
          onMouseDown={(e) => {
            e.cancelBubble = true;
            useEditorStore.getState().select(bus.id);
          }}
          onTap={() => useEditorStore.getState().select(bus.id)}
        />
      ))}
      {wires.map((wire) => (
        <Line
          key={wire.id}
          points={wire.points}
          stroke={wire.id === selectedId ? SELECTED : WIRE}
          strokeWidth={wire.id === selectedId ? 3 : 1.8}
          hitStrokeWidth={10}
          lineCap="round"
          lineJoin="round"
          listening={tool !== 'bus'}
          onMouseDown={press(wire.id)}
          onTouchStart={press(wire.id)}
          onClick={(e) => (e.cancelBubble = true)}
          onTap={(e) => (e.cancelBubble = true)}
        />
      ))}
      {preview && <Line points={preview} stroke="#2563eb" strokeWidth={1.5} dash={[6, 4]} listening={false} />}
      {busPreview && <Line points={busPreview} stroke={BUS} strokeWidth={4} opacity={0.5} listening={false} />}
      {draft?.corners.map((c, i) => (
        <Circle key={i} x={c.x} y={c.y} radius={2.5} fill="#2563eb" listening={false} />
      ))}
    </Group>
  );
}
