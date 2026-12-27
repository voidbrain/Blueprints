// The installed copy's build file (F-028-T03): NERV's Update button runs it as `<node> <version folder>/<build file>
// <new folder> <commit>`. The checkout is an invented repository with a build of its own; git, tar and npm are the real
// ones, and the invented package has no dependencies, so nothing is downloaded.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';

const ROOT = join(import.meta.dirname, '..');

type App = { version: string; source: { checkout: string; commit: string }; build: string };
const appOf = (folder: string) => JSON.parse(readFileSync(join(folder, 'app.json'), 'utf8')) as App;

// Every file under a folder with its bytes, to show that nothing changed.
const contents = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort()
    .map((file) => [file, readFileSync(file, 'base64')]);

// A checkout that stands on its first commit with a change of its own, and a copy installed from that commit.
function scratch(t: TestContext) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'blueprints build & co ')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const checkout = join(dir, 'checkout');
  const git = (...args: string[]) => {
    const who = ['-c', 'user.name=Example', '-c', 'user.email=example@example.com', '-c', 'commit.gpgsign=false'];
    // Without this shell's GIT_DIR and the like, which would name another repository.
    const env = { HOME: dir, PATH: process.env['PATH'] };
    const { status, stdout, stderr } = spawnSync('git', [...who, ...args], { cwd: checkout, encoding: 'utf8', env });
    assert.equal(status, 0, stderr);
    return stdout.trim();
  };
  const commit = (version: string, build: string) => {
    const pack = { name: 'invented', version, type: 'module', scripts: { 'build:web': 'node build.mjs' } };
    writeFileSync(join(checkout, 'package.json'), JSON.stringify(pack));
    const lock = { name: 'invented', version, lockfileVersion: 3, packages: { '': { name: 'invented', version } } };
    writeFileSync(join(checkout, 'package-lock.json'), JSON.stringify(lock));
    writeFileSync(join(checkout, 'build.mjs'), build);
    writeFileSync(join(checkout, 'src/invented.ts'), `export const version = '${version}';\n`);
    git('add', '.');
    git('commit', '--quiet', '-m', version);
    return git('rev-parse', 'HEAD');
  };
  const page = (title: string) =>
    `import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('dist/web/browser', { recursive: true });
writeFileSync('dist/web/browser/index.html', '<title>${title}</title>');`;

  mkdirSync(checkout);
  cpSync(join(ROOT, 'src'), join(checkout, 'src'), { recursive: true });
  git('init', '--quiet', '--template=');
  const first = commit('1.0.0', page('First'));
  const second = commit('1.1.0', page('Second'));
  const broken = commit('1.2.0', 'process.exit(1);');
  git('checkout', '--quiet', '--detach', first);
  writeFileSync(join(checkout, 'src/invented.ts'), 'not committed');

  const home = join(dir, 'home');
  const installed = join(home, '.blueprints/app');
  cpSync(join(ROOT, 'src'), join(installed, 'src'), { recursive: true });
  cpSync(join(checkout, 'package.json'), join(installed, 'package.json'));
  // A name, an icon and a field that this code does not write: an update keeps them all.
  const app = {
    ...{ contract: 1, id: 'blueprints', name: 'My designs', icon: '🧩', version: `1.0.0+${first.slice(0, 7)}` },
    ...{ source: { checkout, commit: first }, address: 'http://127.0.0.1:4391', build: 'src/app-build.ts', later: [1] },
  };
  writeFileSync(join(installed, 'app.json'), JSON.stringify(app));

  const temp = join(dir, 'temp');
  mkdirSync(temp);
  const build = (folder: string, of: string) =>
    spawnSync(process.execPath, [join(installed, app.build), folder, of], {
      cwd: dir,
      encoding: 'utf8',
      // What NERV gives it, and TMPDIR only so that the test sees what is left there.
      env: { HOME: home, PATH: process.env['PATH'], LANG: 'en_US.UTF-8', TMPDIR: temp },
    });
  // npm keeps a cache of its own there (node-compile-cache): not the build's.
  const left = () => readdirSync(temp).filter((name) => name !== 'node-compile-cache');
  const versions = join(home, '.blueprints/versions');
  return { dir, checkout, installed, app, second, broken, left, versions, build };
}

test('it builds the named commit beside the running version, and the checkout stays as it was', async (t) => {
  const { dir, checkout, installed, app, second, left, versions, build } = scratch(t);
  const before = [contents(checkout), contents(installed)];
  const folder = join(versions, second);
  const { status, stderr } = build(folder, second);
  assert.equal(status, 0, stderr);
  assert.deepEqual([contents(checkout), contents(installed)], before);
  assert.deepEqual(left(), [], 'the temporary folder is gone');

  assert.deepEqual(appOf(folder), {
    ...app,
    version: `1.1.0+${second.slice(0, 7)}`,
    source: { checkout, commit: second },
  });
  assert.deepEqual(readdirSync(folder).sort(), ['app.json', 'package.json', 'page', 'src']);
  assert.match(readFileSync(join(folder, 'src/invented.ts'), 'utf8'), /1\.1\.0/);
  assert.equal(existsSync(join(folder, app.build)), true, 'the next update can be made from it');

  // The page's service runs from the new folder, without the checkout.
  rmSync(checkout, { recursive: true });
  mkdirSync(join(dir, 'data/blueprints'), { recursive: true });
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, '127.0.0.1', done));
  const { port } = probe.address() as AddressInfo;
  await new Promise((done) => probe.close(done));
  const env = {
    BLUEPRINTS_DATA: join(dir, 'data'),
    BLUEPRINTS_PAGE: join(folder, 'page'),
    BLUEPRINTS_PORT: String(port),
  };
  const service = spawn(process.execPath, [join(folder, 'src/page-server.ts')], { env, stdio: 'ignore' });
  t.after(() => service.kill());
  const get = async (path: string) => {
    for (let tries = 0; ; tries++)
      try {
        return await fetch(`http://127.0.0.1:${port}${path}`);
      } catch (error) {
        if (tries === 50) throw error;
        await wait(100);
      }
  };
  const health = (await (await get('/app/health')).json()) as { version: string };
  assert.equal(health.version, `1.1.0+${second.slice(0, 7)}`);
  assert.match(await (await get('/')).text(), /<title>Second/);
});

test('an empty new folder is filled; one that holds something is refused and left alone', (t) => {
  const { second, versions, build } = scratch(t);
  const folder = join(versions, second);
  mkdirSync(folder, { recursive: true });
  assert.equal(build(folder, second).status, 0);
  const before = contents(folder);
  const again = build(folder, second);
  assert.equal(again.status, 1);
  assert.match(again.stderr, /is not empty/);
  assert.deepEqual(contents(folder), before);
});

test('a build that fails says why and leaves no new folder', (t) => {
  const { checkout, broken, left, versions, build } = scratch(t);
  const before = contents(checkout);
  const cases: [string, RegExp][] = [
    [broken, /npm run build:web failed/],
    ['f'.repeat(40), /git .*failed/],
    ['main', /is not a commit/],
    ['--output=x', /is not a commit/],
  ];
  for (const [commit, why] of cases) {
    const folder = join(versions, 'next');
    const { status, stderr } = build(folder, commit);
    assert.equal(status, 1, commit);
    assert.match(stderr, why);
    assert.equal(existsSync(folder), false, commit);
    assert.deepEqual(left(), [], commit);
  }
  assert.deepEqual(contents(checkout), before);
});
