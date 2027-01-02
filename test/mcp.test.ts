// Invented data only: a made-up "toy-glider" design. Tests run across the MCP tool layer and the store.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { uploadFile } from '../src/files.ts';
import type { BomCheckInfo } from '../src/bom.ts';
import { handleMessage, TOOLS } from '../src/mcp.ts';
import type { Part } from '../src/schemas.ts';
import { MAX_FILE_BYTES, type BlueprintInfo, type PartFileInfo } from '../src/store.ts';
import { aliasClashes, validateFolder } from '../src/validate.ts';

const HEX = 'c'.repeat(64);
const HEX2 = 'd'.repeat(64);

function write(root: string, path: string, value: unknown): void {
  const file = join(root, path);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, JSON.stringify(value));
}

async function withData(run: (root: string) => void | Promise<void>): Promise<void> {
  const root = mkdtempSync(join(tmpdir(), 'blueprints-mcp-'));
  try {
    write(root, 'blueprints/toy-glider/blueprint.json', { schema: 1, id: 'toy-glider', name: 'Toy glider' });
    for (const id of ['1.9', '1.10']) {
      write(root, `blueprints/toy-glider/v${id}/version.json`, {
        schema: 1,
        id,
        status: 'draft',
        positions: ['m1', 'm2', 'm3', 'm4'],
      });
      write(root, `blueprints/toy-glider/v${id}/bom.json`, {
        schema: 1,
        rows: [
          { kind: 'printed', part: 'wing-rib@1', qty: 4, positions: ['m1', 'm2', 'm3', 'm4'] },
          { kind: 'printed', part: 'tail-fin@2', qty: 1 },
          { kind: 'bought', model: 'Invented servo X1', qty: 2 },
        ],
      });
    }
    write(root, 'parts/wing-rib/part.json', {
      schema: 1,
      id: 'wing-rib',
      name: 'Wing rib',
      revisions: [{ revision: 1, material: 'TPU', files: [{ sha256: `sha256:${HEX}`, name: 'rib.stl' }] }],
    });
    write(root, 'parts/tail-fin/part.json', {
      schema: 1,
      id: 'tail-fin',
      name: 'Tail fin',
      revisions: [
        { revision: 1, files: [{ sha256: `sha256:${HEX2}`, name: 'fin-old.stl' }] },
        { revision: 2, material: 'PETG', files: [{ sha256: `sha256:${'e'.repeat(64)}`, name: 'fin.stl' }] },
      ],
    });
    await run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

async function call(root: string, name: string, args: unknown) {
  const reply = await handleMessage(
    root,
    '/files',
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  );
  return (reply?.result ?? {}) as {
    isError?: boolean;
    structuredContent: BlueprintInfo & PartFileInfo;
    content: { text: string }[];
  };
}

test('tools/list offers the six read tools (wiring_lookup: F-026-T02; blueprint_drawing: F-005-T07; sim_inputs: F-034-T01) and the four write tools (F-003-T06); initialize answers; a notification gets no reply', async () => {
  const list = await handleMessage('/x', '/y', '{"jsonrpc":"2.0","id":1,"method":"tools/list"}');
  assert.deepEqual(
    (list?.result as { tools: { name: string }[] }).tools.map((t) => t.name),
    [
      'blueprint_lookup',
      'bom_check',
      'part_file',
      'wiring_lookup',
      'blueprint_drawing',
      'sim_inputs',
      'upload_file',
      'unlink_file',
      'purge_file',
      'revise_model',
    ],
  );
  assert.ok((await handleMessage('/x', '/y', '{"jsonrpc":"2.0","id":2,"method":"initialize"}'))?.result);
  assert.equal(await handleMessage('/x', '/y', '{"jsonrpc":"2.0","method":"notifications/initialized"}'), undefined);
  assert.equal((await handleMessage('/x', '/y', 'not json'))?.error?.code, -32700);
  assert.equal((await handleMessage('/x', '/y', '[1]'))?.error?.code, -32600);
  assert.equal((await handleMessage('/x', '/y', '{"jsonrpc":"2.0","id":3,"method":"nope"}'))?.error?.code, -32601);
});

test('a malformed request, an unknown tool and an unexpected failure are protocol errors', async () => {
  const code = async (line: string) => (await handleMessage('/x', '/y', line))?.error?.code;
  assert.equal(await code('{"id":1,"method":"ping"}'), -32600);
  assert.equal(await code('{"jsonrpc":"2.0","id":{},"method":"ping"}'), -32600);
  assert.deepEqual(await handleMessage('/x', '/y', '{"jsonrpc":"2.0","id":0,"method":"ping"}'), {
    jsonrpc: '2.0',
    id: 0,
    result: {},
  });
  assert.equal(
    await code('{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"nope","arguments":{}}}'),
    -32602,
  );
  const lookup = JSON.stringify({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'blueprint_lookup', arguments: { blueprint: 'toy-glider' } },
  });
  // No data folder at all is a fault of the program, not of the data.
  const reply = await handleMessage(undefined as unknown as string, '/files', lookup);
  assert.deepEqual(reply?.error, { code: -32603, message: 'internal error' });
  await withData(async (root) => {
    // A blueprint folder that can be entered but not listed is a data problem: the model gets it in words.
    const base = join(root, 'blueprints/toy-glider');
    chmodSync(base, 0o100);
    try {
      const { isError, content } = (await handleMessage(root, '/files', lookup))?.result as {
        isError?: boolean;
        content: { text: string }[];
      };
      assert.deepEqual([isError, content[0]?.text], [true, 'the folder of blueprint "toy-glider" cannot be read']);
    } finally {
      chmodSync(base, 0o755);
    }
  });
});

test('blueprint_lookup returns the newest version with counts, materials and positions', async () => {
  await withData(async (root) => {
    const out = (await call(root, 'blueprint_lookup', { blueprint: 'toy-glider' })).structuredContent;
    assert.equal(out.version, '1.10');
    assert.deepEqual(out.printed[0], {
      part: 'wing-rib',
      name: 'Wing rib',
      revision: 1,
      qty: 4,
      positions: ['m1', 'm2', 'm3', 'm4'],
      material: 'TPU',
    });
    assert.equal(out.printed[1].material, 'PETG');
    assert.deepEqual(out.bought, [{ model: 'Invented servo X1', qty: 2 }]);
    assert.equal(
      (await call(root, 'blueprint_lookup', { blueprint: 'toy-glider', version: '1.9' })).structuredContent.version,
      '1.9',
    );
  });
});

test('part_file resolves by name, id or position and returns stored <hex>.<ext> paths', async () => {
  await withData(async (root) => {
    const byName = (await call(root, 'part_file', { blueprint: 'toy-glider', part: 'tail FIN' })).structuredContent;
    assert.equal(byName.revision, 2);
    assert.equal(byName.files[0].name, 'fin.stl');
    assert.equal(byName.files[0].path, `/files/${'e'.repeat(64)}.stl`);
    const byPosition = (await call(root, 'part_file', { blueprint: 'toy-glider', position: 'm3' })).structuredContent;
    assert.equal(byPosition.part, 'wing-rib');
    assert.equal(byPosition.files[0].path, `/files/${HEX}.stl`);
    assert.equal(
      (await call(root, 'part_file', { blueprint: 'toy-glider', part: 'wing-rib', position: 'm2' })).isError,
      undefined,
    );
  });
});

test('part_file returns the side and print profile, none and null when the data has none (F-002-T04, for nerv:F-121-T05)', async () => {
  await withData(async (root) => {
    write(root, 'parts/wing-rib/part.json', {
      schema: 1,
      id: 'wing-rib',
      name: 'Wing rib',
      side: 'left',
      revisions: [
        {
          revision: 1,
          material: 'TPU',
          printProfile: 'TPU 0.2 mm',
          files: [{ sha256: `sha256:${HEX}`, name: 'rib.stl' }],
        },
      ],
    });
    const sided = (await call(root, 'part_file', { blueprint: 'toy-glider', part: 'wing-rib' })).structuredContent;
    assert.equal(sided.side, 'left');
    assert.equal(sided.printProfile, 'TPU 0.2 mm');
    const plain = (await call(root, 'part_file', { blueprint: 'toy-glider', part: 'tail-fin' })).structuredContent;
    assert.equal(plain.side, 'none');
    assert.equal(plain.printProfile, null, 'a revision without a profile');
  });
});

test('blueprint_lookup and bom_check give prices, and the lookup what the version costs (F-031-T03)', async () => {
  await withData(async (root) => {
    const price = { amount: 4.25, currency: 'EUR', seen: '2020-01-01', basis: 'guess' };
    write(root, 'blueprints/toy-glider/v1.10/bom.json', {
      schema: 1,
      rows: [
        { kind: 'bought', model: 'Invented servo X1', qty: 2, owned: 1, price },
        { kind: 'bought', model: 'Invented glue', qty: 1, owned: 1 },
      ],
    });
    const out = (await call(root, 'blueprint_lookup', { blueprint: 'toy-glider' })).structuredContent;
    assert.deepEqual(out.bought, [
      { model: 'Invented servo X1', qty: 2, price },
      { model: 'Invented glue', qty: 1 },
    ]);
    assert.deepEqual(out.cost, {
      totals: [{ currency: 'EUR', all: 8.5, toBuy: 4.25 }],
      withoutPrice: ['Invented glue'],
      guesses: ['Invented servo X1'],
      olderThan90Days: ['Invented servo X1'],
      inFpvBuddy: [],
    });
    const check = await call(root, 'bom_check', { blueprint: 'toy-glider' });
    assert.deepEqual((check.structuredContent as unknown as BomCheckInfo).missing, [
      { model: 'Invented servo X1', need: 2, have: 1, source: 'owned', price },
    ]);
  });
});

test('blueprint_lookup gives the evaluation, and warns of a wrong one (F-031-T04)', async () => {
  await withData(async (root) => {
    const lookup = async () => (await call(root, 'blueprint_lookup', { blueprint: 'toy-glider' })).structuredContent;
    const known = { verdict: 'It should glide.', measured: [], assumed: ['The nose is heavy enough.'], stops: [] };
    write(root, 'blueprints/toy-glider/v1.10/evaluation.json', { schema: 1, ...known });
    assert.deepEqual((await lookup()).evaluation, known);
    write(root, 'blueprints/toy-glider/v1.10/evaluation.json', { schema: 1 });
    const wrong = await lookup();
    assert.equal('evaluation' in wrong, false);
    assert.match(wrong.warnings?.join() ?? '', /v1\.10\/evaluation\.json: verdict: required/);
    assert.equal(wrong.bought.length, 1);
  });
});

test("a part's aliases come back from blueprint_lookup and match in part_file like its name (F-025-T01)", async () => {
  const withAliases = (root: string, id: string, name: string, aliases: string[]) =>
    write(root, `parts/${id}/part.json`, {
      schema: 1,
      id,
      name,
      aliases,
      revisions: [1, 2].map((revision) => ({ revision, files: [{ sha256: `sha256:${HEX}`, name: 'p.stl' }] })),
    });
  await withData(async (root) => {
    withAliases(root, 'wing-rib', 'Wing rib', ['costola', 'rib']);
    const lookup = (await call(root, 'blueprint_lookup', { blueprint: 'toy-glider' })).structuredContent;
    assert.deepEqual(lookup.printed[0].aliases, ['costola', 'rib']);
    assert.equal('aliases' in lookup.printed[1], false, 'a part without aliases carries none');
    const byAlias = (await call(root, 'part_file', { blueprint: 'toy-glider', part: 'Costola' })).structuredContent;
    assert.equal(byAlias.part, 'wing-rib');
    assert.equal((await call(root, 'part_file', { blueprint: 'toy-glider', part: 'nope' })).isError, true);
  });
  await withData(async (root) => {
    // A clash: one alias on two parts of the same blueprint is an error, never a silent pick.
    withAliases(root, 'wing-rib', 'Wing rib', ['rib']);
    withAliases(root, 'tail-fin', 'Tail fin', ['rib']);
    const reply = await call(root, 'part_file', { blueprint: 'toy-glider', part: 'rib' });
    assert.equal(reply.isError, true);
    assert.match(reply.content[0].text, /alias "rib"/);
  });
});

test("an alias that is another part's id or name fails the folder check, and a read warns (F-025-T03)", async () => {
  const part = (root: string, id: string, name: string, aliases: string[] = []) =>
    write(root, `parts/${id}/part.json`, {
      schema: 1,
      id,
      name,
      ...(aliases.length && { aliases }),
      revisions: [1, 2].map((revision) => ({ revision, files: [{ sha256: `sha256:${HEX}`, name: 'p.stl' }] })),
    });
  const clash = async (root: string, said: RegExp) => {
    // once for each of the two versions that use the parts
    assert.equal(validateFolder(root).filter((problem) => said.test(problem)).length, 2, String(validateFolder(root)));
    // the version still opens, and every other word still finds its part
    const lookup = (await call(root, 'blueprint_lookup', { blueprint: 'toy-glider' })).structuredContent;
    assert.equal(lookup.printed.length, 2);
    assert.match(String(lookup.warnings), said);
    for (const query of [{ part: 'wing-rib' }, { position: 'm1' }]) {
      const reply = await call(root, 'part_file', { blueprint: 'toy-glider', ...query });
      assert.equal(reply.structuredContent?.part, 'wing-rib');
      assert.match(String(reply.structuredContent.warnings), said);
    }
    const reply = await call(root, 'part_file', { blueprint: 'toy-glider', part: 'fin' });
    assert.equal(reply.isError, true);
    assert.match(reply.content[0].text, /^ambiguous: wing-rib, tail-fin/);
    assert.match(reply.content[0].text, said);
  };
  await withData(async (root) => {
    // whichever part comes first in the parts list
    part(root, 'wing-rib', 'Rib', ['fin']);
    part(root, 'tail-fin', 'Fin');
    await clash(root, /alias "fin" of wing-rib is the name of tail-fin/);
    part(root, 'wing-rib', 'Fin');
    part(root, 'tail-fin', 'Tail fin', ['fin']);
    await clash(root, /alias "fin" of tail-fin is the name of wing-rib/);
    // its own name is fine
    part(root, 'wing-rib', 'Wing rib');
    part(root, 'tail-fin', 'Fin', ['fin']);
    assert.deepEqual(
      validateFolder(root).filter((problem) => problem.includes('alias')),
      [],
    );
    const clean = (await call(root, 'blueprint_lookup', { blueprint: 'toy-glider' })).structuredContent;
    assert.equal('warnings' in clean, false);
    // one alias on two parts warns in the same way
    part(root, 'wing-rib', 'Wing rib', ['fin']);
    part(root, 'tail-fin', 'Tail fin', ['fin']);
    await clash(root, /alias "fin" is on both wing-rib and tail-fin/);
  });
  const one = (id: string, name: string, aliases?: string[]): Part => ({
    ...{ schema: 1, id, name, revisions: [] },
    ...(aliases && { aliases }),
  });
  assert.deepEqual(aliasClashes([one('rib', 'Wing rib'), one('fin', 'Tail fin', ['rib'])]), [
    'alias "rib" of fin is the id of rib',
  ]);
  // B-011: the left and the right one of a pair share their nicknames; nothing else does.
  const sided = (id: string, side: 'left' | 'right') => ({ ...one(id, id, ['piede', 'piedini']), side });
  const pair = [sided('foot-left', 'left'), sided('foot-right', 'right')];
  assert.deepEqual(aliasClashes(pair), []);
  const third = one('stand', 'Stand', ['piede']);
  const both = ['alias "piede" is on both foot-left and stand', 'alias "piede" is on both foot-right and stand'];
  assert.deepEqual(aliasClashes([...pair, third]), both);
  assert.deepEqual(
    aliasClashes([third, ...pair]),
    both.map((clash) => clash.replace(/(foot-\w+) and stand/, 'stand and $1')),
  );
  // A pair is one id with its side in it, not any left and any right part.
  assert.deepEqual(
    aliasClashes([...pair, sided('old-foot-left', 'left')]),
    ['piede', 'piedini'].flatMap((alias) =>
      ['foot-left', 'foot-right'].map((foot) => `alias "${alias}" is on both ${foot} and old-foot-left`),
    ),
  );
  const tool = TOOLS.find(({ name }) => name === 'part_file');
  assert.match(tool?.description ?? '', /by part id, name or alias/);
});

test('a nickname a left and a right part share names both, and the part or its position picks one (B-011)', async () => {
  await withData(async (root) => {
    const pair = { 'wing-rib': 'left', 'tail-fin': 'right' };
    for (const [id, side] of Object.entries(pair))
      write(root, `parts/${id}/part.json`, {
        schema: 1,
        id,
        name: id,
        side,
        aliases: ['piedini'],
        revisions: [1, 2].map((revision) => ({ revision, files: [{ sha256: `sha256:${HEX}`, name: 'p.stl' }] })),
      });
    const ask = (query: object) => call(root, 'part_file', { blueprint: 'toy-glider', part: 'Piedini', ...query });
    const both = await ask({});
    assert.equal(both.isError, true);
    assert.match(both.content[0].text, /^ambiguous: wing-rib, tail-fin/);
    for (const [part, side] of Object.entries(pair)) {
      const { structuredContent } = await ask({ part });
      assert.deepEqual([structuredContent.part, structuredContent.side], [part, side]);
    }
    assert.equal((await ask({ position: 'm1' })).structuredContent.part, 'wing-rib');
  });
});

test("part_file returns one file's bytes as base64 when asked, capped in size (F-002-T04)", async () => {
  await withData(async (root) => {
    const filesRoot = mkdtempSync(join(tmpdir(), 'blueprints-bytes-'));
    try {
      const ask = async (args: object) => {
        const reply = await handleMessage(
          root,
          filesRoot,
          JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: { name: 'part_file', arguments: { blueprint: 'toy-glider', part: 'wing-rib', ...args } },
          }),
        );
        return reply?.result as { isError?: boolean; structuredContent: PartFileInfo; content: { text: string }[] };
      };
      const missing = await ask({ bytesOf: 'rib.stl' });
      assert.equal(missing.isError, true);
      assert.equal(missing.content[0]!.text, 'rib.stl is not in the files folder');
      assert.ok(!missing.content[0]!.text.includes(filesRoot), 'never the machine path');

      writeFileSync(join(filesRoot, `${HEX}.stl`), 'invented solid');
      const out = (await ask({ bytesOf: 'RIB.STL' })).structuredContent;
      assert.equal(Buffer.from(out.files[0]!.base64!, 'base64').toString(), 'invented solid');
      assert.equal((await ask({})).structuredContent.files[0]!.base64, undefined, 'no bytes unless asked');

      const unknown = await ask({ bytesOf: 'wing.3mf' });
      assert.equal(unknown.isError, true);
      assert.match(unknown.content[0]!.text, /bytesOf: no file named wing\.3mf; files: rib\.stl/);

      writeFileSync(join(filesRoot, `${HEX}.stl`), Buffer.alloc(MAX_FILE_BYTES + 1));
      const big = await ask({ bytesOf: 'rib.stl' });
      assert.equal(big.isError, true);
      assert.equal(big.content[0]!.text, `rib.stl is larger than ${MAX_FILE_BYTES} bytes, the most part_file returns`);
    } finally {
      rmSync(filesRoot, { recursive: true, force: true });
    }
  });
});

