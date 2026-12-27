// Converts selected symbols from the official KiCad libraries into JSON.
// Usage: node scripts/build-symbols.mjs [folderWithKicadSymFiles]
// Without a folder, the libraries are downloaded from the KiCad GitLab (tag 8.0.0).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KICAD_TAG = '8.0.0';
const BASE_URL = `https://gitlab.com/kicad/libraries/kicad-symbols/-/raw/${KICAD_TAG}`;
// 1.27 mm (KiCad's 50 mil grid) becomes 10 canvas px, so pins land on the grid.
const SCALE = 10 / 1.27;

// `parts` picks which KiCad units make up the part, with an optional offset in mm.
const WANTED = [
  { lib: 'Device', name: 'R' },
  { lib: 'Device', name: 'C' },
  { lib: 'Device', name: 'L' },
  { lib: 'Device', name: 'D' },
  { lib: 'Device', name: 'LED' },
  { lib: 'Device', name: 'Q_NPN_BCE' },
  { lib: 'Device', name: 'Q_PNP_BCE' },
  { lib: 'Device', name: 'Battery' },
  { lib: 'Simulation_SPICE', name: 'VDC' },
  { lib: 'power', name: 'GND' },
  { lib: '74xx', name: '74LS08' },
  { lib: '74xx', name: '74LS32' },
  { lib: '74xx', name: '74LS04' },
  { lib: '74xx', name: '74LS00' },
  { lib: '74xx', name: '74LS02' },
  { lib: '74xx', name: '74LS86' },
  { lib: 'Timer', name: 'NE555P' },
  // LM358: op-amp A + supply pins, with op-amp B drawn below (all 8 pins).
  { lib: 'Amplifier_Operational', name: 'LM358', parts: [{ unit: 1 }, { unit: 3 }, { unit: 2, dy: -15.24 }], hideNamesOfPins: ['4', '8'] },
  { lib: 'Regulator_Linear', name: 'LM7805_TO220' },
  { lib: 'power', name: 'VCC' },
  ...[
    'R_Potentiometer', 'R_Photo', 'Thermistor_NTC', 'C_Polarized', 'Fuse', 'Crystal', 'D_Zener', 'D_Schottky',
    'D_Photo', 'Q_NMOS_GDS', 'Q_PMOS_GDS', 'Buzzer', 'Speaker', 'Microphone', 'Lamp', 'Antenna',
    'Transformer_1P_1S',
  ].map((name) => ({ lib: 'Device', name })),
  ...['SW_SPST', 'SW_Push', 'SW_SPDT', 'SW_DIP_x04'].map((name) => ({ lib: 'Switch', name })),
  ...['Motor_DC', 'Motor_Servo', 'Stepper_Motor_bipolar'].map((name) => ({ lib: 'Motor', name })),
  { lib: 'Relay', name: 'SANYOU_SRD_Form_C' },
  ...['WC1602A', 'SM420561N', 'D168K'].map((name) => ({ lib: 'Display_Character', name })),
  { lib: 'MCU_Module', name: 'Arduino_UNO_R3' },
  { lib: 'MCU_Module', name: 'Arduino_Nano_v3.x' },
  { lib: 'RF_Module', name: 'ESP32-WROOM-32' },
  { lib: 'RF_Module', name: 'ESP-12E' },
  { lib: 'Sensor', name: 'DHT11' },
  { lib: 'Sensor_Temperature', name: 'LM35-LP' },
  { lib: 'Sensor_Temperature', name: 'DS18B20' },
  { lib: 'Driver_Motor', name: 'L293D' },
  { lib: 'Transistor_Array', name: 'ULN2003A' },
  { lib: '4xxx', name: '4017' },
  { lib: '74xx', name: '74HC595' },
  { lib: 'Amplifier_Operational', name: 'LM741' },
  { lib: 'Comparator', name: 'LM393', parts: [{ unit: 1 }, { unit: 3 }, { unit: 2, dy: -15.24 }], hideNamesOfPins: ['4', '8'] },
  { lib: 'Regulator_Linear', name: 'LM317_TO-220' },
  { lib: 'Regulator_Linear', name: 'LM7812_TO220' },
  { lib: 'Isolator', name: 'PC817' },
  { lib: 'MCU_Microchip_ATmega', name: 'ATmega328P-P' },
  ...['Conn_01x02', 'Conn_01x04', 'Conn_01x08'].map((name) => ({ lib: 'Connector_Generic', name })),
];

