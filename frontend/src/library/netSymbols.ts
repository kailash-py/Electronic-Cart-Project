// Symbols placed by the wiring tools: net labels, ports, junctions and so on.
import type { KicadSymbol, SymbolGraphic, SymbolPin } from '../kicad/types';

const pin: SymbolPin = { number: '1', name: '', x: 0, y: 0, dx: 1, dy: 0, length: 0, inverted: false };
const symbol = (graphics: SymbolGraphic[], pins: SymbolPin[] = [pin]): KicadSymbol => ({
  graphics,
  texts: [],
  pins,
  showPinNames: false,
});
const line = (d: string, fill = 'none') => ({ d, fill });

/** Width needed for a piece of text at the label font size. */
const textWidth = (text: string) => Math.max(30, Math.ceil((text.length * 7 + 8) / 10) * 10);

export const NET_TYPES = ['junction', 'netlabel', 'netport', 'noconnect', 'busentry', 'text', 'agnd', 'earth', 'probe'] as const;

/** Builds a net symbol; labels, ports and notes are sized to their text. */
export function netSymbol(type: string, value: string): KicadSymbol {
  const w = textWidth(value);
  switch (type) {
    case 'netlabel':
      // Invisible box behind the text, so the label can be grabbed.
      return symbol([line(`M 2 -16 L ${w} -16 L ${w} -2 L 2 -2 Z`, 'hidden')]);
    case 'netport':
      return symbol([line(`M 0 0 L 10 -9 L ${w + 14} -9 L ${w + 14} 9 L 10 9 Z`, 'background')]);
    case 'noconnect':
      return symbol([line('M -6 -6 L 6 6'), line('M -6 6 L 6 -6')]);
    case 'busentry':
      return symbol([line('M 0 0 L 10 -10')]);
    case 'text':
      return symbol([line(`M 0 -8 L ${w} -8 L ${w} 8 L 0 8 Z`, 'hidden')], []);
    case 'agnd':
      return symbol([line('M 0 0 L 0 6'), line('M -10 6 L 10 6 L 0 17 Z')]);
    case 'earth':
      return symbol([line('M 0 0 L 0 8 M -10 8 L 10 8 M -10 8 L -15 16 M 0 8 L -5 16 M 10 8 L 5 16')]);
    case 'probe':
      return symbol([line('M 0 0 L 10 -14'), line(`M 10 -24 L ${w + 10} -24 L ${w + 10} -6 L 10 -6 Z`, 'background')]);
    default:
      return symbol([line('M 0 0 L 0 0')]);
  }
}
