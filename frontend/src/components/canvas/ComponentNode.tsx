import { memo } from 'react';
import type Konva from 'konva';
import { Circle, Group, Line, Path, Rect, Text } from 'react-konva';
import { orientBounds, orientPoint, snap, symbolBounds } from '../../geometry';
import type { SymbolPin } from '../../kicad/types';
import { getDef, getSymbol } from '../../library/catalog';
import { paletteOf } from '../../canvasSettings';
import { useEditorStore, type CircuitComponent } from '../../store/editorStore';
import { groupChange } from '../../store/history';

const SELECTED = '#2563eb';
const INVERSION_RADIUS = 4;
const TEXT_TYPES = ['netlabel', 'netport', 'text', 'probe'];
/** How far the text sits from the middle of the symbol's bounds. */
const TEXT_SHIFT: Record<string, { x: number; y: number }> = { netport: { x: 4, y: 0 }, probe: { x: 5, y: -3 } };
let dragCount = 0;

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

function PinLine({ pin, color, width }: { pin: SymbolPin; color: string; width: number }) {
  const lineLength = pin.inverted ? pin.length - INVERSION_RADIUS * 2 : pin.length;
  return (
    <>
      <Line
        points={[pin.x, pin.y, pin.x + pin.dx * lineLength, pin.y + pin.dy * lineLength]}
        stroke={color}
        strokeWidth={width}
      />
      {pin.inverted && (
        <Circle
          x={pin.x + pin.dx * (pin.length - INVERSION_RADIUS)}
          y={pin.y + pin.dy * (pin.length - INVERSION_RADIUS)}
          radius={INVERSION_RADIUS}
          stroke={color}
          strokeWidth={width}
        />
      )}
    </>
  );
}

interface Props {
  component: CircuitComponent;
  /** Right-click: screen position for the part's menu. */
  onMenu: (at: { x: number; y: number }) => void;
  /** Double-click: edit the part's name. */
  onRename: () => void;
}

