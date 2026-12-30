// F-033-T03: the rules of AGENTS.md that had only a sentence behind them (docs/rules-enforced.json). Each test below
// refuses a breach of one rule: a function that finds the breach, shown on invented input that breaches and on this
// repository, which must not. Invented data only.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { WRITE_NAMES } from '../src/mcp-writes.ts';
import { TOOLS } from '../src/mcp.ts';
import { parseBlueprint, parseBom, parsePart, parseVersion, type Problems, type Result } from '../src/schemas.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string): string => readFileSync(join(root, path), 'utf8');

function tracked(): string[] {
  const run = spawnSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  // a copy without Git history (an unpacked archive) has no list: the rule is then checked by CI's checkout
  return run.status === 0 ? run.stdout.split('\n').filter(Boolean) : [];
}

// The code-only rules (AGENTS, "Architecture" and "Privacy"): the owner's blueprint text and big files never enter
// this public repository; invented ones live in test/ and examples/ only.
const DATA_FILE = /(?:^|\/)(?:blueprint|version|bom|wiring|layout|images|evaluation|part|inputs)\.json$/;
const BIG_FILE = /\.(?:stl|3mf|step|stp|glb|pdf|jpe?g|heic|dxf)$/i;
// docs/work/ is the backlog's own layout.json, not a blueprint's
const INVENTED_HOMES = /^(?:test|examples|docs\/work)\//;

function ownerDataIn(paths: string[]): string[] {
  return paths.filter((p) => !INVENTED_HOMES.test(p) && (DATA_FILE.test(p) || BIG_FILE.test(p)));
}

test('the repository tracks no blueprint text and no big file outside test/ and examples/', () => {
  assert.deepEqual(ownerDataIn(tracked()), []);
});

test('a blueprint, a BOM, a wiring file, an STL or a PDF outside the invented homes is refused', () => {
  const breaches = [
    'blueprints/aos/blueprint.json',
    'v1/bom.json',
    'wiring.json',
    'parts/rib/part.json',
    'files/rib.STL',
    'docs/manual.pdf',
    'photos/build.jpg',
    'model.3mf',
    'frame.step',
    'body.glb',
  ];
  assert.deepEqual(ownerDataIn(breaches), breaches);
  assert.deepEqual(
    ownerDataIn(['test/fixtures/bom.json', 'examples/rib.stl', 'src/mcp.ts', 'docs/rules-enforced.json']),
    [],
  );
});

test('docs/BACKLOG.md is built, never committed: edit docs/work/ and run npm run work:build', () => {
  const breaches = (paths: string[]) => paths.filter((p) => p === 'docs/BACKLOG.md');
  assert.deepEqual(breaches(tracked()), []);
  assert.deepEqual(breaches(['docs/BACKLOG.md', 'docs/BACKLOG-RULES.md']), ['docs/BACKLOG.md']);
});

