import { Group, Layer, Line, Rect, Text } from 'react-konva';
import { paletteOf, sheetPixels, type CanvasSettings } from '../../canvasSettings';

const MARGIN = 20;
const ZONE = 200;
const BLOCK_WIDTH = 440;
const TITLE_ROW = 46;
const ROW = 24;
const LOGO_WIDTH = 120;
const BLOCK_HEIGHT = TITLE_ROW + ROW * 2;

interface Props {
  settings: CanvasSettings;
  projectName: string;
  sheetName: string;
  sheetNumber: number;
  sheetCount: number;
}

/** Drawing sheet with zone references and an optional title block, starting at the origin. */
export default function SheetLayer({ settings, projectName, sheetName, sheetNumber, sheetCount }: Props) {
  const { sheetInk: ink, sheetText } = paletteOf(settings);
  const { width, height } = sheetPixels(settings.sheetSize);
  const columns = Math.max(1, Math.round((width - MARGIN * 2) / ZONE));
  const rows = Math.max(1, Math.round((height - MARGIN * 2) / ZONE));
  const columnWidth = (width - MARGIN * 2) / columns;
  const rowHeight = (height - MARGIN * 2) / rows;
  const blockX = width - MARGIN - BLOCK_WIDTH;
  const blockY = height - MARGIN - BLOCK_HEIGHT;
  const right = blockX + BLOCK_WIDTH;
  const middle = blockY + TITLE_ROW;
  const date = settings.date || new Date().toLocaleDateString('en-CA');

  // Frame lines stay one screen pixel wide, so they are crisp at any zoom.
  const line = (key: string, points: number[]) => (
    <Line key={key} points={points} stroke={ink} strokeWidth={1} strokeScaleEnabled={false} />
  );
  const label = (key: string, x: number, y: number, text: string) => (
    <Text key={key} x={x - 20} y={y - 5} width={40} align="center" text={text} fontSize={10} fill={ink} />
  );
  /** A label with its value beside it, on one line of the title block. */
  const field = (x: number, y: number, width: number, name: string, value: string) => {
    const labelWidth = name.length * 6 + 8;
    return (
      <Group x={x} y={y}>
        <Text x={6} y={7} text={name} fontSize={10} fill={ink} />
        <Text x={labelWidth + 6} y={6} width={width - labelWidth - 10} text={value} fontSize={12} fill={sheetText} wrap="none" ellipsis />
      </Group>
    );
  };

  return (
    <Layer listening={false}>
      <Rect width={width} height={height} stroke={ink} strokeWidth={1.5} strokeScaleEnabled={false} />
      <Rect x={MARGIN} y={MARGIN} width={width - MARGIN * 2} height={height - MARGIN * 2} stroke={ink} strokeWidth={1} strokeScaleEnabled={false} />

      {Array.from({ length: columns }, (_, i) => {
        const x = MARGIN + i * columnWidth;
        return (
          <Group key={i}>
            {i > 0 && [line('t', [x, 0, x, MARGIN]), line('b', [x, height - MARGIN, x, height])]}
            {label('tl', x + columnWidth / 2, MARGIN / 2, String(i + 1))}
            {label('bl', x + columnWidth / 2, height - MARGIN / 2, String(i + 1))}
          </Group>
        );
      })}
      {Array.from({ length: rows }, (_, i) => {
        const y = MARGIN + i * rowHeight;
        const letter = String.fromCharCode(65 + i);
        return (
          <Group key={i}>
            {i > 0 && [line('l', [0, y, MARGIN, y]), line('r', [width - MARGIN, y, width, y])]}
            {label('ll', MARGIN / 2, y + rowHeight / 2, letter)}
            {label('rl', width - MARGIN / 2, y + rowHeight / 2, letter)}
          </Group>
        );
      })}

      {settings.showTitleBlock && (
        // Hidden while pinned to the screen corner; picture export shows it.
        <Group name="titleblock" visible={settings.titlePosition === 'sheet'}>
          <Rect x={blockX} y={blockY} width={BLOCK_WIDTH} height={BLOCK_HEIGHT} stroke={ink} strokeWidth={1.2} strokeScaleEnabled={false} />
          {line('h1', [blockX, middle, right, middle])}
          {line('h2', [blockX + LOGO_WIDTH, middle + ROW, right, middle + ROW])}
          {line('rev', [right - 90, blockY, right - 90, middle])}
          {line('logo', [blockX + LOGO_WIDTH, middle, blockX + LOGO_WIDTH, blockY + BLOCK_HEIGHT])}
          {line('sheet', [right - 90, middle, right - 90, middle + ROW])}

          <Text x={blockX + 6} y={blockY + 5} text="TITLE:" fontSize={10} fill={ink} />
          <Text
            x={blockX + 52}
            y={blockY + 9}
            width={BLOCK_WIDTH - 150}
            text={sheetName}
            fontSize={15}
            fill={sheetText}
            wrap="none"
            ellipsis
          />
          <Text
            x={blockX + 52}
            y={blockY + 30}
            width={BLOCK_WIDTH - 150}
            text={[projectName, settings.description].filter(Boolean).join(' · ')}
            fontSize={9}
            fill={ink}
            wrap="none"
            ellipsis
          />
          {field(right - 90, blockY + 12, 90, 'REV:', settings.revision)}

          <Text x={blockX} y={middle + 11} width={LOGO_WIDTH} align="center" text="⚡ Electronic" fontSize={14} fontStyle="bold" fill="#2563eb" />
          <Text x={blockX} y={middle + 28} width={LOGO_WIDTH} align="center" text="Cart" fontSize={14} fontStyle="bold" fill="#059669" />

          {field(blockX + LOGO_WIDTH, middle, BLOCK_WIDTH - LOGO_WIDTH - 90, 'Company:', settings.company)}
          {field(right - 90, middle, 90, 'Sheet:', `${sheetNumber}/${sheetCount}`)}
          {field(blockX + LOGO_WIDTH, middle + ROW, 130, 'Date:', date)}
          {field(blockX + LOGO_WIDTH + 130, middle + ROW, BLOCK_WIDTH - LOGO_WIDTH - 130, 'Drawn By:', settings.author)}
        </Group>
      )}
    </Layer>
  );
}
