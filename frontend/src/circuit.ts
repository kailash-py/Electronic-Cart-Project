/** Connectivity of the drawing: nets, design checks, netlist and bill of materials. */
import { buildCart, cartKey } from './cart/cart';
import { getDef, getSymbol } from './library/catalog';
import type { CircuitComponent, Wire } from './store/editorStore';
import { pinEnd, pinRef } from './wiring/engine';

export interface Issue {
  severity: 'error' | 'warning' | 'info';
  message: string;
  /** Part to jump to. */
  componentId?: string;
}

const RESISTIVE = ['resistor', 'potentiometer', 'ldr', 'thermistor'];
const SUPPLIES = ['vcc', 'battery', 'vsource'];
/** Each kind of ground is its own net. */
const GROUNDS: Record<string, string> = { gnd: 'GND', agnd: 'AGND', earth: 'EARTH' };

interface PinInfo {
  ref: string;
  component: CircuitComponent;
  number: string;
  at: { x: number; y: number };
}

/** Groups pins joined by wires, by touching, or by sharing a net name. */
/** `sheetOf` keeps parts on different sheets from counting as touching. */
function connect(components: CircuitComponent[], wires: Wire[], sheetOf?: Map<string, string>) {
  const pins: PinInfo[] = components.flatMap((component) =>
    getSymbol(component.type, component.value).pins.map((p) => {
      const ref = pinRef(component.id, p.number);
      return { ref, component, number: p.number, at: pinEnd(components, ref)! };
    }),
  );

  const parent = new Map(pins.map((p) => [p.ref, p.ref]));
  const find = (ref: string): string => {
    const up = parent.get(ref)!;
    if (up === ref) return ref;
    const root = find(up);
    parent.set(ref, root);
    return root;
  };
  const join = (a: string, b: string) => {
    if (parent.has(a) && parent.has(b)) parent.set(find(a), find(b));
  };

  wires.forEach((w) => join(w.fromPin, w.toPin));
  const first = new Map<string, string>();
  for (const { ref, at, component } of pins) {
    const keys = [`at:${sheetOf?.get(component.id) ?? ''}:${at.x},${at.y}`];
    if (component.type in GROUNDS) keys.push(component.type);
    if (['vcc', 'netlabel', 'netport'].includes(component.type)) keys.push(`name:${component.value}`);
    for (const key of keys) {
      const other = first.get(key);
      if (other) join(ref, other);
      else first.set(key, ref);
    }
  }

  const nets = new Map<string, PinInfo[]>();
  for (const pin of pins) {
    const root = find(pin.ref);
    nets.set(root, [...(nets.get(root) ?? []), pin]);
  }
  return { pins, nets, netOf: (ref: string) => nets.get(find(ref))! };
}

/** Every pin electrically joined to the given one. */
export function netPins(components: CircuitComponent[], wires: Wire[], ref: string): string[] {
  const { pins, netOf } = connect(components, wires);
  return pins.some((p) => p.ref === ref) ? netOf(ref).map((p) => p.ref) : [];
}

export function checkCircuit(components: CircuitComponent[], wires: Wire[], sheetOf?: Map<string, string>): Issue[] {
  const { pins, netOf } = connect(components, wires, sheetOf);
  const issues: Issue[] = [];
  const parts = components.filter((c) => getDef(c.type).prefix);

  const seen = new Set<string>();
  for (const part of parts) {
    if (seen.has(part.ref)) {
      issues.push({ severity: 'error', message: `Designator ${part.ref} is used more than once`, componentId: part.id });
    }
    seen.add(part.ref);
    const own = pins.filter((p) => p.component === part);
    const open = own.filter((p) => netOf(p.ref).length === 1);
    if (open.length) {
      const which =
        open.length === own.length
          ? 'is not connected'
          : open.length > 4
            ? `has ${open.length} unconnected pins`
            : `has unconnected pin ${open.map((p) => p.number).join(', ')}`;
      issues.push({ severity: 'warning', message: `${part.ref} ${which}`, componentId: part.id });
    }
    if (own.length === 2 && netOf(own[0].ref).includes(own[1])) {
      issues.push({ severity: 'error', message: `${part.ref} is short-circuited: both pins are joined`, componentId: part.id });
    } else if (part.type === 'led' && !open.length) {
      const limited = own.some((p) => netOf(p.ref).some((n) => RESISTIVE.includes(n.component.type)));
      if (!limited) {
        issues.push({ severity: 'warning', message: `${part.ref} has no series resistor`, componentId: part.id });
      }
    }
  }

  for (const junction of components.filter((c) => c.type === 'junction')) {
    const ref = pinRef(junction.id, '1');
    const attached = wires.filter((w) => w.fromPin === ref || w.toPin === ref).length;
    const me = pins.find((p) => p.ref === ref)!;
    const touching = pins.some(
      (p) =>
        p !== me &&
        p.at.x === me.at.x &&
        p.at.y === me.at.y &&
        sheetOf?.get(p.component.id) === sheetOf?.get(junction.id),
    );
    if (attached === 1 && !touching) {
      issues.push({ severity: 'warning', message: 'A wire has a loose end', componentId: junction.id });
    }
  }

  if (parts.length) {
    if (!components.some((c) => c.type in GROUNDS)) {
      issues.push({ severity: 'info', message: 'No ground (GND) flag in the circuit' });
    }
    if (!components.some((c) => SUPPLIES.includes(c.type))) {
      issues.push({ severity: 'info', message: 'No power source or VCC flag in the circuit' });
    }
  }
  return issues;
}

export interface Net {
  name: string;
  /** Part pins on this net, such as "R1.2". */
  pins: string[];
}

export function netlist(components: CircuitComponent[], wires: Wire[], sheetOf?: Map<string, string>): Net[] {
  let unnamed = 0;
  const result: Net[] = [];
  for (const members of connect(components, wires, sheetOf).nets.values()) {
    const pins = members.filter((p) => getDef(p.component.type).prefix).map((p) => `${p.component.ref}.${p.number}`);
    const named = members.find(
      (p) => p.component.type in GROUNDS || ['vcc', 'netlabel', 'netport'].includes(p.component.type),
    )?.component;
    if (!pins.length || (!named && pins.length < 2)) continue;
    const name = named ? (GROUNDS[named.type] ?? named.value) : `N${(unnamed += 1)}`;
    result.push({ name, pins });
  }
  return result;
}

function csvCell(value: string | number): string {
  let text = String(value);
  // Stops spreadsheet programs from running typed values as formulas.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

export function bomCsv(components: CircuitComponent[], extras: Record<string, number>): string {
  const { lines, total } = buildCart(components, extras);
  return toCsv([
    ['Item', 'Designators', 'Part', 'Value', 'Quantity', 'Unit price (INR)', 'Total (INR)', 'Footprint', 'Part number'],
    ...lines.map((l, i) => {
      const used = components.filter((c) => cartKey(c) === l.key);
      const all = (pick: (c: CircuitComponent) => string | undefined) => [...new Set(used.map(pick))].filter(Boolean).join(' / ');
      return [
        i + 1,
        used.map((c) => c.ref).join(' '),
        l.name,
        l.value,
        l.quantity,
        l.unitPrice,
        l.total,
        all((c) => c.footprint),
        all((c) => c.partNumber),
      ];
    }),
    ['', '', '', '', '', 'Total', total],
  ]);
}

export function netlistCsv(components: CircuitComponent[], wires: Wire[], sheetOf?: Map<string, string>): string {
  return toCsv([['Net', 'Pins'], ...netlist(components, wires, sheetOf).map((n) => [n.name, n.pins.join(' ')])]);
}
