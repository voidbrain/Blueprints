// Invented data only: a made-up two-board "toy quad" page with the same structure as a saved
// DIYFPV builder page (Next.js rows in a `self.__next_f.push` script), nothing from a real build.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { importDiyfpv, motorLayout } from '../src/diyfpv.ts';
import { parseLayout, parseWiring } from '../src/schemas.ts';

const pad = (id: string, label: string, x = 1) => ({ id, side: 'front', x, y: 1, w: 2, h: 2, shape: 'rect', label });
// The toy board's connector lists its pads out of order (p1, p2) though p2 is drawn left of p1.
const board = {
  id: 'toy-board',
  name: 'Toy board A',
  category: 'fc',
  pads: [{ ...pad('p1', 'VBAT', 5), wireColor: 'red', awg: 20 }, pad('p2', 'M1', 2)],
  ribbons: [
    { id: '9fa1', side: 'front', style: 'toy-plug', fn: 'generic', x: 0, y: 0, w: 9, h: 2, padIds: ['p1', 'p2'] },
  ],
};
const motor = { id: 'toy-motor', name: 'Toy motor', category: 'motor', pads: [pad('a', 'A'), pad('b', 'B')] };

type End = [string, string];
function page(
  wires: [End, End][],
  placements: unknown[] = ['u1:toy-board', 'u2:toy-motor', 'u3:toy-motor'],
  pushes = 1,
): string {
  const doc = {
    schemaVersion: 1,
    placements: placements.map((p) => {
      if (typeof p !== 'string') return p;
      const [id, partId] = p.split(':');
      return { id, partId, x: 0, y: 0, rotation: 0, side: 'front' };
    }),
    wires: wires.map(([from, to], i) => ({
      id: `w${i}`,
      from: { placementId: from[0], padId: from[1] },
      to: { placementId: to[0], padId: to[1] },
      waypoints: [],
    })),
  };
  // One part definition in a row of its own, the other inline in the query state, as on the page.
  const rows = [
    '0:["$","div",null,{}]',
    '1a:T12,not a JSON row',
    `1d:${JSON.stringify(board)}`,
    `1b:["$","main",null,{"viewerState":{"queries":[{"state":{"data":{"title":"Toy","doc":${JSON.stringify(doc)}}}},{"state":{"data":"$1d"}},{"state":{"data":${JSON.stringify(motor)}}}]}}]`,
  ];
  // With two pushes the stream is cut in the middle of the build's row, as Next.js may cut it.
  const stream = rows.join('\n') + '\n';
  const cut = pushes === 1 ? stream.length : stream.indexOf('"doc"');
  const scripts = [stream.slice(0, cut), stream.slice(cut)]
    .filter((chunk) => chunk !== '')
    .map((chunk) => `<script>self.__next_f.push(${JSON.stringify([1, chunk])})</script>`);
  return `<!DOCTYPE html><html><body><script>self.__next_f.push([0])</script>${scripts.join('')}</body></html>`;
}

test('imports parts, pads and wires into a valid wiring.json', () => {
  const { wiring, skipped } = importDiyfpv(
    page([
      [
        ['u1', 'p2'],
        ['u2', 'a'],
      ],
      [
        ['u1', 'p1'],
        ['u3', 'b'],
      ],
    ]),
  );
  assert.deepEqual(skipped, []);
  assert.deepEqual(
    wiring.parts.map((part) => [part.id, part.name, part.pads.length]),
    [
      ['fc', 'Toy board A', 2],
      ['motor-1', 'Toy motor', 2],
      ['motor-2', 'Toy motor', 2],
    ],
  );
  // F-026-T01 keeps the diagram: side, position, wire colour and gauge (requirement changed 2026-12-21).
  assert.deepEqual(wiring.parts[0]!.pads, [
    { id: 'p1', label: 'VBAT', side: 'front', x: 5, y: 1, wireColor: 'red', awg: 20 },
    { id: 'p2', label: 'M1', side: 'front', x: 2, y: 1 },
  ]);
  assert.deepEqual(wiring.wires, [
    { from: 'fc.p2', to: 'motor-1.a' },
    { from: 'fc.p1', to: 'motor-2.b' },
  ]);
  assert.equal(parseWiring(wiring).ok, true);
});

test('a wire to a pad the part does not have is skipped and named', () => {
  const { wiring, skipped } = importDiyfpv(
    page([
      [
        ['u1', 'p1'],
        ['u2', 'gone'],
      ],
      [
        ['u1', 'p2'],
        ['u2', 'a'],
      ],
    ]),
  );
  assert.deepEqual(skipped, ['wire 1: unknown pad motor-1.gone']);
  assert.equal(wiring.wires.length, 1);
  assert.equal(parseWiring(wiring).ok, true);
});

