import { useState } from 'react';
import type Konva from 'konva';
import { Circle, Group } from 'react-konva';
import { paletteOf } from '../../canvasSettings';
import { isShapeKind } from '../../drawing';
import { getSymbol } from '../../library/catalog';
import { useEditorStore } from '../../store/editorStore';
import { pinEnd, pinRef } from '../../wiring/engine';

/** Clickable pin ends and junctions, drawn above components and wires. */
export default function PinLayer() {
  const components = useEditorStore((s) => s.components);
  const wires = useEditorStore((s) => s.wires);
  const draftFrom = useEditorStore((s) => s.draft?.fromPin);
  const tool = useEditorStore((s) => s.tool);
  const { wire: wireColor, background } = paletteOf(useEditorStore((s) => s.settings));
  const [hovered, setHovered] = useState<string | null>(null);

  const uses = new Map<string, number>();
  for (const w of wires) {
    for (const ref of [w.fromPin, w.toPin]) uses.set(ref, (uses.get(ref) ?? 0) + 1);
  }

  const setCursor = (e: Konva.KonvaEventObject<Event>, cursor: string) => {
    const container = e.target.getStage()?.container();
    if (container) container.style.cursor = cursor;
  };

  return (
    <Group listening={tool !== 'bus' && tool !== 'junction' && tool !== 'text' && tool !== 'erase' && !isShapeKind(tool)}>
      {components.flatMap((c) =>
        getSymbol(c.type, c.value).pins.map((p) => {
          const ref = pinRef(c.id, p.number);
          const at = pinEnd(components, ref)!;
          const count = uses.get(ref) ?? 0;
          const active = ref === hovered || ref === draftFrom;
          const junction = c.type === 'junction';
          // A junction shows a dot where three or more wires meet, and a ring at a loose end.
          const radius = active ? 5 : junction ? (count > 2 ? 4 : count === 2 ? 0.5 : 3) : count > 1 ? 4 : tool === 'wire' ? 3.5 : 2.5;
          return (
            <Circle
              key={ref}
              x={at.x}
              y={at.y}
              radius={radius}
              stroke={active ? '#2563eb' : wireColor}
              strokeWidth={1.2}
              fill={(junction ? count > 1 : count > 0) ? wireColor : background}
              hitStrokeWidth={10}
              // Konva starts drags from mouse/touch events, so those (not pointer events)
              // must be cancelled to stop the stage from panning.
              onMouseDown={(e) => {
                if (e.evt.button !== 0) return;
                e.cancelBubble = true;
                useEditorStore.getState().clickPin(ref);
              }}
              onTouchStart={(e) => {
                e.cancelBubble = true;
                useEditorStore.getState().clickPin(ref);
              }}
              onMouseUp={() => {
                // Also allows dragging from one pin and releasing on another.
                const { draft, clickPin } = useEditorStore.getState();
                if (draft && draft.fromPin !== ref) clickPin(ref);
              }}
              onClick={(e) => (e.cancelBubble = true)}
              onTap={(e) => (e.cancelBubble = true)}
              onMouseEnter={(e) => {
                setHovered(ref);
                setCursor(e, 'crosshair');
              }}
              onMouseLeave={(e) => {
                setHovered(null);
                setCursor(e, '');
              }}
            />
          );
        }),
      )}
    </Group>
  );
}
