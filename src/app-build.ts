// The build file app.json names (F-028-T03, nerv:F-265-T02, "Update"). From the installed copy, with HOME, PATH and LANG
// only: `<node> <version folder>/src/app-build.ts <new folder> <commit>`. The checkout is only read: the commit is taken
// out of it into a temporary folder and built there.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { fillCopy, versionOf } from './app-install.ts';

function run(command: string, args: string[], cwd: string): void {
  const { status, error } = spawnSync(command, args, { cwd, stdio: ['ignore', 'inherit', 'inherit'] });
  if (status !== 0) throw new Error(`${command} ${args.join(' ')} failed${error ? `: ${error.message}` : ''}`);
}

function build(folder: string, commit: string): void {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`${commit} is not a commit: give its 40 characters`);
  if (existsSync(folder) && readdirSync(folder).length > 0) throw new Error(`${folder} is not empty`);
  const before = JSON.parse(readFileSync(join(import.meta.dirname, '../app.json'), 'utf8')) as {
    source: { checkout: string };
  };
  // The real path: on macOS /tmp is a link, and build tools compare paths.
  const temp = realpathSync(mkdtempSync(join(tmpdir(), 'blueprints-build-')));
  try {
    const source = join(temp, 'source');
    mkdirSync(source);
    const archive = join(temp, 'source.tar');
    run('git', ['archive', '--format=tar', `--output=${archive}`, commit], before.source.checkout);
    run('tar', ['-xf', archive], source);
    run('npm', ['ci'], source);
    run('npm', ['run', 'build:web'], source);
    const app = { ...before, version: versionOf(source, commit), source: { ...before.source, commit } };
    try {
      fillCopy(source, folder, app);
    } catch (error) {
      rmSync(folder, { recursive: true, force: true });
      throw error;
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

const [folder, commit] = process.argv.slice(2);
try {
  if (!folder || !commit) throw new Error('usage: node app-build.ts <new folder> <commit>');
  build(resolve(folder), commit);
} catch (error) {
  process.stderr.write(`${(error as Error).message}\n`);
  process.exitCode = 1;
}