test('a page without a build, or with a placement of an unknown part, is refused', () => {
  assert.throws(() => importDiyfpv('<html><body>saved too early</body></html>'), /no DIYFPV build/);
  assert.throws(() => importDiyfpv(page([], ['u1:toy-board', 'u9:no-such-part'])), /no part definition no-such-part/);
});

test('motorLayout puts m1 to m4 in Betaflight order around the frame centre', () => {
  const layout = motorLayout(80, 90);
  assert.deepEqual(
    layout.positions.map((p) => [p.id, p.x, p.y]),
    [
      ['m1', -80, 90],
      ['m2', 80, 90],
      ['m3', -80, -90],
      ['m4', 80, -90],
    ],
  );
  assert.equal(parseLayout(layout).ok, true);
});

test('the command writes wiring.json and layout.json that the validator accepts, and refuses bad offsets', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blueprints-diyfpv-'));
  try {
    const file = join(dir, 'page.html');
    writeFileSync(
      file,
      page([
        [
          ['u1', 'p2'],
          ['u2', 'a'],
        ],
      ]),
    );
    const out = join(dir, 'v1');
    const ok = spawnSync(process.execPath, ['src/diyfpv-cli.ts', file, out, '--motors', '80,90'], { encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /3 parts, 6 pads, 1 wires \(0 skipped\); layout\.json: m1 to m4/);
    assert.equal(parseWiring(JSON.parse(readFileSync(join(out, 'wiring.json'), 'utf8'))).ok, true);
    assert.equal(parseLayout(JSON.parse(readFileSync(join(out, 'layout.json'), 'utf8'))).ok, true);

    const bad = spawnSync(process.execPath, ['src/diyfpv-cli.ts', file, join(dir, 'v2'), '--motors', '-80,90'], {
      encoding: 'utf8',
    });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /layout\.json: positions\[0\]: m1 is rear right/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a connector keeps its pads left to right as the side is drawn', () => {
  const { wiring } = importDiyfpv(page([]));
  assert.deepEqual(wiring.parts[0]!.connectors, [
    { id: 'connector-1', kind: 'toy-plug', side: 'front', pads: ['p2', 'p1'] },
  ]);
  assert.equal(wiring.parts[1]!.connectors, undefined);
  assert.equal(parseWiring(wiring).ok, true);
});

test('a row cut across two pushes is still read', () => {
  const page2 = page(
    [
      [
        ['u1', 'p2'],
        ['u2', 'a'],
      ],
    ],
    undefined,
    2,
  );
  assert.equal((page2.match(/__next_f\.push\(\[1,/g) ?? []).length, 2);
  assert.deepEqual(importDiyfpv(page2).wiring.wires, [{ from: 'fc.p2', to: 'motor-1.a' }]);
});

test('a wire to an unknown placement, or with an end missing, is skipped and named', () => {
  // The page's rows are escaped JSON inside the script, so the `to` end is cut out in that form.
  const html = page([
    [
      ['u9', 'p1'],
      ['u2', 'a'],
    ],
  ]).replace('\\"to\\":{\\"placementId\\":\\"u2\\",\\"padId\\":\\"a\\"},', '');
  const { wiring, skipped } = importDiyfpv(html);
  assert.deepEqual(skipped, ['wire 1: unknown placement u9, an end without placementId and padId']);
  assert.deepEqual(wiring.wires, []);
});

test('a placement that is not an object is refused with its number', () => {
  assert.throws(() => importDiyfpv(page([], ['u1:toy-board', null])), /placement 2: not an object with id and partId/);
});

test('the command refuses a symbolic link as the folder or a file to write', () => {
  const dir = mkdtempSync(join(tmpdir(), 'blueprints-diyfpv-'));
  try {
    const file = join(dir, 'page.html');
    writeFileSync(file, page([]));
    const elsewhere = join(dir, 'elsewhere');
    mkdirSync(elsewhere);
    symlinkSync(elsewhere, join(dir, 'linked'));
    const linkedFolder = spawnSync(process.execPath, ['src/diyfpv-cli.ts', file, join(dir, 'linked')], {
      encoding: 'utf8',
    });
    assert.equal(linkedFolder.status, 1);
    assert.match(linkedFolder.stderr, /linked: a symbolic link, not followed/);

    const out = join(dir, 'v1');
    mkdirSync(out);
    symlinkSync(join(elsewhere, 'target.json'), join(out, 'wiring.json'));
    const linkedFile = spawnSync(process.execPath, ['src/diyfpv-cli.ts', file, out], { encoding: 'utf8' });
    assert.equal(linkedFile.status, 1);
    assert.match(linkedFile.stderr, /wiring\.json: a symbolic link, not followed/);
    assert.equal(existsSync(join(elsewhere, 'target.json')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a connector pad without a position is left out of the connector and named', () => {
  const html = page([]).replace(
    JSON.stringify(JSON.stringify(board)).slice(1, -1),
    JSON.stringify(
      JSON.stringify({
        ...board,
        pads: [...board.pads, { ...pad('p3', 'GND'), x: 'far' }],
        ribbons: [{ ...board.ribbons[0]!, padIds: ['p3', 'p1', 'p2'] }],
      }),
    ).slice(1, -1),
  );
  const { wiring, skipped } = importDiyfpv(html);
  assert.deepEqual(skipped, ['fc connector-1: pad p3 has no position, left out']);
  assert.deepEqual(wiring.parts[0]!.connectors?.[0]?.pads, ['p2', 'p1']);
  assert.deepEqual(wiring.parts[0]!.pads[2], { id: 'p3', label: 'GND', side: 'front' });
  assert.equal(parseWiring(wiring).ok, true);
});

// B-010: the page's `wireColor` can hold what a pad does (power, ground, uart-tx) instead of a colour.
type ToyPad = [label: string, word: string];
// A page of one part of each category, joined pad by pad: wire 1 is pad p1 to p1, and so on.
function toyImport([one, two]: [string, string], wires: [ToyPad, ToyPad][]) {
  const toy = (id: string, category: string, end: 0 | 1) => ({
    id,
    name: `Toy ${id}`,
    category,
    pads: wires.map((wire, i) => ({ ...pad(`p${i + 1}`, wire[end][0]), wireColor: wire[end][1] })),
  });
  const build = {
    placements: [
      { id: 'u1', partId: 'one' },
      { id: 'u2', partId: 'two' },
    ],
    wires: wires.map((_, i) => ({
      from: { placementId: 'u1', padId: `p${i + 1}` },
      to: { placementId: 'u2', padId: `p${i + 1}` },
    })),
  };
  const row = JSON.stringify([build, toy('one', one, 0), toy('two', two, 1)]);
  const { wiring, skipped } = importDiyfpv(`<script>self.__next_f.push(${JSON.stringify([1, `1:${row}\n`])})</script>`);
  assert.equal(parseWiring(wiring).ok, true);
  const colours = wiring.parts.map((part) => part.pads.map((p) => p.wireColor));
  return { kinds: wiring.wires.map((w) => w.kind), colours, skipped };
}

test('a pad’s function is never stored as a colour; the wire gets its kind when both ends give the same', () => {
  const wires: [ToyPad, ToyPad][] = [
    [
      ['J1', 'power'],
      ['K1', ' Power '],
    ],
    [
      ['J2', 'uart-tx'],
      ['K2', 'uart-rx'],
    ],
    [
      ['J3', 'ground'],
      ['K3', 'signal'],
    ],
    [
      ['J4', 'unknown'],
      ['K4', 'unknown'],
    ],
    [
      ['J5', '#FF8800'],
      ['K5', ' Light Blue '],
    ],
    [
      ['J6', 'sideways'],
      ['K6', 'cyan'],
    ],
  ];
  const out = toyImport(['fc', 'gps'], wires);
  assert.deepEqual(out.kinds, ['plus', 'signal', undefined, undefined, undefined, undefined]);
  const none = Array<undefined>(4).fill(undefined);
  assert.deepEqual(out.colours, [
    [...none, '#FF8800', undefined],
    [...none, 'Light Blue', 'cyan'],
  ]);
  assert.deepEqual(out.skipped, ['fc pad p6: "sideways" is neither a colour nor a known function, left out']);
});

test('the page’s kind is left out, and said, when the pad names say otherwise or contradict each other', () => {
  const wires: [ToyPad, ToyPad][] = [
    [
      ['GND', 'power'],
      ['GND', 'power'],
    ],
    [
      ['5V', 'power'],
      ['GND', 'power'],
    ],
    [
      ['BZ-', 'ground'],
      ['-', 'ground'],
    ],
  ];
  const out = toyImport(['fc', 'buzzer'], wires);
  assert.deepEqual(out.kinds, [undefined, undefined, undefined]);
  assert.deepEqual(out.skipped, [
    'wire 1: kind left out: the page says plus, the pad names say ground',
    'wire 2: kind left out: the page says plus, the pad names contradict each other',
    'wire 3: kind left out: the page says ground, the pad names contradict each other',
  ]);
});

test('the page’s "motor" is a motor phase only on a wire with a motor or a phase pad', () => {
  const kinds = (one: string, a: string, b: string) => {
    const out = toyImport(
      [one, 'esc'],
      [
        [
          [a, 'motor'],
          [b, 'motor'],
        ],
      ],
    );
    assert.deepEqual(out.skipped, []);
    return out.kinds;
  };
  for (const category of ['fc', 'aio', 'Flight Controller']) {
    assert.deepEqual(kinds(category, 'M1', 'SIG1'), [undefined], category);
    assert.deepEqual(kinds(category, 'M1', 'M1'), [undefined], category);
  }
  assert.deepEqual(kinds('motor', 'J1', 'J2'), ['motor']);
  assert.deepEqual(kinds('wago', 'J1', 'M1A'), ['motor']);
});
