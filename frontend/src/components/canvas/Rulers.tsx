import { niceStep, PER_PX, type Unit } from '../../canvasSettings';

export const RULER = 24;

interface Props {
  axis: 'x' | 'y';
  /** Screen position of the canvas origin along this axis. */
  offset: number;
  scale: number;
  length: number;
  unit: Unit;
  /** Screen position of the pointer along this axis. */
  marker: number | null;
  dark: boolean;
}

/** Measuring strip along the top or left edge of the canvas, in the style of EasyEDA. */
export default function Ruler({ axis, offset, scale, length, unit, marker, dark }: Props) {
  // Screen px per unit, then a numbered tick at least 120 screen px apart.
  const perUnit = scale / PER_PX[unit];
  const major = niceStep(120 / perUnit);
  const minor = major / 10;
  const first = Math.ceil(-offset / perUnit / minor);
  const horizontal = axis === 'x';

  const ticks = [];
  for (let i = first; offset + i * minor * perUnit <= length; i += 1) {
    // Half a pixel keeps one pixel lines crisp.
    const at = Math.round(offset + i * minor * perUnit) + 0.5;
    const numbered = i % 10 === 0;
    const from = RULER - (numbered ? RULER - 5 : i % 5 === 0 ? 9 : 5);
    ticks.push(
      <g key={i}>
        <line
          {...(horizontal ? { x1: at, x2: at, y1: from, y2: RULER } : { y1: at, y2: at, x1: from, x2: RULER })}
          stroke={dark ? '#64748b' : '#a3a3a3'}
        />
        {numbered && (
          <text
            {...(horizontal ? { x: at + 3, y: 13 } : { transform: `translate(13 ${at + 3}) rotate(90)` })}
            fontSize={11}
            fill={dark ? '#cbd5e1' : '#555555'}
          >
            {Number((i * minor).toPrecision(8)) + 0}
          </text>
        )}
      </g>,
    );
  }

  return (
    <svg
      aria-label={horizontal ? 'Horizontal ruler' : 'Vertical ruler'}
      width={horizontal ? length : RULER}
      height={horizontal ? RULER : length}
      className={`block select-none ${horizontal ? 'border-b' : 'border-r'} ${
        dark ? 'border-slate-600 bg-slate-800' : 'border-neutral-300 bg-white'
      }`}
    >
      {ticks}
      {marker !== null && (
        <line
          {...(horizontal ? { x1: marker, x2: marker, y1: 0, y2: RULER } : { y1: marker, y2: marker, x1: 0, x2: RULER })}
          stroke="#2563eb"
          strokeWidth={1.5}
        />
      )}
    </svg>
  );
}
