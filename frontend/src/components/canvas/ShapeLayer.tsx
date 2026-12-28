/** Drawn shapes, the one being drawn, and handles for reshaping the selected one. */
import type Konva from 'konva';
import { Arrow, Circle, Ellipse, Group, Line, Path, Rect, Text } from 'react-konva';
import { formatLength, type Unit } from '../../canvasSettings';
import { arcPoints, boxShape, isClickShape, isStroke, movePoints, type Shape } from '../../drawing';
import { snap } from '../../geometry';
import { useEditorStore } from '../../store/editorStore';
import { groupChange } from '../../store/history';
import { useToolOptions } from '../../store/toolOptions';

let dragCount = 0;

/** Snaps a position if snapping is on. */
function aligned(x: number, y: number) {
  const { snapEnabled, settings } = useEditorStore.getState();
  return snapEnabled ? { x: snap(x, settings.snapSize), y: snap(y, settings.snapSize) } : { x, y };
}

function Drawing({ shape, unit }: { shape: Omit<Shape, 'id'>; unit: Unit }) {
  const { kind, points, color, width, dashed, filled } = shape;
  const [x1, y1] = points;
  const [x2, y2] = points.slice(-2);
  const style = {
    stroke: color,
    strokeWidth: width,
    dash: dashed ? [width * 4, width * 3] : undefined,
    hitStrokeWidth: 12,
  };
  const fill = filled ? `${color}33` : undefined;
  const box = { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) };
  const head = { pointerLength: 6 + width * 2, pointerWidth: 6 + width * 2, fill: color };

  switch (kind) {
    case 'rect':
      return <Rect {...box} fill={fill} {...style} />;
    case 'roundrect':
      return <Rect {...box} cornerRadius={Math.min(12, box.width / 2, box.height / 2)} fill={fill} {...style} />;
    case 'circle':
      return <Circle x={(x1 + x2) / 2} y={(y1 + y2) / 2} radius={Math.max(box.width, box.height) / 2} fill={fill} {...style} />;
    case 'triangle':
    case 'diamond':
    case 'hexagon':
    case 'star':
      return <Line points={boxShape(kind, points)} closed fill={fill} lineJoin="round" {...style} />;
    case 'table':
      return (
        <Group>
          <Rect {...box} fill={fill} {...style} />
          {[1, 2].map((i) => (
            <Group key={i}>
              <Line points={[box.x, box.y + (box.height * i) / 3, box.x + box.width, box.y + (box.height * i) / 3]} {...style} />
              <Line points={[box.x + (box.width * i) / 3, box.y, box.x + (box.width * i) / 3, box.y + box.height]} {...style} />
            </Group>
          ))}
        </Group>
      );
    case 'doublearrow':
      return <Arrow points={points} pointerAtBeginning {...head} {...style} />;
    case 'arc':
      return <Line points={arcPoints(points)} fill={fill} closed={filled} lineCap="round" {...style} />;
    case 'curve':
      // A quadratic curve whose middle point is the control handle.
      return <Path data={`M ${x1} ${y1} Q ${points[2]} ${points[3]} ${x2} ${y2}`} fill={fill} lineCap="round" {...style} />;
    case 'polyline':
      return <Line points={points} lineCap="round" lineJoin="round" {...style} />;
    case 'highlighter':
      return <Line points={points} {...style} strokeWidth={width * 6} dash={undefined} opacity={0.35} tension={0.4} lineCap="round" lineJoin="round" />;
    case 'ellipse':
      return <Ellipse x={(x1 + x2) / 2} y={(y1 + y2) / 2} radiusX={Math.abs(x2 - x1) / 2} radiusY={Math.abs(y2 - y1) / 2} fill={fill} {...style} />;
    case 'arrow':
      return <Arrow points={points} {...head} {...style} />;
    case 'polygon':
      return <Line points={points} closed fill={fill} lineJoin="round" {...style} />;
    case 'freehand':
      return <Line points={points} tension={0.4} lineCap="round" lineJoin="round" {...style} />;
    case 'dimension': {
      const length = Math.hypot(x2 - x1, y2 - y1);
      const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      return (
        <Group x={x1} y={y1} rotation={angle}>
          <Line points={[0, 0, length, 0]} {...style} />
          <Line points={[0, -7, 0, 7]} {...style} dash={undefined} />
          <Line points={[length, -7, length, 7]} {...style} dash={undefined} />
          <Text
            x={length / 2}
            y={-8}
            offsetX={60}
            offsetY={5}
            width={120}
            align="center"
            // Never upside down.
            rotation={angle > 90 || angle < -90 ? 180 : 0}
            text={`${formatLength(length, unit)} ${unit}`}
            fontSize={11}
            fill={color}
          />
        </Group>
      );
    }
    default:
      return <Line points={points} lineCap="round" {...style} />;
  }
}

function Handles({ shape }: { shape: Shape }) {
  const move = (index: number) => (e: Konva.KonvaEventObject<DragEvent>) => {
    const at = aligned(e.target.x(), e.target.y());
    e.target.position(at);
    const points = [...shape.points];
    points.splice(index * 2, 2, at.x, at.y);
    groupChange(`handle:${dragCount}`);
    useEditorStore.getState().updateShape(shape.id, { points });
  };
  return (
    <Group name="overlay">
      {Array.from({ length: shape.points.length / 2 }, (_, i) => (
        <Circle
          key={i}
          x={shape.points[i * 2]}
          y={shape.points[i * 2 + 1]}
          radius={5}
          fill="#ffffff"
          stroke="#2563eb"
          strokeWidth={1.5}
          draggable
          onDragStart={() => (dragCount += 1)}
          onDragMove={move(i)}
        />
      ))}
    </Group>
  );
}

export default function ShapeLayer({ pointer }: { pointer: { x: number; y: number } | null }) {
  const shapes = useEditorStore((s) => s.shapes);
  const selectedId = useEditorStore((s) => s.selectedId);
  const active = useEditorStore((s) => s.tool === 'select' && !s.draft);
  const erasing = useEditorStore((s) => s.tool === 'erase');
  const unit = useEditorStore((s) => s.settings.unit);
  const draft = useToolOptions((s) => s.shapeDraft);
  const style = useToolOptions((s) => s.style);
  const selected = shapes.find((i) => i.id === selectedId);

  // A polygon being clicked out follows the pointer.
  const preview =
    draft && isClickShape(draft.kind) && pointer
      ? { ...style, kind: 'polyline' as const, points: [...draft.points, pointer.x, pointer.y] }
      : draft && { ...style, ...draft };

  return (
    <Group>
      {shapes.map((shape) => (
        <Group
          key={shape.id}
          listening={active || erasing}
          draggable={!erasing}
          onMouseDown={(e) => e.evt.button === 0 && useEditorStore.getState()[erasing ? 'erase' : 'select'](shape.id)}
          onTap={() => useEditorStore.getState()[erasing ? 'erase' : 'select'](shape.id)}
          onDragEnd={(e) => {
            const by = aligned(e.target.x(), e.target.y());
            e.target.position({ x: 0, y: 0 });
            useEditorStore.getState().updateShape(shape.id, { points: movePoints(shape.points, by) });
          }}
        >
          <Drawing shape={shape} unit={unit} />
        </Group>
      ))}
      {preview && (
        <Group listening={false}>
          <Drawing shape={preview} unit={unit} />
        </Group>
      )}
      {active && selected && !isStroke(selected.kind) && <Handles shape={selected} />}
    </Group>
  );
}
