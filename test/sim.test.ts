// F-034-T01: what a simulation needs, across the format, the validator and the sim_inputs tool. Invented data only.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { handleMessage } from '../src/mcp.ts';
import { parseBom, parseJoints, parsePart } from '../src/schemas.ts';
import { validateFolder } from '../src/validate.ts';

const HEX = 'a'.repeat(64);
// A 10 mm cube of unit density about its centre: volume 1000 mm³, inertia 1000 × (10² + 10²) / 12 mm⁵.
const SOLID = {
  volumeMm3: 1000,
  centerOfMassMm: [5, 5, 5],
  inertiaMm5: { xx: 16666.5, yy: 16666.5, zz: 16666.5, xy: 0, xz: 0, yz: 0 },
};
const JOINT = {
  id: 'hip-left',
  parent: 'body',
  child: 'Invented motor Z',
  axis: [0, 1, 0],
  positionMm: [10, 20, 30],
  limitsDeg: { min: -90, max: 90 },
  maxSpeedDegS: 180,
  maxForceNm: 0.5,
};

function write(root: string, path: string, value: unknown): void {
  const file = join(root, path);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, JSON.stringify(value));
}

function withData(joints: unknown, run: (root: string) => void | Promise<void>, material = 'PETG') {
  const root = mkdtempSync(join(tmpdir(), 'blueprints-sim-'));
  const base = 'blueprints/robot';
  write(root, `${base}/blueprint.json`, { schema: 1, id: 'robot', name: 'Robot' });
  write(root, `${base}/v1.0/version.json`, { schema: 1, id: '1.0', status: 'draft' });
  write(root, `${base}/v1.0/bom.json`, {
    schema: 1,
    rows: [
      { kind: 'printed', part: 'body@1', qty: 1, mountMm: [0, 0, 100] },
      { kind: 'printed', part: 'arm@1', qty: 2 },
      { kind: 'bought', model: 'Invented motor Z', qty: 2, role: 'motor', massG: 50, mountMm: [10, 20, 30] },
      { kind: 'bought', model: 'Invented cell', qty: 1, role: 'battery' },
    ],
  });
  const file = (name: string) => [{ sha256: `sha256:${HEX}`, name }];
  const model = { source: { sha256: `sha256:${HEX}`, name: 'body.py' }, parameters: { w: 10 }, massProperties: SOLID };
  const exports = ['stl', '3mf', 'step'].map((ext) => ({ sha256: `sha256:${HEX}`, name: `body.${ext}` }));
  write(root, 'parts/body/part.json', {
    schema: 1,
    id: 'body',
    name: 'Body',
    revisions: [
      {
        revision: 1,
        material,
        files: exports.map((f, i) => ({ ...f, sha256: `sha256:${String(i).repeat(64)}` })),
        model,
      },
    ],
  });
  write(root, 'parts/arm/part.json', {
    schema: 1,
    id: 'arm',
    name: 'Arm',
    revisions: [{ revision: 1, files: file('arm.stl') }],
  });
  if (joints) write(root, `${base}/v1.0/joints.json`, joints);
  return Promise.resolve(run(root)).finally(() => rmSync(root, { recursive: true, force: true }));
}

async function simInputs(root: string, args: unknown = { blueprint: 'robot' }) {
  const reply = await handleMessage(
    root,
    '/files',
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'sim_inputs', arguments: args } }),
  );
  return reply?.result as {
    isError?: boolean;
    content: { text: string }[];
    structuredContent: {
      bodies: { name: string; massKg?: number; inertiaKgM2?: { xx: number }; mountM?: number[]; role?: string }[];
      joints: { positionM: number[]; limitsRad: { max: number }; maxSpeedRadS: number }[];
      missing: string[];
    };
  };
}

test('a joint holds parent, child, axis, position, limits, speed and force; a bad one is refused', () => {
  assert.equal(parseJoints({ schema: 1, joints: [JOINT] }).ok, true);
  const refused = (change: object) => parseJoints({ schema: 1, joints: [{ ...JOINT, ...change }] }).ok;
  assert.equal(refused({ axis: [0, 0, 0] }), false);
  assert.equal(refused({ axis: [0, 1] }), false);
  assert.equal(refused({ limitsDeg: { min: 90, max: -90 } }), false);
  assert.equal(refused({ maxForceNm: 0 }), false);
  assert.equal(refused({ child: 'body' }), false);
  assert.equal(refused({ extra: 1 }), false);
  assert.equal(parseJoints({ schema: 1, joints: [JOINT, JOINT] }).ok, false);
});

