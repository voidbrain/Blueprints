// B-015: gives a test file's process, and every process it starts, one temporary folder of its own, removed when the
// process exits. A folder a test forgets, or cannot remove because it failed, goes with it. The npm scripts that run
// tests load it with --import (as NERV does, nerv:B-596). A process that is killed still leaves its one folder.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Set for the processes a test starts: they share its folder.
if (!process.env['BLUEPRINTS_TEST_TEMP']) {
  const folder = mkdtempSync(join(tmpdir(), 'bt-'));
  Object.assign(process.env, { TMPDIR: folder, TEMP: folder, TMP: folder, BLUEPRINTS_TEST_TEMP: folder });
  process.once('exit', () => rmSync(folder, { recursive: true, force: true }));
}
