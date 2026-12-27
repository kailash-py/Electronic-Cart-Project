import { memo } from 'react';
import type Konva from 'konva';
import { Circle, Group, Line, Path, Rect, Text } from 'react-konva';
import { rotateBounds, rotatePoint, snap, symbolBounds } from '../../geometry';
import type { SymbolPin } from '../../kicad/types';
import { getDef, getSymbol } from '../../library/catalog';
import { useEditorStore, type CircuitComponent } from '../../store/editorStore';

const STROKE = '#9f1239';
const NET_STROKE = '#1e3a8a';
const SELECTED = '#2563eb';
const INVERSION_RADIUS = 4;
const TEXT_TYPES = ['netlabel', 'netport', 'text'];

/** A label centred on (x, y). Labels stay upright when the symbol is rotated. */
function Label({ x, y, text, size = 9, fill = '#475569' }: { x: number; y: number; text: string; size?: number; fill?: string }) {
  return (
    <Text
      x={x - 100}
      y={y - size / 2}
      width={200}
      align="center"
      text={text}
      fontSize={size}
      fill={fill}
      listening={false}
    />
  );
}

function PinLine({ pin, color }: { pin: SymbolPin; color: string }) {
  const lineLength = pin.inverted ? pin.length - INVERSION_RADIUS * 2 : pin.length;
  return (
    <>
      <Line
        points={[pin.x, pin.y, pin.x + pin.dx * lineLength, pin.y + pin.dy * lineLength]}
        stroke={color}
        strokeWidth={1.3}
      />
      {pin.inverted && (
        <Circle
          x={pin.x + pin.dx * (pin.length - INVERSION_RADIUS)}
          y={pin.y + pin.dy * (pin.length - INVERSION_RADIUS)}
          radius={INVERSION_RADIUS}
          stroke={color}
          strokeWidth={1.3}
        />
      )}
    </>
  );
}

function ComponentNode({ component }: { component: CircuitComponent }) {
  const selected = useEditorStore((s) => s.selectedId === component.id);
  // With a drawing tool active, parts ignore the pointer so clicks reach the canvas.
  const inert = useEditorStore((s) => s.tool !== 'select' || s.draft !== null);
  const def = getDef(component.type);
  const symbol = getSymbol(component.type, component.value);
  const { rotation } = component;
  const isNet = def.category === 'Net';
  const color = selected ? SELECTED : isNet ? NET_STROKE : STROKE;
  const bounds = symbolBounds(symbol);
  const box = rotateBounds(bounds, rotation);

  const onDragMove = (e: Konva.KonvaEventObject<DragEvent>) => {
    const node = e.target;
    const { snapEnabled, moveComponent } = useEditorStore.getState();
    if (snapEnabled) node.position({ x: snap(node.x()), y: snap(node.y()) });
    moveComponent(component.id, node.position());
  };

  return (
    <Group
      x={component.x}
      y={component.y}
      draggable
      listening={!inert}
      onDragStart={() => useEditorStore.getState().select(component.id)}
      onDragMove={onDragMove}
      onMouseDown={(e) => {
        if (e.evt.button === 0) useEditorStore.getState().select(component.id);
      }}
      onTap={() => useEditorStore.getState().select(component.id)}
    >
      {/* Invisible hit area so thin symbols are easy to grab. */}
      <Rect x={box.x - 4} y={box.y - 4} width={box.width + 8} height={box.height + 8} fill="transparent" />
      {selected && (
        <Rect
          x={box.x - 6}
          y={box.y - 6}
          width={box.width + 12}
          height={box.height + 12}
          stroke={SELECTED}
          strokeWidth={1}
          dash={[4, 3]}
          listening={false}
        />
      )}

      <Group rotation={rotation}>
        {symbol.graphics.map((g, i) => (
          <Path
            key={i}
            data={g.d}
            stroke={g.fill === 'hidden' ? undefined : color}
            strokeWidth={1.5}
            lineCap="round"
            fill={g.fill === 'outline' ? color : g.fill === 'background' ? '#fef9c3' : undefined}
          />
        ))}
        {symbol.pins.map((p) => (
          <PinLine key={p.number} pin={p} color={color} />
        ))}
        {TEXT_TYPES.includes(component.type) && (
          // Flipped for 180° and 270° so it never reads upside down.
          <Text
            x={bounds.x + bounds.width / 2 + (component.type === 'netport' ? 4 : 0)}
            y={bounds.y + bounds.height / 2}
            offsetX={100}
            offsetY={5.5}
            width={200}
            align="center"
            rotation={rotation >= 180 ? 180 : 0}
            text={component.value}
            fontSize={11}
            fontStyle={component.type === 'text' ? 'italic' : 'bold'}
            fill={selected ? SELECTED : component.type === 'text' ? '#334155' : NET_STROKE}
            listening={false}
          />
        )}
      </Group>

      {symbol.texts.map((t, i) => {
        const at = rotatePoint(t, rotation);
        return <Label key={i} x={at.x} y={at.y} text={t.text} fill={color} />;
      })}

      {/* Flags and net items have no pin numbers. */}
      {def.prefix &&
        symbol.pins.map((p) => {
          const end = rotatePoint(p, rotation);
          const inward = rotatePoint({ x: p.dx, y: p.dy }, rotation);
          const horizontal = inward.y === 0;
          const mid = { x: end.x + (inward.x * p.length) / 2, y: end.y + (inward.y * p.length) / 2 };
          const showName = symbol.showPinNames && p.name && !p.hideName;
          // Names sit just inside the body, aligned to the pin's edge.
          const inside = p.length + 3;
          return (
            <Group key={p.number}>
              <Label x={horizontal ? mid.x : mid.x + 8} y={horizontal ? mid.y - 6 : mid.y} text={p.number} size={8} />
              {showName && horizontal && (
                <Text
                  x={inward.x > 0 ? end.x + inside : end.x - inside - 80}
                  y={end.y - 4}
                  width={80}
                  align={inward.x > 0 ? 'left' : 'right'}
                  text={p.name}
                  fontSize={8}
                  fill="#0f766e"
                  listening={false}
                />
              )}
              {showName && !horizontal && (
                // Vertical pins get vertical names, so neighbours do not overlap.
                <Text
                  x={end.x - 4}
                  y={end.y + inward.y * inside}
                  rotation={-90}
                  offsetX={inward.y > 0 ? 80 : 0}
                  width={80}
                  align={inward.y > 0 ? 'right' : 'left'}
                  text={p.name}
                  fontSize={8}
                  fill="#0f766e"
                  listening={false}
                />
              )}
            </Group>
          );
        })}

      {def.prefix ? (
        <>
          <Label x={0} y={box.y - 14} text={component.ref} size={11} fill="#0f172a" />
          <Label x={0} y={box.y + box.height + 14} text={component.value} size={10} fill="#1e40af" />
        </>
      ) : component.type === 'gnd' ? (
        <Label x={0} y={box.y + box.height + 9} text="GND" size={10} fill="#0f172a" />
      ) : component.type === 'vcc' ? (
        <Label x={0} y={box.y - 9} text={component.value} size={10} fill="#0f172a" />
      ) : null}
    </Group>
  );
}

export default memo(ComponentNode);
