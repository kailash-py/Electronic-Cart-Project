import type { KicadSymbol } from '../kicad/types';
import symbolData from '../kicad/symbols.generated.json';
import { netSymbol } from './netSymbols';

const SYMBOLS = symbolData as Record<string, KicadSymbol>;

export const CATEGORIES = [
  'Passives',
  'Semiconductors',
  'Power',
  'Switches & Relays',
  'Motors & Outputs',
  'Sensors',
  'Arduino & Modules',
  'Displays',
  'Logic Gates',
  'ICs',
  'Connectors',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface ComponentDef {
  type: string;
  name: string;
  category: Category | 'Net';
  /** Default value given to a newly placed part. */
  value: string;
  /** Reference designator prefix: R1, C1, U1... Empty for net items. */
  prefix: string;
  /** KiCad library symbol; empty for the built-in net symbols. */
  symbolId: string;
  /** Sample price in rupees. Undefined for drawing symbols that cannot be bought. */
  price?: number;
  /** Name shown in the cart when it differs from the library name. */
  cartName?: string;
  /** Gates inside one chip: several gate symbols share one physical part. */
  gatesPerChip?: number;
  keywords: string;
}

type Extra = Partial<Pick<ComponentDef, 'keywords' | 'cartName' | 'gatesPerChip'>>;

const def = (
  category: Category,
  type: string,
  name: string,
  value: string,
  prefix: string,
  symbolId: string,
  price: number | undefined,
  extra: Extra = {},
): ComponentDef => ({ category, type, name, value, prefix, symbolId, price, keywords: '', ...extra });

const gate = (type: string, name: string, chip: string, price: number, perChip: number, keywords: string) =>
  def('Logic Gates', type, `${name} Gate`, chip, 'U', `74xx:${chip}`, price, {
    cartName: `${name} Gate IC`,
    gatesPerChip: perChip,
    keywords,
  });

export const CATALOG: ComponentDef[] = [
  def('Passives', 'resistor', 'Resistor', '220 ohm', 'R', 'Device:R', 2, { keywords: 'res ohm' }),
  def('Passives', 'potentiometer', 'Potentiometer', '10 kohm', 'RV', 'Device:R_Potentiometer', 18, { keywords: 'pot variable resistor' }),
  def('Passives', 'ldr', 'LDR', 'GL5528', 'R', 'Device:R_Photo', 8, { keywords: 'light dependent resistor photoresistor' }),
  def('Passives', 'thermistor', 'Thermistor NTC', '10 kohm', 'TH', 'Device:Thermistor_NTC', 10, { keywords: 'temperature' }),
  def('Passives', 'capacitor', 'Capacitor', '100 nF', 'C', 'Device:C', 3, { keywords: 'cap ceramic farad' }),
  def('Passives', 'electrolytic', 'Electrolytic Capacitor', '100 uF', 'C', 'Device:C_Polarized', 5, { keywords: 'polarized cap' }),
  def('Passives', 'inductor', 'Inductor', '10 uH', 'L', 'Device:L', 12, { keywords: 'coil choke henry' }),
  def('Passives', 'crystal', 'Crystal', '16 MHz', 'Y', 'Device:Crystal', 12, { keywords: 'oscillator quartz' }),
  def('Passives', 'fuse', 'Fuse', '1 A', 'F', 'Device:Fuse', 6),
  def('Passives', 'transformer', 'Transformer', '230V to 12V', 'T', 'Device:Transformer_1P_1S', 220),

  def('Semiconductors', 'diode', 'Diode', '1N4007', 'D', 'Device:D', 3, { keywords: 'rectifier' }),
  def('Semiconductors', 'zener', 'Zener Diode', '5.1 V', 'D', 'Device:D_Zener', 4),
  def('Semiconductors', 'schottky', 'Schottky Diode', '1N5819', 'D', 'Device:D_Schottky', 5),
  def('Semiconductors', 'led', 'LED', 'Red', 'D', 'Device:LED', 3, { keywords: 'light emitting diode' }),
  def('Semiconductors', 'photodiode', 'Photodiode', 'BPW34', 'D', 'Device:D_Photo', 25, { keywords: 'light sensor' }),
  def('Semiconductors', 'npn', 'NPN Transistor', 'BC547', 'Q', 'Device:Q_NPN_BCE', 5, { keywords: 'bjt' }),
  def('Semiconductors', 'pnp', 'PNP Transistor', 'BC557', 'Q', 'Device:Q_PNP_BCE', 5, { keywords: 'bjt' }),
  def('Semiconductors', 'nmos', 'N-Channel MOSFET', 'IRFZ44N', 'Q', 'Device:Q_NMOS_GDS', 35, { keywords: 'fet' }),
  def('Semiconductors', 'pmos', 'P-Channel MOSFET', 'IRF9540N', 'Q', 'Device:Q_PMOS_GDS', 45, { keywords: 'fet' }),

  def('Power', 'battery', 'Battery', '9 V', 'BT', 'Device:Battery', 35, { cartName: '9 V Battery', keywords: 'cell supply' }),
  def('Power', 'vsource', 'Voltage Source', '5 V', 'V', 'Simulation_SPICE:VDC', 180, { cartName: '5 V Power Adapter', keywords: 'dc supply vdc' }),
  def('Power', 'vcc', 'VCC Flag', 'VCC', '', 'power:VCC', undefined, { keywords: 'supply net' }),
  def('Power', 'gnd', 'Ground (GND)', 'GND', '', 'power:GND', undefined, { keywords: 'earth 0v' }),
  def('Power', 'lm7805', '7805 Regulator', 'LM7805', 'U', 'Regulator_Linear:LM7805_TO220', 20, { keywords: 'voltage 5v' }),
  def('Power', 'lm7812', '7812 Regulator', 'LM7812', 'U', 'Regulator_Linear:LM7812_TO220', 22, { keywords: 'voltage 12v' }),
  def('Power', 'lm317', 'LM317 Regulator', 'LM317', 'U', 'Regulator_Linear:LM317_TO-220', 25, { keywords: 'adjustable voltage' }),

  def('Switches & Relays', 'switch', 'Toggle Switch', 'SPST', 'SW', 'Switch:SW_SPST', 15),
  def('Switches & Relays', 'pushbutton', 'Push Button', '6x6 mm', 'SW', 'Switch:SW_Push', 4, { keywords: 'tactile switch' }),
  def('Switches & Relays', 'spdt', 'SPDT Switch', 'SPDT', 'SW', 'Switch:SW_SPDT', 18, { keywords: 'changeover' }),
  def('Switches & Relays', 'dipswitch', 'DIP Switch 4-way', '4 pos', 'SW', 'Switch:SW_DIP_x04', 20),
  def('Switches & Relays', 'relay', 'Relay', '5 V SPDT', 'K', 'Relay:SANYOU_SRD_Form_C', 40),
  def('Switches & Relays', 'optocoupler', 'Optocoupler', 'PC817', 'U', 'Isolator:PC817', 12, { keywords: 'isolator' }),

  def('Motors & Outputs', 'dcmotor', 'DC Motor', '6 V', 'M', 'Motor:Motor_DC', 60, { keywords: 'bo gear' }),
  def('Motors & Outputs', 'servo', 'Servo Motor', 'SG90', 'M', 'Motor:Motor_Servo', 120),
  def('Motors & Outputs', 'stepper', 'Stepper Motor', '28BYJ-48', 'M', 'Motor:Stepper_Motor_bipolar', 110),
  def('Motors & Outputs', 'buzzer', 'Buzzer', '5 V', 'BZ', 'Device:Buzzer', 15, { keywords: 'alarm' }),
  def('Motors & Outputs', 'speaker', 'Speaker', '8 ohm', 'LS', 'Device:Speaker', 45),
  def('Motors & Outputs', 'lamp', 'Lamp', '12 V', 'LA', 'Device:Lamp', 20, { keywords: 'bulb' }),

  def('Sensors', 'dht11', 'DHT11 Sensor', 'DHT11', 'U', 'Sensor:DHT11', 90, { keywords: 'temperature humidity' }),
  def('Sensors', 'lm35', 'LM35 Sensor', 'LM35', 'U', 'Sensor_Temperature:LM35-LP', 75, { keywords: 'temperature' }),
  def('Sensors', 'ds18b20', 'DS18B20 Sensor', 'DS18B20', 'U', 'Sensor_Temperature:DS18B20', 85, { keywords: 'temperature onewire' }),
  def('Sensors', 'mic', 'Microphone', 'Electret', 'MK', 'Device:Microphone', 20, { keywords: 'sound sensor' }),
  def('Sensors', 'antenna', 'Antenna', '2.4 GHz', 'AE', 'Device:Antenna', 30),

  def('Arduino & Modules', 'uno', 'Arduino UNO R3', 'UNO R3', 'A', 'MCU_Module:Arduino_UNO_R3', 550, { keywords: 'microcontroller board' }),
  def('Arduino & Modules', 'nano', 'Arduino Nano', 'Nano v3', 'A', 'MCU_Module:Arduino_Nano_v3.x', 280, { keywords: 'microcontroller board' }),
  def('Arduino & Modules', 'esp32', 'ESP32 Module', 'WROOM-32', 'U', 'RF_Module:ESP32-WROOM-32', 320, { keywords: 'wifi bluetooth iot' }),
  def('Arduino & Modules', 'esp8266', 'ESP8266 Module', 'ESP-12E', 'U', 'RF_Module:ESP-12E', 150, { keywords: 'wifi iot' }),
  def('Arduino & Modules', 'atmega328', 'ATmega328P', 'ATmega328P-PU', 'U', 'MCU_Microchip_ATmega:ATmega328P-P', 210, { keywords: 'microcontroller avr' }),

  def('Displays', 'lcd1602', '16x2 LCD', 'WC1602A', 'DS', 'Display_Character:WC1602A', 140, { keywords: 'display character' }),
  def('Displays', 'sevenseg', '7-Segment Display', '1 digit', 'DS', 'Display_Character:D168K', 18, { keywords: 'seven segment' }),
  def('Displays', 'sevenseg4', '4-Digit 7-Segment', '4 digit', 'DS', 'Display_Character:SM420561N', 65, { keywords: 'seven segment' }),

  gate('and', 'AND', '74LS08', 28, 4, '7408'),
  gate('or', 'OR', '74LS32', 28, 4, '7432'),
  gate('not', 'NOT', '74LS04', 26, 6, '7404 inverter'),
  gate('nand', 'NAND', '74LS00', 25, 4, '7400'),
  gate('nor', 'NOR', '74LS02', 27, 4, '7402'),
  gate('xor', 'XOR', '74LS86', 30, 4, '7486'),

  def('ICs', 'ne555', '555 Timer', 'NE555P', 'U', 'Timer:NE555P', 12, { keywords: 'ne555 oscillator' }),
  def('ICs', 'lm358', 'LM358 Dual Op-Amp', 'LM358', 'U', 'Amplifier_Operational:LM358', 15, { keywords: 'opamp amplifier' }),
  def('ICs', 'lm741', 'LM741 Op-Amp', 'LM741', 'U', 'Amplifier_Operational:LM741', 18, { keywords: 'opamp amplifier 741' }),
  def('ICs', 'lm393', 'LM393 Comparator', 'LM393', 'U', 'Comparator:LM393', 15),
  def('ICs', 'cd4017', 'CD4017 Counter', 'CD4017', 'U', '4xxx:4017', 22, { keywords: 'decade' }),
  def('ICs', 'hc595', '74HC595 Shift Register', '74HC595', 'U', '74xx:74HC595', 20),
  def('ICs', 'l293d', 'L293D Motor Driver', 'L293D', 'U', 'Driver_Motor:L293D', 95, { keywords: 'h bridge' }),
  def('ICs', 'uln2003', 'ULN2003A Driver', 'ULN2003A', 'U', 'Transistor_Array:ULN2003A', 25, { keywords: 'darlington array' }),

  def('Connectors', 'header2', '2-Pin Header', '1x2', 'J', 'Connector_Generic:Conn_01x02', 4, { keywords: 'connector terminal' }),
  def('Connectors', 'header4', '4-Pin Header', '1x4', 'J', 'Connector_Generic:Conn_01x04', 6, { keywords: 'connector' }),
  def('Connectors', 'header8', '8-Pin Header', '1x8', 'J', 'Connector_Generic:Conn_01x08', 10, { keywords: 'connector' }),
];

/** Items placed with the wiring tools rather than dragged from the library. */
const NET_ITEMS: ComponentDef[] = [
  ['junction', 'Junction', ''],
  ['netlabel', 'Net Label', 'NET1'],
  ['netport', 'Net Port', 'PORT1'],
  ['noconnect', 'No Connect', ''],
  ['busentry', 'Bus Entry', ''],
  ['text', 'Text Note', 'Note'],
  ['agnd', 'Analog Ground', 'AGND'],
  ['earth', 'Earth Ground', 'EARTH'],
  ['probe', 'Voltage Probe', 'PR1'],
].map(([type, name, value]) => ({ type, name, value, category: 'Net', prefix: '', symbolId: '', keywords: '' }));

const BY_TYPE = new Map([...CATALOG, ...NET_ITEMS].map((d) => [d.type, d]));

export function getDef(type: string): ComponentDef {
  const found = BY_TYPE.get(type);
  if (!found) throw new Error(`Unknown component type: ${type}`);
  return found;
}

export const isComponentType = (type: string) => BY_TYPE.has(type);

/** Labels, ports and notes change size with their text, so pass the value when there is one. */
export function getSymbol(type: string, value?: string): KicadSymbol {
  const found = getDef(type);
  return found.symbolId ? SYMBOLS[found.symbolId] : netSymbol(type, value ?? found.value);
}

export function searchCatalog(query: string): ComponentDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return CATALOG;
  return CATALOG.filter((d) => `${d.name} ${d.value} ${d.category} ${d.keywords}`.toLowerCase().includes(q));
}