test('a parts-list row may hold role, mount position and, when bought, a mass', () => {
  const bom = (row: object) => parseBom({ schema: 1, rows: [row] }).ok;
  const printed = { kind: 'printed', part: 'body@1', qty: 1 };
  const bought = { kind: 'bought', model: 'M', qty: 1 };
  assert.equal(bom({ ...printed, role: 'wheel', mountMm: [1, 2, 3] }), true);
  assert.equal(bom({ ...bought, role: 'distance-sensor', mountMm: [1, 2, 3], massG: 12 }), true);
  assert.equal(bom({ ...bought, role: 'engine' }), false);
  assert.equal(bom({ ...bought, mountMm: [1, 2] }), false);
  assert.equal(bom({ ...bought, massG: 0 }), false);
  assert.equal(bom({ ...printed, massG: 5 }), false);
});

test('a model revision may hold the mass properties its run wrote; a bad one is refused', () => {
  const part = (massProperties: unknown) =>
    parsePart({
      schema: 1,
      id: 'body',
      name: 'Body',
      revisions: [
        {
          revision: 1,
          files: ['stl', '3mf', 'step'].map((ext, i) => ({
            sha256: `sha256:${String(i).repeat(64)}`,
            name: `b.${ext}`,
          })),
          model: { source: { sha256: `sha256:${HEX}`, name: 'b.py' }, parameters: { w: 1 }, massProperties },
        },
      ],
    }).ok;
  assert.equal(part(SOLID), true);
  assert.equal(part({ ...SOLID, volumeMm3: 0 }), false);
  assert.equal(part({ ...SOLID, inertiaMm5: { xx: 1 } }), false);
});

test('the validator refuses a joint that names no part of the version', async () => {
  await withData({ schema: 1, joints: [JOINT] }, (root) => {
    assert.deepEqual(validateFolder(root), []);
  });
  await withData({ schema: 1, joints: [{ ...JOINT, child: 'Nothing here' }] }, (root) => {
    const problems = validateFolder(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0]!, /joints\.json: joints\[0\]\.child: "Nothing here" is not a part of the version/);
  });
});

test('sim_inputs gives SI units from the model, the material and the rows, and names what is missing', async () => {
  await withData({ schema: 1, joints: [JOINT] }, async (root) => {
    const out = await simInputs(root);
    const { bodies, joints, missing } = out.structuredContent;
    const body = bodies.find((b) => b.name === 'body')!;
    // 1000 mm³ = 1e-6 m³ at 1270 kg/m³ (PETG).
    assert.ok(Math.abs(body.massKg! - 0.00127) < 1e-12);
    assert.ok(Math.abs(body.inertiaKgM2!.xx - 16666.5e-15 * 1270) < 1e-18);
    assert.deepEqual(body.mountM, [0, 0, 0.1]);
    const motor = bodies.find((b) => b.name === 'Invented motor Z')!;
    assert.deepEqual([motor.massKg, motor.role, motor.mountM], [0.05, 'motor', [0.01, 0.02, 0.03]]);
    assert.deepEqual(joints[0]!.positionM, [0.01, 0.02, 0.03]);
    assert.ok(Math.abs(joints[0]!.limitsRad.max - Math.PI / 2) < 1e-12);
    assert.ok(Math.abs(joints[0]!.maxSpeedRadS - Math.PI) < 1e-12);
    // Nothing is filled in: a part without a model or a material has no mass.
    assert.equal(bodies.find((b) => b.name === 'arm')!.massKg, undefined);
    assert.deepEqual(missing, [
      'arm@1: no massProperties (its model has not been run for them)',
      'arm@1: no material',
      'arm: no mountMm',
      'Invented cell: no massG',
      'Invented cell: no mountMm',
    ]);
  });
});

test('sim_inputs names a material with no known density and a version with no joints', async () => {
  await withData(
    undefined,
    async (root) => {
      const { missing } = (await simInputs(root, { blueprint: 'robot', version: '1.0' })).structuredContent;
      assert.ok(missing.includes('body@1: no density known for material "Unobtainium"'));
      assert.ok(missing.includes('joints.json: the version has no joints'));
    },
    'Unobtainium',
  );
  await withData(undefined, async (root) => {
    assert.equal((await simInputs(root, { blueprint: 'nothing' })).isError, true);
  });
});
