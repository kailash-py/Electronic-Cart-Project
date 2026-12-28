import {
  AgndIcon,
  ArcIcon,
  ArrowIcon,
  BusEntryIcon,
  BusIcon,
  CircleIcon,
  CurveIcon,
  DiamondIcon,
  DimensionIcon,
  DoubleArrowIcon,
  EarthIcon,
  EllipseIcon,
  EraserIcon,
  FreehandIcon,
  GndIcon,
  HexagonIcon,
  HighlighterIcon,
  HighlightIcon,
  JunctionIcon,
  LabelIcon,
  LineIcon,
  NoConnectIcon,
  PolygonIcon,
  PolylineIcon,
  PortIcon,
  ProbeIcon,
  RectIcon,
  RoundRectIcon,
  SelectIcon,
  StarIcon,
  TableIcon,
  TextIcon,
  TriangleIcon,
  V5Icon,
  VccIcon,
  WireIcon,
} from './components/icons';
import type { Tool } from './store/editorStore';

export interface ToolInfo {
  id: Tool;
  name: string;
  /** Keyboard shortcut. */
  key?: string;
  hint: string;
  Icon: typeof SelectIcon;
  /** Tools without a group are wiring tools. */
  group?: 'draw';
}

const wiring: ToolInfo[] = [
  { id: 'select', name: 'Select', key: 'V', Icon: SelectIcon, hint: 'Click a pin to wire · Drag empty area or Space+drag to pan · Wheel to zoom · R rotate · Del delete' },
  { id: 'wire', name: 'Wire', key: 'W', Icon: WireIcon, hint: 'Click a pin, wire or empty canvas to start · Click to add corners · Finish on a pin or wire, or double-click' },
  { id: 'bus', name: 'Bus', key: 'B', Icon: BusIcon, hint: 'Click to add bus points · Double-click or Enter to finish' },
  { id: 'busentry', name: 'Bus Entry', key: 'E', Icon: BusEntryIcon, hint: 'Click to place a bus entry · R rotates it' },
  { id: 'junction', name: 'Junction', key: 'J', Icon: JunctionIcon, hint: 'Click on a wire to add a junction' },
  { id: 'netlabel', name: 'Net Label', key: 'N', Icon: LabelIcon, hint: 'Click a wire or pin to name its net · Edit the name in Properties' },
  { id: 'netport', name: 'Net Port', key: 'O', Icon: PortIcon, hint: 'Click to place a net port' },
  { id: 'probe', name: 'Voltage Probe', key: 'P', Icon: ProbeIcon, hint: 'Click a wire or pin to mark a point you want to measure' },
  { id: 'vcc', name: 'VCC Flag', key: 'F', Icon: VccIcon, hint: 'Click to place a supply flag' },
  { id: 'v5', name: '+5V Flag', Icon: V5Icon, hint: 'Click to place a +5V flag' },
  { id: 'gnd', name: 'GND Flag', key: 'G', Icon: GndIcon, hint: 'Click to place ground' },
  { id: 'agnd', name: 'Analog Ground', Icon: AgndIcon, hint: 'Click to place analog ground (AGND)' },
  { id: 'earth', name: 'Earth Ground', Icon: EarthIcon, hint: 'Click to place earth / chassis ground' },
  { id: 'noconnect', name: 'No Connect', key: 'X', Icon: NoConnectIcon, hint: 'Click an unused pin to mark it not connected' },
  { id: 'highlight', name: 'Highlight Net', key: 'Q', Icon: HighlightIcon, hint: 'Click a wire or pin to see everything connected to it' },
  { id: 'erase', name: 'Eraser', key: 'Z', Icon: EraserIcon, hint: 'Click anything to delete it · Ctrl+Z undoes' },
];

const drawing: ToolInfo[] = [
  { id: 'text', name: 'Text Note', key: 'T', Icon: TextIcon, hint: 'Click to place a note · Edit the text in Properties' },
  { id: 'line', name: 'Line', key: 'I', Icon: LineIcon, hint: 'Drag to draw a line' },
  { id: 'arrow', name: 'Arrow', key: 'A', Icon: ArrowIcon, hint: 'Drag to draw an arrow' },
  { id: 'doublearrow', name: 'Double Arrow', Icon: DoubleArrowIcon, hint: 'Drag to draw an arrow with two heads' },
  { id: 'polyline', name: 'Polyline', Icon: PolylineIcon, hint: 'Click each point · Double-click or Enter to finish' },
  { id: 'arc', name: 'Arc', key: 'U', Icon: ArcIcon, hint: 'Drag from one end to the other · Then move the middle handle' },
  { id: 'curve', name: 'Curve', key: 'S', Icon: CurveIcon, hint: 'Drag from one end to the other · Then move the middle handle' },
  { id: 'rect', name: 'Rectangle', key: 'M', Icon: RectIcon, hint: 'Drag to draw a rectangle, for example around a block of the circuit' },
  { id: 'roundrect', name: 'Rounded Rectangle', Icon: RoundRectIcon, hint: 'Drag to draw a rectangle with round corners' },
  { id: 'circle', name: 'Circle', Icon: CircleIcon, hint: 'Drag outwards from the centre' },
  { id: 'ellipse', name: 'Ellipse', key: 'C', Icon: EllipseIcon, hint: 'Drag to draw an ellipse' },
  { id: 'triangle', name: 'Triangle', Icon: TriangleIcon, hint: 'Drag to draw a triangle' },
  { id: 'diamond', name: 'Diamond', Icon: DiamondIcon, hint: 'Drag to draw a diamond, as in a flow chart' },
  { id: 'hexagon', name: 'Hexagon', Icon: HexagonIcon, hint: 'Drag to draw a hexagon' },
  { id: 'star', name: 'Star', Icon: StarIcon, hint: 'Drag to draw a star' },
  { id: 'polygon', name: 'Polygon', key: 'Y', Icon: PolygonIcon, hint: 'Click each corner · Double-click or Enter to close' },
  { id: 'table', name: 'Table', Icon: TableIcon, hint: 'Drag to draw a 3 × 3 table' },
  { id: 'freehand', name: 'Freehand', key: 'D', Icon: FreehandIcon, hint: 'Drag to sketch' },
  { id: 'highlighter', name: 'Highlighter', Icon: HighlighterIcon, hint: 'Drag over something to mark it' },
  { id: 'dimension', name: 'Dimension', key: 'K', Icon: DimensionIcon, hint: 'Drag between two points to mark the distance' },
];

export const TOOLS: ToolInfo[] = [...wiring, ...drawing.map((t) => ({ ...t, group: 'draw' as const }))];