/** Minimal S-expression parser: lists become arrays, atoms and strings become strings. */
function parseSExpr(text) {
  const tokens = text.match(/\(|\)|"(?:\\.|[^"\\])*"|[^\s()"]+/g);
  const root = [];
  const stack = [root];
  for (const token of tokens) {
    if (token === '(') {
      const list = [];
      stack[stack.length - 1].push(list);
      stack.push(list);
    } else if (token === ')') {
      stack.pop();
    } else {
      stack[stack.length - 1].push(token.startsWith('"') ? token.slice(1, -1).replace(/\\(.)/g, '$1') : token);
    }
  }
  return root[0];
}

const all = (node, tag) => node.filter((c) => Array.isArray(c) && c[0] === tag);
const one = (node, tag) => all(node, tag)[0];
const round = (v) => Math.round(v * 100) / 100 || 0;

/** KiCad mm (y up) to canvas px (y down). */
const toPx = (x, y, dy = 0) => [round(Number(x) * SCALE), round(-(Number(y) + dy) * SCALE)];
const point = (node, dy) => toPx(node[1], node[2], dy);

function arcPath([x1, y1], [xm, ym], [x2, y2]) {
  const d = 2 * (x1 * (ym - y2) + xm * (y2 - y1) + x2 * (y1 - ym));
  if (Math.abs(d) < 1e-6) return `M ${x1} ${y1} L ${x2} ${y2}`;
  const sq = (x, y) => x * x + y * y;
  const cx = (sq(x1, y1) * (ym - y2) + sq(xm, ym) * (y2 - y1) + sq(x2, y2) * (y1 - ym)) / d;
  const cy = (sq(x1, y1) * (x2 - xm) + sq(xm, ym) * (x1 - x2) + sq(x2, y2) * (xm - x1)) / d;
  const r = round(Math.hypot(x1 - cx, y1 - cy));
  const angle = (x, y) => Math.atan2(y - cy, x - cx);
  const turn = (from, to) => (to - from + 4 * Math.PI) % (2 * Math.PI);
  const a1 = angle(x1, y1);
  // Sweep in the positive direction if that way passes through the mid point.
  const sweep = turn(a1, angle(xm, ym)) < turn(a1, angle(x2, y2)) ? 1 : 0;
  const span = sweep ? turn(a1, angle(x2, y2)) : turn(angle(x2, y2), a1);
  const large = span > Math.PI ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} ${sweep} ${x2} ${y2}`;
}

function convertGraphic(item, dy) {
  const fill = item && one(item, 'fill') ? one(one(item, 'fill'), 'type')[1] : 'none';
  switch (item[0]) {
    case 'rectangle': {
      const [x1, y1] = point(one(item, 'start'), dy);
      const [x2, y2] = point(one(item, 'end'), dy);
      return { d: `M ${x1} ${y1} L ${x2} ${y1} L ${x2} ${y2} L ${x1} ${y2} Z`, fill };
    }
    case 'polyline': {
      const pts = all(one(item, 'pts'), 'xy').map((p) => point(p, dy));
      return { d: pts.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' '), fill };
    }
    case 'circle': {
      const [cx, cy] = point(one(item, 'center'), dy);
      const r = round(Number(one(item, 'radius')[1]) * SCALE);
      return { d: `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`, fill };
    }
    case 'arc':
      return { d: arcPath(point(one(item, 'start'), dy), point(one(item, 'mid'), dy), point(one(item, 'end'), dy)), fill };
    default:
      return null;
  }
}

function convertPin(pin, dy) {
  const at = one(pin, 'at');
  const [x, y] = point(at, dy);
  const radians = (Number(at[3] ?? 0) * Math.PI) / 180;
  const name = one(pin, 'name')[1];
  return {
    number: one(pin, 'number')[1],
    name: name === '~' ? '' : name,
    x,
    y,
    // Unit vector from the connection point towards the symbol body.
    dx: round(Math.cos(radians)),
    dy: round(-Math.sin(radians)),
    length: round(Number(one(pin, 'length')[1]) * SCALE),
    inverted: pin[2] === 'inverted',
  };
}

function convertSymbol(library, spec) {
  const symbols = new Map(all(library, 'symbol').map((s) => [s[1], s]));
  const symbol = symbols.get(spec.name);
  if (!symbol) throw new Error(`Symbol ${spec.lib}:${spec.name} not found`);

  // A derived symbol ("extends") takes its drawing and pins from the parent.
  let base = symbol;
  while (one(base, 'extends')) base = symbols.get(one(base, 'extends')[1]);

  const units = all(base, 'symbol').map((u) => {
    const [, unit, style] = u[1].match(/_(\d+)_(\d+)$/);
    return { unit: Number(unit), style: Number(style), node: u };
  });

  const graphics = [];
  const texts = [];
  const pins = [];
  for (const part of spec.parts ?? [{ unit: 1 }]) {
    const dy = part.dy ?? 0;
    // Unit 0 is shared by all units; style 2 is the De Morgan alternative.
    const selected = units.filter((u) => (u.unit === part.unit || (u.unit === 0 && part === (spec.parts?.[0] ?? part))) && u.style < 2);
    for (const { node } of selected) {
      for (const item of node.filter(Array.isArray)) {
        if (item[0] === 'pin') {
          if (!item.includes('hide') && !(one(item, 'hide')?.[1] === 'yes')) pins.push(convertPin(item, dy));
        } else if (item[0] === 'text') {
          const [x, y] = point(one(item, 'at'), dy);
          texts.push({ x, y, text: item[1] });
        } else {
          const graphic = convertGraphic(item, dy);
          if (graphic) graphics.push(graphic);
        }
      }
    }
  }
  if (!pins.length) throw new Error(`Symbol ${spec.lib}:${spec.name} has no pins`);
  pins.sort((a, b) => Number(a.number) - Number(b.number));
  // Names that would collide with other labels are kept in the data but not drawn.
  for (const pin of pins) if (spec.hideNamesOfPins?.includes(pin.number)) pin.hideName = true;

  const pinNames = one(base, 'pin_names');
  const hideNames = !!pinNames && (pinNames.includes('hide') || one(pinNames, 'hide')?.[1] === 'yes');
  return { graphics, texts, pins, showPinNames: !hideNames };
}

const localDir = process.argv[2];
const libraries = new Map();
async function loadLibrary(name) {
  if (!libraries.has(name)) {
    let text;
    if (localDir) {
      text = await readFile(join(localDir, `${name}.kicad_sym`), 'utf8');
    } else {
      const response = await fetch(`${BASE_URL}/${name}.kicad_sym`);
      if (!response.ok) throw new Error(`Download of ${name} failed: HTTP ${response.status}`);
      text = await response.text();
    }
    libraries.set(name, parseSExpr(text));
  }
  return libraries.get(name);
}

const output = {};
for (const spec of WANTED) {
  output[`${spec.lib}:${spec.name}`] = convertSymbol(await loadLibrary(spec.lib), spec);
}

const target = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'kicad', 'symbols.generated.json');
await mkdir(dirname(target), { recursive: true });
await writeFile(target, JSON.stringify(output, null, 1) + '\n');
for (const [id, s] of Object.entries(output)) {
  console.log(id.padEnd(36), 'pins:', s.pins.map((p) => `${p.number}${p.name ? `=${p.name}` : ''}@${p.x},${p.y}`).join('  '));
}
