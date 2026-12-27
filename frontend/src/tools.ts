import {
  BusEntryIcon,
  BusIcon,
  GndIcon,
  JunctionIcon,
  LabelIcon,
  NoConnectIcon,
  PortIcon,
  SelectIcon,
  TextIcon,
  VccIcon,
  WireIcon,
} from './components/icons';
import type { Tool } from './store/editorStore';

export interface ToolInfo {
  id: Tool;
  name: string;
  /** Keyboard shortcut. */
  key: string;
  hint: string;
  Icon: typeof SelectIcon;
  /** Starts a new group in the tool rail. */
  divider?: boolean;
}

export const TOOLS: ToolInfo[] = [
  { id: 'select', name: 'Select', key: 'V', Icon: SelectIcon, hint: 'Click a pin to wire · Drag empty area or Space+drag to pan · Wheel to zoom · R rotate · Del delete' },
  { id: 'wire', name: 'Wire', key: 'W', Icon: WireIcon, divider: true, hint: 'Click a pin, wire or empty canvas to start · Click to add corners · Finish on a pin or wire, or double-click' },
  { id: 'bus', name: 'Bus', key: 'B', Icon: BusIcon, hint: 'Click to add bus points · Double-click or Enter to finish' },
  { id: 'busentry', name: 'Bus Entry', key: 'E', Icon: BusEntryIcon, hint: 'Click to place a bus entry · R rotates it' },
  { id: 'junction', name: 'Junction', key: 'J', Icon: JunctionIcon, hint: 'Click on a wire to add a junction' },
  { id: 'netlabel', name: 'Net Label', key: 'N', Icon: LabelIcon, divider: true, hint: 'Click to name a net · Edit the name in Properties' },
  { id: 'netport', name: 'Net Port', key: 'O', Icon: PortIcon, hint: 'Click to place a net port' },
  { id: 'vcc', name: 'VCC Flag', key: 'F', Icon: VccIcon, hint: 'Click to place a supply flag' },
  { id: 'gnd', name: 'GND Flag', key: 'G', Icon: GndIcon, hint: 'Click to place ground' },
  { id: 'noconnect', name: 'No Connect', key: 'X', Icon: NoConnectIcon, hint: 'Click an unused pin to mark it not connected' },
  { id: 'text', name: 'Text Note', key: 'T', Icon: TextIcon, divider: true, hint: 'Click to place a note · Edit the text in Properties' },
];
