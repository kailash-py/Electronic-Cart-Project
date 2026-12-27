import { symbolBounds } from '../geometry';
import { getSymbol } from '../library/catalog';

/** Small SVG preview of a KiCad symbol for the library panel. */
export default function SymbolThumbnail({ type }: { type: string }) {
  const symbol = getSymbol(type);
  const b = symbolBounds(symbol);
  const pad = 8;
  return (
    <svg
      viewBox={`${b.x - pad} ${b.y - pad} ${b.width + pad * 2} ${b.height + pad * 2}`}
      className="h-12 w-full"
      aria-hidden="true"
    >
      <g stroke="#9f1239" strokeWidth={1.3} fill="none" strokeLinecap="round">
        {symbol.pins.map((p) => (
          <path
            key={p.number}
            d={`M ${p.x} ${p.y} l ${p.dx * p.length} ${p.dy * p.length}`}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {symbol.graphics.map((g, i) => (
          <path
            key={i}
            d={g.d}
            fill={g.fill === 'outline' ? '#9f1239' : g.fill === 'background' ? '#fef9c3' : 'none'}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
    </svg>
  );
}