test('part_file returns the path of a file stored by uploadFile, which exists', async () => {
  const root = mkdtempSync(join(tmpdir(), 'blueprints-join-'));
  try {
    const dataRoot = join(root, 'data');
    const filesRoot = join(root, 'files');
    mkdirSync(filesRoot);
    write(dataRoot, 'blueprints/toy-glider/blueprint.json', { schema: 1, id: 'toy-glider', name: 'Toy glider' });
    write(dataRoot, 'blueprints/toy-glider/v1.0/version.json', { schema: 1, id: '1.0', status: 'draft' });
    write(dataRoot, 'blueprints/toy-glider/v1.0/bom.json', {
      schema: 1,
      rows: [{ kind: 'printed', part: 'bracket@2', qty: 1 }],
    });
    write(dataRoot, 'parts/bracket/part.json', {
      schema: 1,
      id: 'bracket',
      name: 'Bracket',
      revisions: [{ revision: 1, files: [{ sha256: `sha256:${HEX}`, name: 'bracket.stl' }] }],
    });
    const store = { dataRoot, filesRoot, approve: async () => true };
    const { sha256 } = await uploadFile(store, {
      part: 'bracket',
      name: 'Bracket.STL',
      bytes: Buffer.from('invented'),
    });
    const reply = await handleMessage(
      dataRoot,
      filesRoot,
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'part_file', arguments: { blueprint: 'toy-glider', part: 'bracket' } },
      }),
    );
    const info = (reply?.result as { structuredContent: PartFileInfo }).structuredContent;
    assert.equal(info.files[0]!.path, join(filesRoot, `${sha256.slice(7)}.stl`));
    assert.ok(existsSync(info.files[0]!.path));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('invalid or unmatched input is a tool error, never a path or a crash', async () => {
  await withData(async (root) => {
    const errors = async (name: string, args: unknown) => {
      const out = await call(root, name, args);
      assert.equal(out.isError, true);
      return out.content[0]!.text;
    };
    assert.match(await errors('blueprint_lookup', {}), /blueprint: required/);
    assert.match(await errors('blueprint_lookup', { blueprint: '../etc' }), /blueprint: must be/);
    assert.match(await errors('blueprint_lookup', { blueprint: 'toy-glider', version: '../1' }), /version: must be/);
    assert.match(await errors('blueprint_lookup', { blueprint: 'toy-glider', extra: 1 }), /extra: unknown field/);
    assert.match(await errors('blueprint_lookup', { blueprint: 'ghost' }), /unknown blueprint/);
    assert.match(await errors('blueprint_lookup', { blueprint: 'toy-glider', version: '9.9' }), /no version/);
    assert.match(await errors('part_file', { blueprint: 'toy-glider' }), /at least one/);
    assert.match(await errors('part_file', { blueprint: 'toy-glider', position: 'm5' }), /position: must be/);
    assert.match(await errors('part_file', { blueprint: 'toy-glider', part: 'ghost' }), /no printed part matches/);
    assert.match(
      await errors('part_file', { blueprint: 'toy-glider', part: 'wing-rib', position: 'm9' }),
      /position: must be/,
    );
    // m1 to m4 matches only the rib, but a name-less ask that two rows answer is ambiguous.
    write(root, 'blueprints/toy-glider/v1.10/bom.json', {
      schema: 1,
      rows: [
        { kind: 'printed', part: 'wing-rib@1', qty: 1, positions: ['m1'] },
        { kind: 'printed', part: 'tail-fin@1', qty: 1, positions: ['m1'] },
      ],
    });
    assert.match(await errors('part_file', { blueprint: 'toy-glider', position: 'm1' }), /ambiguous/);
  });
});

