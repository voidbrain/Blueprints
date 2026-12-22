// Invented data only: toy parts with pad names any flight controller, ESC or GPS prints (F-005-T07).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { wireKind } from '../src/drawing.ts';
import { handleMessage } from '../src/mcp.ts';
import { parseWiring } from '../src/schemas.ts';

const kindOf = (a: string, b: string): string => {
  const end = (text: string) => {
    const [part, label] = text.split(' ', 2) as [string, string];
    return { part, label };
  };
  return wireKind(end(a), end(b));
};

test('a wire’s kind is read when the names of both ends say the same', () => {
  for (const [a, b, kind] of [
    ['fc 5V', 'gps VCC', 'plus'],
    ['esc +', 'connector VBAT', 'plus'],
    ['fc gnd', 'gps GND', 'ground'],
    ['connector GND', 'esc -', 'ground'],
    ['fc TX2', 'gps RX', 'signal'],
    ['fc R4', 'gps TX', 'signal'],
    ['buzzer BZ-', 'fc BUZ', 'signal'],
    ['motor-3 A', 'esc M3C', 'motor'],
    ['esc M1B', 'motor B', 'motor'],
  ] as const) {
    assert.equal(kindOf(a, b), kind, `${a} to ${b}`);
    assert.equal(kindOf(b, a), kind, `${b} to ${a}`);
  }
});

test('a short name with several meanings is read only when the other end is certain', () => {
  assert.equal(kindOf('fc BAT', 'esc V'), 'plus');
  assert.equal(kindOf('camera V', 'fc V'), 'unsure');
  assert.equal(kindOf('fc GND', 'gps G'), 'ground');
  assert.equal(kindOf('fc CUR', 'esc C'), 'signal');
  assert.equal(kindOf('fc SDA', 'gps DA'), 'signal');
  assert.equal(kindOf('fc M2', 'esc 2'), 'signal');
  assert.equal(kindOf('gps T', 'fc R'), 'unsure');
  assert.equal(kindOf('esc M2', 'servo 2'), 'unsure');
});

test('ends that disagree, or a name nobody knows, are not sure', () => {
  assert.equal(kindOf('fc 5V', 'gps GND'), 'unsure');
  assert.equal(kindOf('fc GND', 'motor A'), 'unsure');
  assert.equal(kindOf('fc 5V', 'gps BOOT'), 'unsure');
  assert.equal(kindOf('fc BOOT', 'gps BOOT'), 'unsure');
});

const WIRING = {
  schema: 1,
  parts: [
    { id: 'fc', name: 'Toy FC', pads: ['5V', 'GND', 'BOOT'].map((label) => ({ id: label.toLowerCase(), label })) },
    { id: 'gps', name: 'Toy GPS', pads: ['VCC', 'GND', 'PPS'].map((label) => ({ id: label.toLowerCase(), label })) },
  ],
  wires: [
    { from: 'fc.5v', to: 'gps.vcc' },
    { from: 'fc.gnd', to: 'gps.gnd' },
    { from: 'fc.boot', to: 'gps.pps', kind: 'signal' },
  ],
};
const LAYOUT = {
  schema: 1,
  positions: [
    { id: 'm1', x: -80, y: 80 },
    { id: 'm2', x: 80, y: 80 },
    { id: 'm3', x: -80, y: -80 },
    { id: 'm4', x: 80, y: -80 },
  ],
  stacks: [],
};

test('wiring.json takes an optional kind on a wire, one of the four that can be known', () => {
  assert.equal(parseWiring(WIRING).ok, true);
  const wires = [{ from: 'fc.5v', to: 'gps.vcc', kind: 'unsure' }];
  const result = parseWiring({ ...WIRING, wires });
  assert.deepEqual(result.ok ? [] : result.problems, ['wires[0].kind: must be "plus", "ground", "signal" or "motor"']);
});

