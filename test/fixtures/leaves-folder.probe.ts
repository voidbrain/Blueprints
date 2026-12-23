// B-015: a test that fails and never removes its temporary folder. Not part of the suite; test/temp-folder.test.ts runs it.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

test('leaves a folder', () => {
  const folder = mkdtempSync(join(tmpdir(), 'bp-left-'));
  writeFileSync(join(folder, 'file.txt'), 'invented');
  throw new Error(`made ${folder}`);
});