test('a bom naming a part missing from the library is a tool error', async () => {
  await withData(async (root) => {
    write(root, 'blueprints/toy-glider/v1.10/bom.json', {
      schema: 1,
      rows: [{ kind: 'printed', part: 'ghost@1', qty: 1 }],
    });
    const out = await call(root, 'blueprint_lookup', { blueprint: 'toy-glider' });
    assert.equal(out.isError, true);
    assert.equal(out.content[0]!.text, 'missing data file: parts/ghost/part.json', 'relative to the data folder');
  });
});

test('the server runs over stdio', async () => {
  await withData(async (root) => {
    const run = spawnSync('node', ['src/mcp.ts', root, '/files'], {
      encoding: 'utf8',
      input:
        '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"part_file","arguments":{"blueprint":"toy-glider","part":"wing-rib"}}}\n',
    });
    assert.equal(run.status, 0);
    assert.match(run.stdout, /wing-rib/);
    assert.equal(spawnSync('node', ['src/mcp.ts'], { encoding: 'utf8' }).status, 2);
  });
});

test('the server answers the same whichever way its folders are written', () => {
  const root = mkdtempSync(join(tmpdir(), 'blueprints-spelling-'));
  try {
    write(root, 'data/blueprints/toy-glider/blueprint.json', { schema: 1, id: 'toy-glider', name: 'Toy glider' });
    write(root, 'data/blueprints/toy-glider/v1.0/version.json', { schema: 1, id: '1.0', status: 'draft' });
    write(root, 'data/blueprints/toy-glider/v1.0/bom.json', { schema: 1, rows: [{ kind: 'other' }] });
    const input = JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'blueprint_lookup', arguments: { blueprint: 'toy-glider' } },
    });
    const answer = (data: string, files: string) =>
      spawnSync('node', ['src/mcp.ts', data, files], { input: `${input}\n`, encoding: 'utf8' }).stdout;
    const plain = answer(join(root, 'data'), join(root, 'files'));
    assert.match(plain, /bom\.json/);
    for (const data of [`${root}/data/`, `${root}//data`, `${root}/files/../data`])
      assert.equal(answer(data, `${root}/files/`), plain);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