async function drawing(files: Record<string, unknown>, args: unknown) {
  const root = mkdtempSync(join(tmpdir(), 'blueprints-drawing-'));
  try {
    const all = { ...files, '../blueprint.json': { schema: 1, id: 'toy-quad', name: 'Toy quad' } };
    const folder = join(root, 'blueprints/toy-quad/v1.0');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'version.json'), JSON.stringify({ schema: 1, id: '1.0', status: 'draft' }));
    for (const [name, value] of Object.entries(all)) writeFileSync(join(folder, name), JSON.stringify(value));
    const params = { name: 'blueprint_drawing', arguments: args };
    const line = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params });
    const reply = await handleMessage(root, '/files', line);
    return reply?.result as { isError?: boolean; structuredContent: unknown; content: { text: string }[] };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('blueprint_drawing returns the wiring, each wire with its kind (a stored one wins), and the layout', async () => {
  const files = { 'wiring.json': WIRING, 'layout.json': LAYOUT };
  const out = await drawing(files, { blueprint: 'toy-quad' });
  assert.deepEqual(out.structuredContent, {
    blueprint: 'toy-quad',
    version: '1.0',
    wiring: {
      ...WIRING,
      wires: [
        { ...WIRING.wires[0], kind: 'plus' },
        { ...WIRING.wires[1], kind: 'ground' },
        { ...WIRING.wires[2], kind: 'signal' },
      ],
    },
    layout: LAYOUT,
  });
});

test('blueprint_drawing warns of plus joined to ground, also when a kind is stored', async () => {
  const wires = [
    { from: 'fc.5v', to: 'gps.gnd' },
    { from: 'gps.vcc', to: 'fc.gnd', kind: 'plus' },
    { from: 'fc.5v', to: 'gps.vcc' },
    { from: 'fc.gnd', to: 'gps.pps' },
    { from: 'fc.5v', to: 'esc.g' },
    { from: 'esc.v', to: 'fc.gnd' },
    { from: 'battery-1.minus', to: 'battery-2.plus' },
  ];
  const battery = (id: string) => ({
    id,
    name: 'Toy battery',
    pads: [
      { id: 'plus', label: '+' },
      { id: 'minus', label: '-' },
    ],
  });
  const esc = { id: 'esc', name: 'Toy ESC', pads: ['V', 'G'].map((label) => ({ id: label.toLowerCase(), label })) };
  const wiring = { ...WIRING, parts: [...WIRING.parts, esc, battery('battery-1'), battery('battery-2')], wires };
  const out = await drawing({ 'wiring.json': wiring }, { blueprint: 'toy-quad' });
  assert.deepEqual((out.structuredContent as { wiring: { wires: unknown } }).wiring.wires, [
    { ...wires[0], kind: 'unsure', plusToGround: 'certain' },
    { ...wires[1], kind: 'plus', plusToGround: 'certain' },
    { ...wires[2], kind: 'plus' },
    { ...wires[3], kind: 'unsure' },
    { ...wires[4], kind: 'unsure', plusToGround: 'possible' },
    { ...wires[5], kind: 'unsure', plusToGround: 'possible' },
    { ...wires[6], kind: 'unsure', plusToGround: 'possible' },
  ]);
});

test('blueprint_drawing: a version without a layout gives the wiring alone; without a wiring it is an error', async () => {
  const wiringOnly = (await drawing({ 'wiring.json': WIRING }, { blueprint: 'toy-quad' })).structuredContent;
  assert.deepEqual(Object.keys(wiringOnly as object), ['blueprint', 'version', 'wiring']);
  const none = await drawing({}, { blueprint: 'toy-quad' });
  assert.equal(none.isError, true);
  assert.equal(none.content[0]!.text, 'toy-quad 1.0 has no wiring.json');
  assert.match((await drawing({}, {})).content[0]!.text, /^blueprint: required/);
});

// Every name the rules call certain, by kind: a new certain name joins this list.
const CERTAIN: Record<string, string[]> = {
  plus: ['+', 'B+', 'V+', '5V', '+5V', '3.3V', '3V3', 'BAT', 'BAT+', 'VBAT', 'VCC', 'VDD'],
  ground: ['-', 'B-', 'GND', 'GND2', 'GROUND', '0V'],
  signal: [
    ...['RX', 'TX', 'RX1', 'TX1', 'R4', 'T4', 'SDA', 'SCL', 'CUR', 'CURR', 'CURRENT', 'TLM', 'TELEM', 'SBUS'],
    ...['BZ-', 'BUZ', 'BUZ-', 'BUZZ', 'BUZZ-', 'LED', 'RSSI', 'VID', 'VIDEO', 'SIG', 'SIG1'],
  ],
  motor: ['M1A', 'M2B', 'M4C'],
};
const SHORT = ['V', 'VIN', 'U', 'W', 'G', 'DA', 'CL', 'R', 'T', 'A', 'B', 'C', '1', 'M1', 'S1'];