function ComponentNode({ component, onMenu, onRename }: Props) {
  const selected = useEditorStore((s) => s.selectedId === component.id);
  // With a drawing tool active, parts ignore the pointer so clicks reach the canvas.
  const erasing = useEditorStore((s) => s.tool === 'erase');
  const inert = useEditorStore((s) => (s.tool !== 'select' && s.tool !== 'erase') || s.draft !== null);
  const def = getDef(component.type);
  const symbol = getSymbol(component.type, component.value);
  const { rotation } = component;
  const isNet = def.category === 'Net';
  const settings = useEditorStore((s) => s.settings);
  const palette = paletteOf(settings);
  const color = selected ? SELECTED : isNet ? palette.netText : palette.symbol;
  const bounds = symbolBounds(symbol);
  const box = orientBounds(bounds, component);

  const onDragMove = (e: Konva.KonvaEventObject<DragEvent>) => {
    const node = e.target;
    const { snapEnabled, moveComponent } = useEditorStore.getState();
    if (snapEnabled) node.position({ x: snap(node.x(), settings.snapSize), y: snap(node.y(), settings.snapSize) });
    groupChange(`drag:${dragCount}`);
    moveComponent(component.id, node.position());
  };

  return (
    <Group
      x={component.x}
      y={component.y}
      draggable={!component.locked && !erasing}
      listening={!inert}
      onContextMenu={(e) => {
        e.evt.preventDefault();
        useEditorStore.getState().select(component.id);
        onMenu({ x: e.evt.clientX, y: e.evt.clientY });
      }}
      onDblClick={onRename}
      onDblTap={onRename}
      onDragStart={() => {
        dragCount += 1;
        useEditorStore.getState().select(component.id);
      }}
      onDragMove={onDragMove}
      onMouseDown={(e) => {
        if (e.evt.button !== 0) return;
        if (erasing) useEditorStore.getState().erase(component.id);
        else useEditorStore.getState().select(component.id);
      }}
      onTap={() => useEditorStore.getState()[erasing ? 'erase' : 'select'](component.id)}
    >
      {/* Invisible hit area so thin symbols are easy to grab. */}
      <Rect x={box.x - 4} y={box.y - 4} width={box.width + 8} height={box.height + 8} fill="transparent" />
      {selected && (
        <Rect
          name="overlay"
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

      <Group rotation={rotation} scaleX={component.mirrored ? -1 : 1}>
        {symbol.graphics.map((g, i) => (
          <Path
            key={i}
            data={g.d}
            stroke={g.fill === 'hidden' ? undefined : color}
            strokeWidth={settings.symbolWidth}
            lineCap="round"
            fill={g.fill === 'outline' ? color : g.fill === 'background' ? palette.bodyFill : undefined}
          />
        ))}
        {symbol.pins.map((p) => (
          <PinLine key={p.number} pin={p} color={color} width={settings.symbolWidth * 0.87} />
        ))}
        {TEXT_TYPES.includes(component.type) && (
          // Flipped for 180° and 270° so it never reads upside down.
          <Text
            x={bounds.x + bounds.width / 2 + (TEXT_SHIFT[component.type]?.x ?? 0)}
            y={bounds.y + bounds.height / 2 + (TEXT_SHIFT[component.type]?.y ?? 0)}
            offsetX={100}
            offsetY={5.5}
            width={200}
            align="center"
            rotation={rotation >= 180 ? 180 : 0}
            // Mirrored back, so the text itself never reads in reverse.
            scaleX={component.mirrored ? -1 : 1}
            text={component.value}
            fontSize={11}
            fontStyle={component.type === 'text' ? 'italic' : 'bold'}
            fill={selected ? SELECTED : component.type === 'text' ? palette.refText : palette.netText}
            listening={false}
          />
        )}
      </Group>

      {symbol.texts.map((t, i) => {
        const at = orientPoint(t, component);
        return <Label key={i} x={at.x} y={at.y} text={t.text} fill={color} />;
      })}

      {/* Flags and net items have no pin numbers. */}
      {def.prefix &&
        symbol.pins.map((p) => {
          const end = orientPoint(p, component);
          const inward = orientPoint({ x: p.dx, y: p.dy }, component);
          const horizontal = inward.y === 0;
          const mid = { x: end.x + (inward.x * p.length) / 2, y: end.y + (inward.y * p.length) / 2 };
          const showName = settings.showPinNames && symbol.showPinNames && p.name && !p.hideName;
          // Names sit just inside the body, aligned to the pin's edge.
          const inside = p.length + 3;
          return (
            <Group key={p.number}>
              {settings.showPinNumbers && (
                <Label
                  x={horizontal ? mid.x : mid.x + 8}
                  y={horizontal ? mid.y - 6 : mid.y}
                  text={p.number}
                  size={8}
                  fill={palette.sheetInk}
                />
              )}
              {showName && horizontal && (
                <Text
                  x={inward.x > 0 ? end.x + inside : end.x - inside - 80}
                  y={end.y - 4}
                  width={80}
                  align={inward.x > 0 ? 'left' : 'right'}
                  text={p.name}
                  fontSize={8}
                  fill={palette.pinText}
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
                  fill={palette.pinText}
                  listening={false}
                />
              )}
            </Group>
          );
        })}

      {def.prefix ? (
        <>
          {settings.showRefs && <Label x={0} y={box.y - 14} text={component.ref} size={11} fill={palette.refText} />}
          {settings.showValues && (
            <Label x={0} y={box.y + box.height + 14} text={component.value} size={10} fill={palette.valueText} />
          )}
          {component.name && (
            <Label x={0} y={box.y - (settings.showRefs ? 26 : 14)} text={component.name} size={10} fill={palette.netText} />
          )}
        </>
      ) : ['gnd', 'agnd', 'earth'].includes(component.type) ? (
        <Label x={0} y={box.y + box.height + 9} text={component.value} size={10} fill={palette.refText} />
      ) : component.type === 'vcc' ? (
        <Label x={0} y={box.y - 9} text={component.value} size={10} fill={palette.refText} />
      ) : null}
    </Group>
  );
}

export default memo(ComponentNode);
