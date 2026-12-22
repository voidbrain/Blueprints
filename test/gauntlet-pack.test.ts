import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { handleMessage } from '../src/mcp.ts';
import { wiringLookup } from '../src/wiring.ts';

type Case = { id: string; split: string; messages: { content: string }[]; expected: { kind: string; value: unknown } };
const read = (path: string): unknown => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const pack = read('evals/gauntlet/blueprints-v1.json') as { id: string; cases: Case[] };

type Call = { tool: string; arguments: Record<string, unknown> };
// The calls a case expects, in order: one (`use-tool`), several (`use-tools`) or none (`ask`).
const callsOf = (c: Case): Call[] => {
  const v = c.expected.value as Partial<Call> & { calls?: Call[] };
  return v.calls ?? (v.tool ? [{ tool: v.tool, arguments: v.arguments ?? {} }] : []);
};

const toolOf = (c: Case): string | undefined => {
  const v = c.expected.value as { tool?: string; expected?: { tool?: string } };
  return v.tool ?? v.expected?.tool;
};

test('the committed tools snapshot is the server’s own tools/list (a renamed tool fails here, not in a run)', async () => {
  const live = await handleMessage('/x', '/y', '{"jsonrpc":"2.0","id":1,"method":"tools/list"}');
  assert.deepEqual(read('evals/gauntlet/tools.json'), live?.result);
});

test('every case has an Italian and an English twin that expect the same decision', () => {
  assert.equal(pack.id, 'blueprints');
  const byBase = new Map<string, Case[]>();
  for (const c of pack.cases) {
    const base = c.id.replace(/-(it|en)-(regression|holdout)$/, '');
    byBase.set(base, [...(byBase.get(base) ?? []), c]);
  }
  for (const [base, twins] of byBase) {
    assert.deepEqual(twins.map((c) => c.id.split('-').at(-2)).sort(), ['en', 'it'], base);
    assert.deepEqual(twins[0]?.expected, twins[1]?.expected, base);
    assert.equal(twins[0]?.split, twins[1]?.split, base);
  }
});

test('the pack covers blueprint_lookup, bom_check and a question without a call, in both splits; part_file is not repeated', () => {
  const tools = new Set(pack.cases.map(toolOf));
  assert.ok(tools.has('blueprint_lookup') && tools.has('bom_check') && tools.has(undefined));
  assert.ok(!tools.has('part_file'));
  assert.deepEqual([...new Set(pack.cases.map((c) => c.split))].sort(), ['holdout', 'regression']);
});

test('gauntlet validates the pack', () => {
  const run = spawnSync('npx', ['gauntlet', 'validate', '--pack=evals/gauntlet/blueprints-v1.json'], {
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr);
});

// gauntlet-protocol 0.11.1 has no --tools check yet, so this test does it: every expected call names a tool and
// arguments the snapshot has.
test('every expected tool call names a tool and arguments of the snapshot', () => {
  const tools = (
    read('evals/gauntlet/tools.json') as { tools: { name: string; inputSchema: { properties: object } }[] }
  ).tools;
  for (const c of pack.cases) {
    for (const call of callsOf(c)) {
      const tool = tools.find((t) => t.name === call.tool);
      assert.ok(tool, `${c.id}: unknown tool ${call.tool}`);
      for (const arg of Object.keys(call.arguments)) {
        assert.ok(arg in tool.inputSchema.properties, `${c.id}: ${call.tool} has no argument ${arg}`);
      }
    }
  }
});

test('wiring_lookup: the owner’s two questions word for word, another pair of parts and the back side (F-026-T03)', () => {
  const wiring = pack.cases.filter((c) => callsOf(c).some((call) => call.tool === 'wiring_lookup'));
  const asked = (question: string) => wiring.filter((c) => c.messages.at(-1)!.content.includes(` ${question} `));
  assert.deepEqual(asked('mostrami le connessioni tra fc e gps').map(callsOf), [
    [{ tool: 'wiring_lookup', arguments: { blueprint: 'aquila-5', between: ['fc', 'gps'] } }],
  ]);
  assert.deepEqual(asked("l'alimentazione è il primo da sinistra nell'uart del fc? e del buzzer?").map(callsOf), [
    [
      { tool: 'wiring_lookup', arguments: { blueprint: 'aquila-5', connectorsOf: 'fc' } },
      { tool: 'wiring_lookup', arguments: { blueprint: 'aquila-5', connectorsOf: 'buzzer' } },
    ],
  ]);
  const args = wiring.flatMap(callsOf).map((call) => call.arguments);
  assert.ok(args.some((a) => Array.isArray(a.between) && !a.between.includes('gps')));
  assert.ok(args.some((a) => a.side === 'back'));
});

// An expected call the tool itself refuses (both questions at once, a side without connectorsOf) would fail a model
// that is right: each one must get past the input checks, to the missing blueprint of an empty folder.
test('wiring_lookup accepts the arguments of every expected call', () => {
  const root = mkdtempSync(join(tmpdir(), 'blueprints-pack-'));
  try {
    for (const c of pack.cases) {
      for (const call of callsOf(c).filter((x) => x.tool === 'wiring_lookup')) {
        assert.throws(() => wiringLookup(root, call.arguments), /unknown blueprint/, c.id);
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