// `src/` runs under Node's type stripping (AGENTS, "Architecture"): only erasable syntax.
const ERASABLE = {
  enum: /^\s*(?:export\s+)?(?:declare\s+)?(?:const\s+)?enum\s+\w+/m,
  namespace: /^\s*(?:export\s+)?(?:declare\s+)?(?:namespace|module)\s+[\w.]+\s*\{/m,
  'parameter property': /\bconstructor\s*\([^)]*\b(?:public|private|protected|readonly)\s+\w+/,
};

function notErasable(source: string): string[] {
  return Object.entries(ERASABLE)
    .filter(([, re]) => re.test(source))
    .map(([kind]) => kind);
}

test('src/ holds no enum, namespace or parameter property, and tsconfig keeps erasableSyntaxOnly on', () => {
  assert.match(read('tsconfig.json'), /"erasableSyntaxOnly"\s*:\s*true/);
  for (const file of readdirSync(join(root, 'src')).filter((f) => f.endsWith('.ts')))
    assert.deepEqual(notErasable(read(`src/${file}`)), [], `src/${file}`);
});

test('an enum, a namespace and a constructor parameter property are refused', () => {
  assert.deepEqual(notErasable('export enum Side { Left, Right }'), ['enum']);
  assert.deepEqual(notErasable('declare const enum Side { Left }'), ['enum']);
  assert.deepEqual(notErasable('export namespace Parts {\n  export const a = 1;\n}'), ['namespace']);
  assert.deepEqual(notErasable('class A {\n  constructor(private id: string) {}\n}'), ['parameter property']);
  assert.deepEqual(notErasable('class A {\n  id: string;\n  constructor(id: string) {\n    this.id = id;\n  }\n}'), []);
  assert.deepEqual(notErasable('// enum Side is not used\nexport type Side = "left" | "right";'), []);
});

// A blueprint stores the drawing, never a build's state (AGENTS, "Architecture"): a build's damage, crash or
// condition is FPVBuddy's, so no schema has a field for it.
const BUILD_STATE = ['damaged', 'crashed', 'crash', 'condition', 'broken', 'status_of_build', 'build', 'builds'];
const HEX = 'a'.repeat(64);
const PARSERS: { name: string; parse: (input: unknown) => Result<unknown>; valid: Record<string, unknown> }[] = [
  { name: 'blueprint.json', parse: parseBlueprint, valid: { schema: 1, id: 'toy-glider', name: 'Toy glider' } },
  { name: 'version.json', parse: parseVersion, valid: { schema: 1, id: '1.0', status: 'draft' } },
  {
    name: 'part.json',
    parse: parsePart,
    valid: {
      schema: 1,
      id: 'wing-rib',
      name: 'Wing rib',
      revisions: [{ revision: 1, files: [{ sha256: `sha256:${HEX}`, name: 'rib.stl' }] }],
    },
  },
];

const refused = (result: Result<unknown>, field: string): boolean =>
  !result.ok && (result as { problems: Problems }).problems.some((p) => p.includes(`${field}: unknown field`));

test('no schema has a field for a build’s state', () => {
  for (const { name, parse, valid } of PARSERS) {
    assert.equal(parse(valid).ok, true, `${name}: the invented example is valid`);
    for (const field of BUILD_STATE)
      assert.ok(refused(parse({ ...valid, [field]: true }), field), `${name} accepts "${field}"`);
  }
  const row = { kind: 'bought', model: 'Invented servo X1', qty: 1 };
  assert.equal(parseBom({ schema: 1, rows: [row] }).ok, true);
  for (const field of BUILD_STATE)
    assert.ok(
      refused(parseBom({ schema: 1, rows: [{ ...row, [field]: true }] }), field),
      `a BOM row accepts "${field}"`,
    );
  assert.ok(refused(parseBom({ schema: 1, rows: [row], damaged: true }), 'damaged'));
});

// A format change brings its docs in the same PR (AGENTS, "Adding things"): every field a schema accepts is named in
// the format document, README.md, "The folder format".
function fieldsOf(schemas: string): string[] {
  const fields = new Set<string>();
  for (const [, lists] of schemas.matchAll(/checkKeys\(\s*\w+,\s*[^,]+,\s*(\[[^\]]*\]\s*,\s*\[[^\]]*\])/g))
    for (const [, name] of lists.matchAll(/'([A-Za-z0-9]+)'/g)) fields.add(name);
  return [...fields].sort();
}

const undocumented = (schemas: string, docs: string): string[] =>
  fieldsOf(schemas).filter((f) => !new RegExp(`\\b${f}\\b`).test(docs));

test('every field the schemas accept is in the format document', () => {
  assert.ok(fieldsOf(read('src/schemas.ts')).length > 40, 'the fields were found');
  assert.deepEqual(undocumented(read('src/schemas.ts'), read('README.md')), []);
});

test('a schema field the format document does not name is refused', () => {
  const schemas = "checkKeys(input, '', ['schema', 'id'], ['description', 'weightGrams'], problems);";
  assert.deepEqual(fieldsOf(schemas), ['description', 'id', 'schema', 'weightGrams']);
  assert.deepEqual(undocumented(schemas, 'A blueprint has a schema, an id and a description.'), ['weightGrams']);
  assert.deepEqual(undocumented(schemas, 'It has a schema, an id, a description and its weightGrams.'), []);
});