test('no guess: two certain names of different kinds are never settled, whichever end comes first', () => {
  const names = Object.entries(CERTAIN).flatMap(([kind, labels]) => labels.map((label) => ({ kind, label })));
  for (const a of names) {
    for (const b of names) {
      const expected = a.kind === b.kind ? a.kind : 'unsure';
      assert.equal(kindOf(`esc ${a.label}`, `gps ${b.label}`), expected, `${a.label} to ${b.label}`);
    }
  }
});

test('no guess: short names alone, and a certain name beside an unknown one, stay unsure', () => {
  for (const a of SHORT) for (const b of SHORT) assert.equal(kindOf(`esc ${a}`, `gps ${b}`), 'unsure', `${a} to ${b}`);
  for (const label of Object.values(CERTAIN).flat()) {
    assert.equal(kindOf(`esc ${label}`, 'gps J9'), 'unsure', label);
    assert.equal(kindOf('gps J9', `esc ${label}`), 'unsure', label);
  }
});

test('no guess: a short name never takes a kind it cannot mean', () => {
  assert.equal(kindOf('esc V', 'gps GND'), 'unsure');
  assert.equal(kindOf('esc G', 'gps 5V'), 'unsure');
  assert.equal(kindOf('esc C', 'gps 5V'), 'unsure');
  assert.equal(kindOf('esc T', 'gps GND'), 'unsure');
});

test('no guess: a motor’s pad is a phase only by a phase’s name', () => {
  assert.equal(kindOf('motor-1 GND', 'esc M1A'), 'unsure');
  assert.equal(kindOf('motor-1 GND', 'esc GND'), 'ground');
  assert.equal(kindOf('motor-1 J9', 'esc M1A'), 'unsure');
  assert.equal(kindOf('motor-1 2', 'esc A'), 'motor');
});

// The review's cases (2026-12-22), each a kind the rules once guessed or a name they read wrong.
test('no guess: names that boards print with a second meaning', () => {
  for (const [a, b, kind] of [
    ['psu 0V', 'fc 0V', 'ground'],
    ['esc V', 'psu 0V', 'unsure'],
    ['psu 0.0V', 'fc 5V', 'unsure'],
    ['fc 10V', 'vtx VCC', 'plus'],
    ['buzzer -', 'fc B-', 'unsure'],
    ['buzzer GND', 'fc B-', 'unsure'],
    ['connector B-', 'esc -', 'ground'],
    ['buzzer -', 'fc BZ-', 'unsure'],
    ['camera V', 'fc VIN', 'unsure'],
    ['fc 9V', 'camera VIN', 'plus'],
    ['camera VID', 'fc VIN', 'signal'],
    ['motor-1 V', 'esc V', 'motor'],
    ['fc M1', 'esc SIG1', 'signal'],
    ['flight-controller M1', 'esc M1', 'signal'],
    ['aio M1', 'esc M1', 'signal'],
    ['aio M1', 'motor-1 A', 'unsure'],
  ] as const) {
    assert.equal(kindOf(a, b), kind, `${a} to ${b}`);
    assert.equal(kindOf(b, a), kind, `${b} to ${a}`);
  }
});

test('plus to ground between two different batteries is a possible series joint; on one battery it is a short circuit', async () => {
  const joined = async (one: string, two: string) => {
    const pads = [
      { id: 'plus', label: '+' },
      { id: 'minus', label: '-' },
    ];
    const parts = [...new Set([one, two])].map((id) => ({ id, name: 'Toy part', pads }));
    const wires = [{ from: `${one}.minus`, to: `${two}.plus` }];
    const out = await drawing({ 'wiring.json': { schema: 1, parts, wires } }, { blueprint: 'toy-quad' });
    return (out.structuredContent as { wiring: { wires: { plusToGround?: string }[] } }).wiring.wires[0]!.plusToGround;
  };
  for (const [one, two] of [
    ['battery-1', 'battery-2'],
    ['battery-a', 'battery-b'],
    ['lipo-1', 'lipo-2'],
    ['pack-1', 'pack-2'],
    ['cell-3', 'cell-4'],
    ['battery-pack-1', 'battery-pack-2'],
    ['battery', 'lipo'],
  ] as const) {
    assert.equal(await joined(one, two), 'possible', `${one} to ${two}`);
    assert.equal(await joined(one, one), 'certain', `${one} to itself`);
  }
  assert.equal(await joined('battery', 'esc'), 'certain');
  assert.equal(await joined('battery-connector', 'battery'), 'certain');
});
