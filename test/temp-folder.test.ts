// B-015: what a test leaves in the temporary folder goes when its file ends, also when the test fails.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  scripts: Record<string, string>;
};

for (const name of ['test', 'test:coverage', 'test:axe']) {
  test(`npm run ${name} leaves no folder of a test that forgot it`, (t) => {
    const root = mkdtempSync(join(tmpdir(), 'bp-temp-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const preloads = scripts[name]!.match(/--import[ =]\S+/g) ?? [];
    // As a run starts outside any other: no folder of its own yet, and not a child of this test run.
    const env: NodeJS.ProcessEnv = { ...process.env, TMPDIR: root, TEMP: root, TMP: root };
    delete env['BLUEPRINTS_TEST_TEMP'];
    delete env['NODE_TEST_CONTEXT'];
    const run = spawnSync(
      process.execPath,
      ['--test', ...preloads.flatMap((flag) => flag.split(/[ =]/)), 'test/fixtures/leaves-folder.probe.ts'],
      { cwd: join(import.meta.dirname, '..'), env, encoding: 'utf8' },
    );
    assert.match(run.stdout, /made .*bp-left-/, 'the probe made its folder');
    assert.deepEqual(readdirSync(root), []);
  });
}