// An MCP tool has a validated input, a test and a line in the README, and a write tool is marked destructive
// (AGENTS, "Adding things").
type Tool = {
  name: string;
  inputSchema?: { additionalProperties?: unknown };
  annotations?: { destructiveHint?: unknown };
};

function toolBreaches(tools: Tool[], writes: Set<string>, readme: string, tests: string): string[] {
  const out: string[] = [];
  for (const { name, inputSchema, annotations } of tools) {
    if (!readme.includes(`\`${name}`)) out.push(`${name}: no line in the README`);
    if (!tests.includes(name)) out.push(`${name}: no test names it`);
    if (inputSchema?.additionalProperties !== false) out.push(`${name}: its input accepts fields it does not list`);
    if (writes.has(name) && annotations?.destructiveHint !== true)
      out.push(`${name}: a write tool not marked destructive`);
    if (!writes.has(name) && annotations?.destructiveHint === true) out.push(`${name}: a read tool marked destructive`);
  }
  return out;
}

test('every MCP tool is in the README and a test, validates its input, and a write tool is destructive', () => {
  const tests = readdirSync(join(root, 'test'))
    .filter((f) => f.endsWith('.test.ts') && f !== 'repo-rules.test.ts')
    .map((f) => read(`test/${f}`))
    .join('\n');
  assert.ok(TOOLS.length >= 9);
  assert.deepEqual(toolBreaches(TOOLS as Tool[], WRITE_NAMES, read('README.md'), tests), []);
});

test('a tool with no README line, no test, an open input or a write tool not destructive is refused', () => {
  const tools: Tool[] = [
    { name: 'new_read', inputSchema: { additionalProperties: false } },
    { name: 'new_write', inputSchema: {}, annotations: { destructiveHint: false } },
  ];
  assert.deepEqual(toolBreaches(tools, new Set(['new_write']), 'nothing here', 'nothing here'), [
    'new_read: no line in the README',
    'new_read: no test names it',
    'new_write: no line in the README',
    'new_write: no test names it',
    'new_write: its input accepts fields it does not list',
    'new_write: a write tool not marked destructive',
  ]);
  const ok = toolBreaches(
    [{ name: 'new_write', inputSchema: { additionalProperties: false }, annotations: { destructiveHint: true } }],
    new Set(['new_write']),
    '- `new_write {a}`: it writes',
    'call new_write',
  );
  assert.deepEqual(ok, []);
});

// "Bricks first": check:conventions refuses a part built by hand, so a missing one starts in Bricks. Run over an invented project.
test('a UI part built by hand is refused: it comes from Bricks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bricks-first-'));
  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const check = () => spawnSync(process.execPath, ['tools/check-conventions.mjs'], { cwd: dir, encoding: 'utf8' });
  const page = (template: string) =>
    `import { Component } from '@angular/core';\n@Component({ selector: 'app-page', template: '${template}' })\nexport class Page {}\n`;
  try {
    for (const f of ['check-conventions.mjs', 'convention-imports.mjs', 'library-styles.mjs', 'literal-colours.mjs'])
      put(`tools/${f}`, readFileSync(join(root, 'tools', f), 'utf8'));
    symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
    put('package.json', '{ "dependencies": { "@angular/core": "22.0.0", "@voidbrain/bricks": "0.41.0" } }');
    put('.harness.json', '{}');
    put('src/main.ts', "import { Page } from './app/page';\nvoid Page;\n");
    put('src/app/page.ts', page('<bx-button>Go</bx-button>'));
    const clean = check();
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
    put('src/app/page.ts', page('<button>Go</button>'));
    const breach = check();
    assert.equal(breach.status, 1, breach.stdout);
    assert.match(breach.stdout + breach.stderr, /page\.ts: 1 hand-built button: use the shared UI library/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
