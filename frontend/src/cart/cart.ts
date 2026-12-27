// Turns the parts on the canvas into a shopping list.
import { getDef } from '../library/catalog';
import type { CircuitComponent } from '../store/editorStore';

export interface CartLine {
  /** Parts with the same type and value are bought together. */
  key: string;
  type: string;
  name: string;
  value: string;
  unitPrice: number;
  /** Symbols of this kind on the canvas. */
  used: number;
  gatesPerChip?: number;
  /** Physical parts the circuit needs. */
  needed: number;
  /** Parts being bought: needed, adjusted with the + and - buttons. */
  quantity: number;
  total: number;
}

export const cartKey = (c: Pick<CircuitComponent, 'type' | 'value'>) => `${c.type}|${c.value}`;

export const countByKey = (components: CircuitComponent[], key: string) =>
  components.filter((c) => cartKey(c) === key).length;

export const neededFor = (key: string, used: number) =>
  Math.ceil(used / (getDef(key.split('|')[0]).gatesPerChip ?? 1));

/** `extras` holds the user's +/- adjustment for each cart key. */
export function buildCart(components: CircuitComponent[], extras: Record<string, number>) {
  // Lines appear in the order the parts were first placed.
  const buyable = components.filter((c) => getDef(c.type).price !== undefined);
  const lines: CartLine[] = [...new Set(buyable.map(cartKey))].map((key) => {
    const first = buyable.find((c) => cartKey(c) === key)!;
    const def = getDef(first.type);
    const used = countByKey(components, key);
    const needed = neededFor(key, used);
    const quantity = Math.max(0, needed + (extras[key] ?? 0));
    return {
      key,
      type: first.type,
      name: def.cartName ?? def.name,
      value: first.value,
      unitPrice: def.price!,
      used,
      gatesPerChip: def.gatesPerChip,
      needed,
      quantity,
      total: quantity * def.price!,
    };
  });
  return {
    lines,
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
    total: lines.reduce((sum, l) => sum + l.total, 0),
  };
}

export const formatPrice = (rupees: number) => `₹${rupees.toLocaleString('en-IN')}`;

/** Sample assembly charge: a base fee plus a fee for each part to be soldered. */
export const assemblyEstimate = (itemCount: number) => (itemCount ? 199 + itemCount * 10 : 0);
