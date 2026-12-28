/** Common values and packages offered as suggestions; anything else can still be typed. */

export const VALUE_OPTIONS: Record<string, string[]> = {
  resistor: ['10 ohm', '100 ohm', '220 ohm', '330 ohm', '470 ohm', '1 kohm', '2.2 kohm', '4.7 kohm', '10 kohm', '47 kohm', '100 kohm', '1 Mohm'],
  potentiometer: ['1 kohm', '10 kohm', '50 kohm', '100 kohm', '500 kohm'],
  capacitor: ['10 pF', '22 pF', '100 pF', '1 nF', '10 nF', '100 nF', '1 uF'],
  electrolytic: ['1 uF', '10 uF', '47 uF', '100 uF', '220 uF', '470 uF', '1000 uF'],
  inductor: ['1 uH', '10 uH', '100 uH', '1 mH', '10 mH'],
  led: ['Red', 'Green', 'Yellow', 'Blue', 'White', 'IR'],
  crystal: ['32.768 kHz', '8 MHz', '12 MHz', '16 MHz'],
  diode: ['1N4007', '1N4148', '1N5408'],
  zener: ['3.3 V', '5.1 V', '9.1 V', '12 V'],
  npn: ['BC547', '2N2222', '2N3904', 'TIP31C'],
  pnp: ['BC557', '2N2907', '2N3906', 'TIP32C'],
  battery: ['1.5 V', '3.7 V', '9 V', '12 V'],
};

const BY_PREFIX: Record<string, string[]> = {
  R: ['Axial 0.25 W', 'Axial 0.5 W', '0603', '0805', '1206'],
  C: ['Disc ceramic', 'Radial D5 mm', '0603', '0805', '1206'],
  D: ['DO-41', 'DO-35', '3 mm', '5 mm', 'SMA'],
  Q: ['TO-92', 'TO-220', 'SOT-23'],
  U: ['DIP-8', 'DIP-14', 'DIP-16', 'DIP-28', 'SOIC-8', 'SOIC-14', 'TO-220'],
  J: ['2.54 mm pitch', 'Screw terminal 5.08 mm'],
};

export const footprintOptions = (prefix: string) => BY_PREFIX[prefix] ?? ['Through hole', 'SMD', 'Module'];
