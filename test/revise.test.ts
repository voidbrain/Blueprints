import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  rmSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  reviseModel,
  runModelScript,
  uploadModel,
  validateFolder,
  type ApprovalCard,
  type Store,
} from '../src/index.ts';

const SCRIPT = [
  'out="$1"; shift',
  'mkdir -p "$out"',
  'for a in stl 3mf step; do echo "$a $*" > "$out/bracket.$a"; done',
].join('\n');

// A part "bracket" at revision 2: a model with length 40 and width 12, already stored (an invented shell script
// stands in for the build123d source: the runner takes the interpreter as a setting).
async function setup(answer = true): Promise<{ store: Store; cards: ApprovalCard[]; script: string }> {
  const root = mkdtempSync(join(tmpdir(), 'bp-revise-'));
  const dataRoot = join(root, 'data');
  mkdirSync(join(dataRoot, 'parts', 'bracket'), { recursive: true });
  const base = Buffer.from('invented bytes A');
  const sha = `sha256:${createHash('sha256').update(base).digest('hex')}`;
  const part = {
    schema: 1,
    id: 'bracket',
    name: 'Bracket',
    revisions: [{ revision: 1, files: [{ sha256: sha, name: 'bracket.stl' }] }],
  };
  writeFileSync(join(dataRoot, 'parts', 'bracket', 'part.json'), JSON.stringify(part));
  const cards: ApprovalCard[] = [];
  let approving = true;
  mkdirSync(join(root, 'files'));
  writeFileSync(join(root, 'files', `${sha.slice(7)}.stl`), base);
  const store: Store = {
    dataRoot,
    filesRoot: join(root, 'files'),
    approve: async (card) => (cards.push(card), approving),
  };
  const exports = ['stl', '3mf', 'step'].map((ext) => ({ name: `bracket.${ext}`, bytes: Buffer.from(`old ${ext}`) }));
  await uploadModel(store, {
    part: 'bracket',
    source: { name: 'bracket.py', bytes: Buffer.from(SCRIPT) },
    parameters: { length: 40, width: 12 },
    exports,
  });
  cards.length = 0;
  approving = answer;
  return { store, cards, script: root };
}

const run = runModelScript('sh');

test("a run's mass.json is kept in the revision's model, not as a file (F-034-T01)", async () => {
  const { store } = await setup();
  const solid = { volumeMm3: 500, centerOfMassMm: [1, 2, 3], inertiaMm5: { xx: 1, yy: 2, zz: 3, xy: 0, xz: 0, yz: 0 } };
  const exports = ['stl', '3mf', 'step'].map((ext) => ({ name: `bracket.${ext}`, bytes: Buffer.from(`new ${ext}`) }));
  const mass = { name: 'mass.json', bytes: Buffer.from(JSON.stringify(solid)) };
  const { revision, sha256 } = await uploadModel(store, {
    part: 'bracket',
    source: { name: 'bracket.py', bytes: Buffer.from(SCRIPT) },
    parameters: { length: 40, width: 12 },
    exports: [...exports, mass],
  });
  assert.deepEqual(Object.keys(sha256).sort(), ['bracket.3mf', 'bracket.py', 'bracket.step', 'bracket.stl']);
  const part = JSON.parse(readFileSync(join(store.dataRoot, 'parts', 'bracket', 'part.json'), 'utf8'));
  assert.deepEqual(part.revisions[revision - 1].model.massProperties, solid);
  assert.equal(part.revisions[revision - 1].files.length, 3);
  const bad = { name: 'mass.json', bytes: Buffer.from('{"volumeMm3":0}') };
  await assert.rejects(
    uploadModel(store, {
      part: 'bracket',
      source: { name: 'bracket.py', bytes: Buffer.from(SCRIPT) },
      parameters: { length: 40, width: 12 },
      exports: [...exports, bad],
    }),
    /mass\.json/,
  );
});

test('a named parameter changed on request is the next revision, the old one untouched', async () => {
  const { store, cards } = await setup();
  const before = readdirSync(store.filesRoot).sort();
  const result = await reviseModel(store, { part: 'bracket', changes: { length: 45 } }, run);
  assert.equal(result.revision, 3);
  assert.equal(cards.length, 1);
  assert.match(cards[0]!.summary, /bracket@3/);
  const part = JSON.parse(readFileSync(join(store.dataRoot, 'parts', 'bracket', 'part.json'), 'utf8'));
  assert.deepEqual(part.revisions[2].model.parameters, { length: 45, width: 12 });
  assert.deepEqual(part.revisions[1].model.parameters, { length: 40, width: 12 });
  assert.equal(part.revisions[2].model.source.sha256, part.revisions[1].model.source.sha256);
  for (const name of before) assert.ok(existsSync(join(store.filesRoot, name)), `${name} kept`);
  assert.equal(readdirSync(store.filesRoot).length, before.length + 3);
  assert.deepEqual(validateFolder(store.dataRoot), []);
});

