import type Konva from 'konva';
import { Layer, Shape } from 'react-konva';
import { GRID, type View } from '../../geometry';

/** Draws only the grid lines that are visible in the current view. */
export default function GridLayer({ view, width, height }: { view: View; width: number; height: number }) {
  const draw = (context: Konva.Context) => {
    const ctx = context._context;
    const left = -view.x / view.scale;
    const top = -view.y / view.scale;
    const right = left + width / view.scale;
    const bottom = top + height / view.scale;
    // Minor lines are dropped when zoomed far out, where they would merge into grey.
    const step = view.scale < 0.6 ? GRID * 5 : GRID;

    const lines = (major: boolean) => {
      ctx.beginPath();
      for (let x = Math.floor(left / step) * step; x <= right; x += step) {
        if ((x % (GRID * 5) === 0) !== major) continue;
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
      }
      for (let y = Math.floor(top / step) * step; y <= bottom; y += step) {
        if ((y % (GRID * 5) === 0) !== major) continue;
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
      }
      ctx.lineWidth = 1 / view.scale;
      ctx.strokeStyle = major ? '#d5dbe4' : '#edf0f5';
      ctx.stroke();
    };

    lines(false);
    lines(true);
  };

  return (
    <Layer listening={false}>
      <Shape sceneFunc={draw} />
    </Layer>
  );
}
