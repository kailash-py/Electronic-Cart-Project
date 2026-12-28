/** Saves the drawing as a PNG picture, for reports and assignments. */
import type Konva from 'konva';
import { isDark, paletteOf, sheetPixels } from './canvasSettings';
import { orientBounds, symbolBounds } from './geometry';
import { getSymbol } from './library/catalog';
import { download, fileName } from './project';
import { useEditorStore } from './store/editorStore';

/** The mounted canvas, set by CanvasStage. */
export const stageHandle: { current: Konva.Stage | null } = { current: null };

/** The sheet if it is shown, otherwise a box around everything drawn. */
function exportRegion() {
  const { settings, components, wires, buses, shapes } = useEditorStore.getState();
  if (settings.showSheet) return { x: 0, y: 0, ...sheetPixels(settings.sheetSize) };
  const xs: number[] = [];
  const ys: number[] = [];
  for (const c of components) {
    const b = orientBounds(symbolBounds(getSymbol(c.type, c.value)), c);
    // Extra room for the designator and value text.
    xs.push(c.x + b.x - 30, c.x + b.x + b.width + 30);
    ys.push(c.y + b.y - 30, c.y + b.y + b.height + 30);
  }
  for (const { points } of [...wires, ...buses, ...shapes]) {
    points.forEach((v, i) => (i % 2 ? ys : xs).push(v));
  }
  if (!xs.length) return null;
  const x = Math.min(...xs) - 20;
  const y = Math.min(...ys) - 20;
  return { x, y, width: Math.max(...xs) + 20 - x, height: Math.max(...ys) + 20 - y };
}

export async function exportPng() {
  const stage = stageHandle.current;
  const region = exportRegion();
  if (!stage || !region) return;
  const store = useEditorStore.getState();
  store.cancelDrawing();
  store.select(null);
  // Wait for the selection highlight to disappear.
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

  const before = { ...stage.position(), ...stage.size(), scale: stage.scaleX() };
  const grid = stage.findOne('.grid');
  grid?.hide();
  // A title block pinned to the screen still belongs on the exported sheet.
  const titleBlock = stage.findOne('.titleblock');
  const titleShown = titleBlock?.visible();
  titleBlock?.show();
  stage.setAttrs({ x: -region.x, y: -region.y, scaleX: 1, scaleY: 1, width: region.width, height: region.height });
  const pixelRatio = Math.min(3, 4000 / Math.max(region.width, region.height));
  const drawing = stage.toCanvas({ pixelRatio });
  stage.setAttrs({
    x: before.x,
    y: before.y,
    scaleX: before.scale,
    scaleY: before.scale,
    width: before.width,
    height: before.height,
  });
  grid?.show();
  titleBlock?.visible(!!titleShown);

  // The background is a page style, so paint it under the drawing.
  const out = document.createElement('canvas');
  out.width = drawing.width;
  out.height = drawing.height;
  const ctx = out.getContext('2d')!;
  const { settings } = useEditorStore.getState();
  ctx.fillStyle = paletteOf(settings).background || (isDark(settings) ? '#000000' : '#ffffff');
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(drawing, 0, 0);
  download(fileName('.png'), out.toDataURL('image/png'));
}