test('the runner gets every parameter as name=value, changed ones included', async () => {
  const { store } = await setup();
  let seen: Record<string, number> = {};
  await reviseModel(
    store,
    { part: 'bracket', changes: { width: 14 } },
    async (_source, parameters) => (
      (seen = parameters),
      ['stl', '3mf', 'step'].map((ext) => ({ name: `bracket.${ext}`, bytes: Buffer.from(`new ${ext}`) }))
    ),
  );
  assert.deepEqual(seen, { length: 40, width: 14 });
});

test('an unknown parameter, a non-number, no change or a part without a model is refused before the runner and the card', async () => {
  const { store, cards } = await setup();
  const never = async () => assert.fail('the runner must not run');
  const files = readdirSync(store.filesRoot).length;
  await assert.rejects(reviseModel(store, { part: 'bracket', changes: { depth: 5 } }, never), /no parameter "depth"/);
  await assert.rejects(
    reviseModel(store, { part: 'bracket', changes: { length: Number.NaN } }, never),
    /finite number/,
  );
  await assert.rejects(reviseModel(store, { part: 'bracket', changes: {} }, never), /nothing to change/);
  await assert.rejects(
    reviseModel(store, { part: 'bracket', changes: { length: 40, width: 12 } }, never),
    /nothing to change/,
  );
  await assert.rejects(reviseModel(store, { part: '../x', changes: { length: 1 } }, never), /not a part id/);
  await assert.rejects(
    reviseModel(store, { part: 'bracket', changes: { constructor: 7 } }, never),
    /no parameter "constructor"/,
  );
  assert.equal(cards.length, 0);
  assert.equal(readdirSync(store.filesRoot).length, files);

  const plain = join(store.dataRoot, 'parts', 'plain');
  mkdirSync(plain);
  writeFileSync(
    join(plain, 'part.json'),
    JSON.stringify({ schema: 1, id: 'plain', name: 'Plain', revisions: [{ revision: 1, files: [] }] }),
  );
  await assert.rejects(reviseModel(store, { part: 'plain', changes: { length: 1 } }, never), /has no model/);
});

test('a refused approval or a failing model run writes nothing', async () => {
  const refused = await setup(false);
  const files = readdirSync(refused.store.filesRoot).length;
  await assert.rejects(reviseModel(refused.store, { part: 'bracket', changes: { length: 45 } }, run), /not approved/);
  assert.equal(readdirSync(refused.store.filesRoot).length, files);

  const { store, cards } = await setup();
  await assert.rejects(
    reviseModel(store, { part: 'bracket', changes: { length: 45 } }, runModelScript('false')),
    /model run failed/,
  );
  assert.equal(cards.length, 0);
});

test('runModelScript passes the folder and name=value arguments and returns the files it wrote', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bp-script-'));
  const script = join(dir, 'm.py');
  writeFileSync(script, SCRIPT);
  chmodSync(script, 0o755);
  const files = await run(Buffer.from(SCRIPT), { length: 45 });
  assert.deepEqual(files.map((f) => f.name).sort(), ['bracket.3mf', 'bracket.step', 'bracket.stl']);
  assert.equal(
    files
      .find((f) => f.name === 'bracket.stl')
      ?.bytes.toString()
      .trim(),
    'stl length=45',
  );
});

test('a missing or altered model source is refused before the runner', async () => {
  const { store } = await setup();
  const part = JSON.parse(readFileSync(join(store.dataRoot, 'parts', 'bracket', 'part.json'), 'utf8'));
  const file = join(store.filesRoot, `${part.revisions[1].model.source.sha256.slice(7)}.py`);
  writeFileSync(file, 'tampered');
  const never = async () => assert.fail('the runner must not run');
  await assert.rejects(
    reviseModel(store, { part: 'bracket', changes: { length: 45 } }, never),
    /not in the files folder/,
  );
  rmSync(file);
  await assert.rejects(
    reviseModel(store, { part: 'bracket', changes: { length: 45 } }, never),
    /not in the files folder/,
  );
});

// B-024
test('a changed model keeps the material, the print profile and the notes of the revision before', async () => {
  const { store } = await setup();
  const path = join(store.dataRoot, 'parts', 'bracket', 'part.json');
  const part = JSON.parse(readFileSync(path, 'utf8'));
  const said = { material: 'PETG', printProfile: 'Invented fine', notes: 'Print it on its side.' };
  Object.assign(part.revisions[1], said);
  writeFileSync(path, JSON.stringify(part));
  await reviseModel(store, { part: 'bracket', changes: { length: 45 } }, run);
  const { material, printProfile, notes } = JSON.parse(readFileSync(path, 'utf8')).revisions[2];
  assert.deepEqual({ material, printProfile, notes }, said);
  assert.deepEqual(validateFolder(store.dataRoot), []);
});
