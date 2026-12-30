import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { test } from 'node:test';

import { HEX64, SHA256, sha256Of, SLUG, STORED_FILE, VERSION_ID } from '../src/patterns.ts';
import { SLUG as storeSlug, VERSION_ID as storeVersionId } from '../src/store.ts';
import { sha256Of as validateSha256Of } from '../src/validate.ts';

const SRC_DIR = join(import.meta.dirname, '..', 'src');

const LITERALS: [string, string][] = [
  ['SLUG', `/${SLUG.source}/`],
  ['VERSION_ID', `/${VERSION_ID.source}/`],
  ['HEX64', `/${HEX64.source}/`],
  ['SHA256', `/${SHA256.source}/`],
  ['STORED_FILE', `/${STORED_FILE.source}/`],
  ['STORED_FILE', `/${STORED_FILE.source.replace(/[()]/g, '')}/`],
];

const DEFINITIONS: [string, RegExp][] = [
  ['SLUG', /\b(?:const|let|var)\s+SLUG\b/],
  ['VERSION_ID', /\b(?:const|let|var)\s+VERSION_ID\b/],
  ['HEX64', /\b(?:const|let|var)\s+HEX64\b/],
  ['SHA256', /\b(?:const|let|var)\s+SHA256\b/],
  ['STORED_FILE', /\b(?:const|let|var)\s+STORED_FILE\b/],
  [
    'sha256Of',
    /\b(?:function\s+sha256Of|(?:const|let|var)\s+sha256Of)\b|`sha256:\$\{createHash\(['"]sha256['"]\)\.update\([^)]+\)\.digest\(['"]hex['"]\)\}`/,
  ],
];

function tsFilesIn(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...tsFilesIn(path));
    else if (entry.isFile() && entry.name.endsWith('.ts')) files.push(path);
  }
  return files.sort();
}

function duplicatePatternsIn(code: string): string[] {
  const uncommented = code.replace(/^\s*\/\/.*$/gm, '');
  const found = new Set<string>();
  for (const [name, literal] of LITERALS) {
    if (uncommented.includes(literal)) found.add(name);
  }
  for (const [name, pattern] of DEFINITIONS) {
    if (pattern.test(uncommented)) found.add(name);
  }
  return [...found];
}

test('no file in src/ other than src/patterns.ts defines the shared patterns again', () => {
  const problems: string[] = [];
  for (const file of tsFilesIn(SRC_DIR)) {
    const rel = relative(SRC_DIR, file).split(sep).join('/');
    if (rel === 'patterns.ts') continue;
    const text = readFileSync(file, 'utf8');
    for (const name of duplicatePatternsIn(text)) {
      problems.push(`src/${rel}: defines ${name} again (import from ./patterns.ts)`);
    }
  }
  assert.deepEqual(problems, []);
});

test('duplicatePatternsIn catches a copy of each shared pattern', () => {
  assert.deepEqual(duplicatePatternsIn('const S = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;\n'), ['SLUG']);
  assert.deepEqual(duplicatePatternsIn('const V = /^\\d+(?:\\.\\d+)*$/;\n'), ['VERSION_ID']);
  assert.deepEqual(duplicatePatternsIn('const H = /^[0-9a-f]{64}$/;\n'), ['HEX64']);
  assert.deepEqual(duplicatePatternsIn('const S = /^sha256:[0-9a-f]{64}$/;\n'), ['SHA256']);
  assert.deepEqual(duplicatePatternsIn('const F = /^([0-9a-f]{64})\\.[a-z0-9]{1,10}$/;\n'), ['STORED_FILE']);
  assert.deepEqual(duplicatePatternsIn('/^[0-9a-f]{64}\\.[a-z0-9]{1,10}$/.test(name);\n'), ['STORED_FILE']);
  assert.deepEqual(duplicatePatternsIn('function sha256Of(bytes: Buffer): string { return ""; }\n'), ['sha256Of']);
  assert.deepEqual(
    duplicatePatternsIn("const h = (b: Buffer) => `sha256:${createHash('sha256').update(b).digest('hex')}`;\n"),
    ['sha256Of'],
  );
});

test('shared patterns work and stay re-exported from store.ts and validate.ts', () => {
  const hex = 'a'.repeat(64);
  assert.equal(SLUG.test('toy-glider-1'), true);
  assert.equal(SLUG.test('Toy-Glider'), false);
  assert.equal(VERSION_ID.test('5.10'), true);
  assert.equal(VERSION_ID.test('v5.10'), false);
  assert.equal(HEX64.test(hex), true);
  assert.equal(HEX64.test('a'.repeat(63)), false);
  assert.equal(SHA256.test(`sha256:${hex}`), true);
  assert.equal(SHA256.test(hex), false);
  assert.equal(STORED_FILE.exec(`${hex}.stl`)?.[1], hex);
  assert.equal(STORED_FILE.test(`${hex}.stl.123.tmp`), false);
  assert.equal(sha256Of(Buffer.from('')), 'sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(storeSlug, SLUG);
  assert.equal(storeVersionId, VERSION_ID);
  assert.equal(validateSha256Of, sha256Of);
});
