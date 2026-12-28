import type Konva from 'konva';
import { Layer, Shape } from 'react-konva';
import { paletteOf, visibleGridStep, type CanvasSettings } from '../../canvasSettings';
import type { View } from '../../geometry';

interface Props {
  view: View;
  width: number;
  height: number;
  settings: CanvasSettings;
}

/** Draws only the grid that is visible in the current view, plus the origin marker. */
export default function GridLayer({ view, width, height, settings }: Props) {
  const palette = paletteOf(settings);

  const draw = (context: Konva.Context) => {
    const ctx = context._context;
    const left = -view.x / view.scale;
    const top = -view.y / view.scale;
    const right = left + width / view.scale;
    const bottom = top + height / view.scale;
    const px = 1 / view.scale;
    const step = visibleGridStep(settings.gridSize, view.scale);
    const firstColumn = Math.floor(left / step);
    const firstRow = Math.floor(top / step);
    const isMajor = (index: number) => index % settings.majorEvery === 0;

    if (settings.gridStyle === 'lines') {
      for (const major of [false, true]) {
        ctx.beginPath();
        for (let i = firstColumn; i * step <= right; i += 1) {
          if (isMajor(i) !== major) continue;
          ctx.moveTo(i * step, top);
          ctx.lineTo(i * step, bottom);
        }
        for (let j = firstRow; j * step <= bottom; j += 1) {
          if (isMajor(j) !== major) continue;
          ctx.moveTo(left, j * step);
          ctx.lineTo(right, j * step);
        }
        ctx.lineWidth = px;
        ctx.strokeStyle = major ? palette.gridMajor : palette.gridMinor;
        ctx.stroke();
      }
    } else if (settings.gridStyle === 'dots') {
      ctx.fillStyle = '#94a3b8';
      for (let i = firstColumn; i * step <= right; i += 1) {
        for (let j = firstRow; j * step <= bottom; j += 1) {
          const size = (isMajor(i) && isMajor(j) ? 2.6 : 1.4) * px;
          ctx.fillRect(i * step - size / 2, j * step - size / 2, size, size);
        }
      }
    }

    if (settings.showOrigin) {
      const arm = 12 * px;
      ctx.beginPath();
      ctx.moveTo(-arm, 0);
      ctx.lineTo(arm, 0);
      ctx.moveTo(0, -arm);
      ctx.lineTo(0, arm);
      ctx.lineWidth = 1.5 * px;
      ctx.strokeStyle = '#ef4444';
      ctx.stroke();
    }
  };

  return (
    <Layer name="grid" listening={false}>
      <Shape sceneFunc={draw} />
    </Layer>
  );
}
