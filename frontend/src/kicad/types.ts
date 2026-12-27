export interface SymbolGraphic {
  /** SVG path data in canvas px, relative to the symbol origin. */
  d: string;
  /** KiCad fill type: 'none', 'outline' or 'background'. */
  fill: string;
}

export interface SymbolText {
  x: number;
  y: number;
  text: string;
}

export interface SymbolPin {
  number: string;
  name: string;
  /** Connection point, where wires attach. */
  x: number;
  y: number;
  /** Unit vector from the connection point towards the body. */
  dx: number;
  dy: number;
  length: number;
  inverted: boolean;
  hideName?: boolean;
}

export interface KicadSymbol {
  graphics: SymbolGraphic[];
  texts: SymbolText[];
  pins: SymbolPin[];
  showPinNames: boolean;
}
