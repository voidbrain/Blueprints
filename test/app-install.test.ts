// The installed page (F-028-T01): install, start, stop and uninstall with a stand-in launchctl and a scratch home. The
// stand-in starts the program the launchd file names, with nothing from this shell, as launchd does.
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';

import { install, start, stop, uninstall, type AppOptions } from '../src/app-install.ts';

const ROOT = join(import.meta.dirname, '..');
const [FIRST, SECOND, THIRD] = ['1', '2', '3'].map((digit) => digit.repeat(40)) as [string, string, string];

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, '127.0.0.1', done));
  const { port } = probe.address() as AddressInfo;
  await new Promise((done) => probe.close(done));
  return port;
}

async function scratch(t: TestContext) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'blueprints app & co ')));
  const repo = join(dir, 'checkout');
  for (const part of ['src', 'package.json']) cpSync(join(ROOT, part), join(repo, part), { recursive: true });
  mkdirSync(join(repo, 'dist/web/browser'), { recursive: true });
  writeFileSync(join(repo, 'dist/web/browser/index.html'), '<title>Blueprints</title>');
  const data = join(dir, 'my data');
  mkdirSync(join(data, 'blueprints/toy'), { recursive: true });
  writeFileSync(join(data, 'blueprints/toy/blueprint.json'), JSON.stringify({ schema: 1, id: 'toy', name: 'Toy' }));

  const mac = { commit: FIRST, dirty: '', builds: 0, child: undefined as ChildProcess | undefined, calls: [''] };
  mac.calls = [];
  const strings = (xml: string) =>
    [...xml.matchAll(/<string>(.*?)<\/string>/g)].map((m) => m[1]!.replaceAll('&amp;', '&'));
  const run: AppOptions['run'] = (command, args) => {
    mac.calls.push([command, ...args].join(' '));
    if (command === 'npm') mac.builds += 1;
    if (command === 'git') return { status: 0, stdout: args[0] === 'status' ? mac.dirty : `${mac.commit}\n` };
    if (command !== 'launchctl') return { status: 0, stdout: '' };
    if (args[0] === 'print') return { status: mac.child ? 0 : 113, stdout: '' };
    if (args[0] === 'bootout') {
      mac.child?.kill();
      mac.child = undefined;
      return { status: 0, stdout: '' };
    }
    const plist = readFileSync(args[2]!, 'utf8');
    const part = (key: string, tag: string) =>
      new RegExp(`<key>${key}</key>\\s*<${tag}>([\\s\\S]*?)</${tag}>`).exec(plist)![1]!;
    const [node, ...program] = strings(part('ProgramArguments', 'array'));
    const env = part('EnvironmentVariables', 'dict');
    const names = [...env.matchAll(/<key>(.*?)<\/key>/g)].map((m) => m[1]!);
    const values = strings(env);
    mac.child = spawn(node!, program, {
      env: Object.fromEntries(names.map((name, i) => [name, values[i]!])),
      stdio: 'ignore',
    });
    return { status: 0, stdout: '' };
  };
  const options: AppOptions = {
    repo,
    home: join(dir, 'home'),
    data,
    label: 'com.example.blueprints-test',
    port: await freePort(),
    node: process.execPath,
    run,
    patienceMs: 5000,
  };
  t.after(() => {
    mac.child?.kill();
    rmSync(dir, { recursive: true, force: true });
  });
  const get = async (path: string) => fetch(`http://127.0.0.1:${options.port}${path}`);
  const base = join(options.home, '.blueprints');
  return { dir, repo, data, mac, options, get, base, plist: () => readFileSync(join(base, 'agent.plist'), 'utf8') };
}

const health = async (get: (path: string) => Promise<Response>) =>
  (await (await get('/app/health')).json()) as { app: string; version: string };
// Every file under a folder with its bytes, to show that nothing changed.
const contents = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort()
    .map((file) => [file, readFileSync(file, 'utf8')]);

test('one install makes a copy that runs without the checkout, on demand and on loopback', async (t) => {
  const { repo, data, options, get, base, plist } = await scratch(t);
  const before = contents(data);
  await install(options);
  rmSync(repo, { recursive: true });
  assert.deepEqual(await (await get('/api/blueprints')).json(), [{ blueprint: 'toy', name: 'Toy' }]);
  assert.match(await (await get('/')).text(), /<title>Blueprints/);
  assert.equal((await health(get)).app, 'blueprints');
  assert.deepEqual(contents(data), before, 'the data is served in place, unchanged');

  // Not in LaunchAgents: launchd does not start it at login, and does not start it again after a crash.
  assert.equal(existsSync(join(options.home, 'Library')), false);
  assert.match(plist(), /<key>RunAtLoad<\/key><true\/>/);
  assert.doesNotMatch(plist(), /KeepAlive/);
  assert.deepEqual(
    [...plist().matchAll(/^ {2}<key>(.*?)<\/key>/gm)].map((m) => m[1]),
    [
      ...['Label', 'ProgramArguments', 'WorkingDirectory', 'EnvironmentVariables', 'RunAtLoad'],
      ...['StandardOutPath', 'StandardErrorPath'],
    ],
  );
  const app = JSON.parse(readFileSync(join(base, 'app/app.json'), 'utf8'));
  assert.deepEqual(app, {
    contract: 1,
    id: 'blueprints',
    name: 'Blueprints',
    icon: '🏗️',
    what: app.what,
    version: (await health(get)).version,
    source: { checkout: repo, commit: FIRST },
    address: `http://127.0.0.1:${options.port}`,
    runs: 'on-demand',
    data: 'elsewhere',
    build: 'src/app-build.ts',
  });
  assert.deepEqual(Object.keys(app.what), ['en', 'it']);
});

test('start and stop go through launchd; a stopped page does not answer', async (t) => {
  const { mac, options, get } = await scratch(t);
  await install(options);
  mac.calls.length = 0;
  await stop(options);
  await assert.rejects(get('/'));
  await start(options);
  assert.equal((await health(get)).app, 'blueprints');
  assert.deepEqual(
    mac.calls.filter((call) => !/^launchctl (?:print|bootstrap|bootout) /.test(call)),
    [],
  );
});

test('an update adds a version beside the old one; the one before stays, older ones go', async (t) => {
  const { mac, options, get, base, plist } = await scratch(t);
  await install(options);
  const old = (await health(get)).version;
  mac.commit = SECOND;
  await install(options);
  assert.notEqual((await health(get)).version, old);
  assert.match(plist(), new RegExp(`/versions/${SECOND}/`));
  assert.deepEqual(readdirSync(base).sort(), ['agent.plist', 'app', 'logs', 'versions']);
  mac.commit = THIRD;
  await stop(options);
  await install(options);
  assert.equal(mac.child, undefined, 'it was off, so it is off again');
  assert.deepEqual(readdirSync(join(base, 'versions')).sort(), [SECOND, THIRD]);
  assert.equal(existsSync(join(base, 'app')), false);
});

test('an update that does not answer leaves the version before running', async (t) => {
  const { repo, data, mac, options, get, base, plist } = await scratch(t);
  await install(options);
  const [old, agent, before] = [(await health(get)).version, plist(), contents(data)];
  mac.commit = SECOND;
  writeFileSync(join(repo, 'src/page-server.ts'), 'process.exit(1);');
  await assert.rejects(install({ ...options, patienceMs: 1500 }), /did not answer.*The version before runs again/s);
  assert.equal((await health(get)).version, old);
  assert.equal(plist(), agent);
  assert.equal(existsSync(join(base, 'versions', SECOND)), false);
  assert.deepEqual(contents(data), before);
});

// What is on the disk when an install is killed: the launchd file may only name a version that has answered.
test('an install killed at any point leaves the version before in place, and it starts', async (t) => {
  const { dir, mac, options, get, base, plist } = await scratch(t);
  await install(options);
  const [old, agent] = [(await health(get)).version, plist()];
  mac.commit = SECOND;
  const seen: string[] = [];
  const disk = join(dir, 'as the kill left it');
  // Stops the install at its nth launchctl call that changes something. What it still does to the files after that is
  // undone, as a killed install would not have done it.
  const killedAt = async (n: number) => {
    let changes = 0;
    const run: AppOptions['run'] = (command, args, cwd) => {
      if (changes >= n) throw new Error('killed');
      if (command === 'launchctl' && args[0] !== 'print' && ++changes === n) {
        options.run(command, args, cwd);
        cpSync(base, disk, { recursive: true });
        throw new Error('killed');
      }
      return options.run(command, args, cwd);
    };
    await assert.rejects(install({ ...options, run }), /killed/);
    rmSync(base, { recursive: true });
    renameSync(disk, base);
    seen.push(/versions\/2+\//.test(plist()) ? 'new' : 'old');
    await start(options);
    const now = (await health(get)).version;
    assert.equal(now === old, seen.at(-1) === 'old', `killed at change ${n}`);
    if (seen.at(-1) === 'old') assert.equal(plist(), agent);
  };
  await killedAt(1); // the old version is stopped
  await killedAt(2); // the new one is started, and has not answered yet
  assert.deepEqual(seen, ['old', 'old']);
  await killedAt(3); // it has answered and is stopped, to start again from the launchd file that stays
  await install(options);
  assert.notEqual((await health(get)).version, old);
  assert.deepEqual(readdirSync(base).sort(), ['agent.plist', 'app', 'logs', 'versions']);
});

test('a first install killed before it answers can be made again', async (t) => {
  const { mac, options, get, base } = await scratch(t);
  const run: AppOptions['run'] = (command, args, cwd) => {
    if (command === 'launchctl' && args[0] === 'bootstrap') throw new Error('killed');
    return options.run(command, args, cwd);
  };
  await assert.rejects(install({ ...options, run }));
  assert.equal(existsSync(join(base, 'agent.plist')), false);
  writeFileSync(join(base, 'agent.plist.123.tmp'), 'half');
  await install(options);
  assert.equal((await health(get)).app, 'blueprints');
  await uninstall(options);
  assert.equal(existsSync(base), false);
  assert.equal(mac.child, undefined);
});

test('a first install that does not answer leaves nothing behind but its log', async (t) => {
  const { repo, mac, options, base } = await scratch(t);
  writeFileSync(join(repo, 'src/page-server.ts'), 'process.exit(1);');
  await assert.rejects(install({ ...options, patienceMs: 1000 }), /did not answer.*Nothing is installed/s);
  assert.equal(mac.child, undefined);
  assert.deepEqual(readdirSync(base), ['logs']);
});

test('the same version again builds nothing, and can name another data folder', async (t) => {
  const { dir, data, mac, options, get } = await scratch(t);
  await install(options);
  const other = join(dir, 'other data');
  mkdirSync(join(other, 'blueprints'), { recursive: true });
  await install({ ...options, data: other });
  assert.equal(mac.builds, 1);
  assert.deepEqual(await (await get('/api/blueprints')).json(), []);
  assert.equal(existsSync(join(data, 'blueprints/toy/blueprint.json')), true);
});

test('an install that cannot be right is refused before anything is built or stopped', async (t) => {
  const { dir, mac, options, base } = await scratch(t);
  await assert.rejects(install({ ...options, data: join(dir, 'nowhere') }), /no blueprints folder in/);
  mac.dirty = ' M src/page.ts';
  await assert.rejects(install(options), /changes that are not committed/);
  mac.dirty = '';
  const other = createServer();
  await new Promise<void>((done) => other.listen(options.port, '127.0.0.1', done));
  await assert.rejects(install(options), /port \d+ is used by another program/);
  await new Promise((done) => other.close(done));
  mkdirSync(base, { recursive: true });
  writeFileSync(join(base, 'diary.txt'), 'someone else’s');
  await assert.rejects(install(options), /\.blueprints exists and is not this app's/);
  assert.equal(mac.builds, 0);
  assert.equal(readFileSync(join(base, 'diary.txt'), 'utf8'), 'someone else’s');
});

test('another program’s ~/.blueprints is never written to or deleted', async (t) => {
  const { mac, options, base, plist } = await scratch(t);
  const theirs = {
    'an app folder': ['app/their-data.db'],
    'an app of another name': ['app/app.json'],
    'a versions folder': ['versions/2/notes.txt'],
    'a launchd file': ['agent.plist'],
    'a log': ['logs/their.log'],
  };
  for (const [what, files] of Object.entries(theirs)) {
    for (const file of files) {
      mkdirSync(join(base, file, '..'), { recursive: true });
      writeFileSync(join(base, file), '{"id":"theirs"}');
    }
    const before = contents(base);
    await assert.rejects(install(options), /is not this app's/, what);
    await assert.rejects(uninstall(options), /is not this app's/, what);
    assert.deepEqual(contents(base), before, what);
    rmSync(base, { recursive: true });
  }
  assert.equal(mac.builds, 0);

  // This app's launchd file proves the folder it runs from, and nothing beside it.
  await install(options);
  mac.commit = SECOND;
  await install(options);
  rmSync(join(base, 'app/app.json'));
  await assert.rejects(uninstall(options), /is not this app's: look at .*\/app first/);
  rmSync(join(base, 'app'), { recursive: true });
  // The label alone proves nothing: the file must run from that folder.
  const agent = plist();
  mkdirSync(join(base, 'app'));
  writeFileSync(join(base, 'app/their-data.db'), 'theirs');
  const elsewhere = agent.replaceAll(join(base, 'versions', SECOND).replaceAll('&', '&amp;'), '/elsewhere');
  assert.notEqual(elsewhere, agent);
  writeFileSync(join(base, 'agent.plist'), elsewhere);
  await assert.rejects(uninstall(options), /is not this app's: look at .*\/app first/);
  writeFileSync(join(base, 'agent.plist'), agent);
  rmSync(join(base, 'app'), { recursive: true });
  // Nor is a link followed, whatever it leads to.
  symlinkSync(join(base, 'versions', SECOND), join(base, 'app'));
  await assert.rejects(uninstall(options), /is not this app's/);
  rmSync(join(base, 'app'));
  writeFileSync(join(base, 'versions.txt'), 'theirs');
  mkdirSync(join(base, 'versions/mine'), { recursive: true });
  const before = contents(base);
  mac.commit = THIRD;
  await assert.rejects(install(options), /is not this app's/);
  await assert.rejects(uninstall(options), /is not this app's/);
  assert.deepEqual(contents(base), before);
  assert.notEqual(mac.child, undefined, 'it still runs');
});

test('what macOS or a killed write leaves in the folder blocks nothing', async (t) => {
  const { mac, options, get, base } = await scratch(t);
  await install(options);
  mac.commit = SECOND;
  await install(options);
  for (const name of ['.DS_Store', 'agent.plist.123.tmp', 'versions/.DS_Store', 'logs/.DS_Store'])
    writeFileSync(join(base, name), 'x');
  mkdirSync(join(base, 'versions', `${THIRD}.new`));
  mac.commit = THIRD;
  await install(options);
  assert.match((await health(get)).version, /\+3{7}$/);
  await uninstall(options);
  assert.equal(existsSync(base), false);
});

test('a first install killed while it copies can be made again, or taken away', async (t) => {
  const { repo, options, get, base } = await scratch(t);
  const page = join(repo, 'dist/web/browser');
  rmSync(page, { recursive: true }); // the copy ends halfway
  for (const next of [uninstall, install]) {
    await assert.rejects(install(options), /ENOENT/);
    assert.equal(existsSync(join(base, 'app.new')), true);
    if (next === install) {
      mkdirSync(page);
      writeFileSync(join(page, 'index.html'), '<title>Blueprints</title>');
    }
    await next(options);
    assert.equal(existsSync(join(base, 'app.new')), false);
  }
  assert.equal((await health(get)).app, 'blueprints');
});

test('a data folder inside or around ~/.blueprints is refused, also through a link', async (t) => {
  const { dir, mac, options, base } = await scratch(t);
  await install(options);
  const inside = join(base, 'versions/data');
  mkdirSync(join(inside, 'blueprints'), { recursive: true });
  writeFileSync(join(inside, 'blueprints/note.txt'), 'mine');
  symlinkSync(inside, join(dir, 'link'));
  mac.commit = SECOND;
  mkdirSync(join(options.home, 'blueprints'));
  for (const data of [inside, join(dir, 'link'), options.home])
    await assert.rejects(install({ ...options, data }), /data folder and .* may not hold one another/);
  assert.equal(readFileSync(join(inside, 'blueprints/note.txt'), 'utf8'), 'mine');
});

test('a port taken in the middle of an update leaves the version before installed', async (t) => {
  const { mac, options, get, base, plist } = await scratch(t);
  await install(options);
  const [old, agent] = [(await health(get)).version, plist()];
  mac.commit = SECOND;
  const thief = createServer((socket) => socket.destroy());
  t.after(() => thief.close());
  let stops = 0;
  const run: AppOptions['run'] = (command, args, cwd) => {
    const answer = options.run(command, args, cwd);
    if (args[0] === 'bootout' && ++stops === 2) {
      spawnSync('sleep', ['0.5']); // until the program has ended
      thief.listen(options.port, '127.0.0.1');
    }
    return answer;
  };
  await assert.rejects(
    install({ ...options, run, patienceMs: 1000 }),
    /port \d+ still answers.*The version before is installed again, but does not run/s,
  );
  assert.equal(plist(), agent);
  assert.equal(existsSync(join(base, 'versions', SECOND)), false);
  await new Promise((done) => thief.close(done));
  await start(options);
  assert.equal((await health(get)).version, old);
});

test('a copy that is gone is said plainly, installed again or taken away', async (t) => {
  const { options, get, base } = await scratch(t);
  await install(options);
  await stop(options);
  rmSync(join(base, 'app'), { recursive: true });
  await assert.rejects(start(options), /not complete: install it again/);
  mkdirSync(join(base, 'app'));
  writeFileSync(join(base, 'app/app.json'), '');
  await assert.rejects(start(options), /not complete: install it again/);
  await install(options);
  assert.equal((await health(get)).app, 'blueprints');
  // An uninstall that ended halfway: the launchd file goes first and app.json last.
  await stop(options);
  rmSync(join(base, 'agent.plist'));
  rmSync(join(base, 'app/src'), { recursive: true });
  await install(options);
  assert.equal((await health(get)).app, 'blueprints');
  rmSync(join(base, 'app/app.json'));
  await uninstall(options);
  assert.equal(existsSync(base), false);
});

test('an uninstall that ends halfway leaves nothing that starts, and a copy that still says whose it is', async (t) => {
  const { options, base } = await scratch(t);
  await install(options);
  chmodSync(join(base, 'app/src'), 0o555); // its files cannot be deleted
  await assert.rejects(uninstall(options), /EACCES|ENOTEMPTY/);
  chmodSync(join(base, 'app/src'), 0o755);
  assert.equal(existsSync(join(base, 'agent.plist')), false);
  assert.equal(existsSync(join(base, 'app/app.json')), true);
  await uninstall(options);
  assert.equal(existsSync(base), false);
});

test('an uninstall stops it, removes the copy and leaves the data', async (t) => {
  const { data, mac, options, get, base } = await scratch(t);
  await install(options);
  const before = contents(data);
  await uninstall(options);
  assert.equal(mac.child, undefined);
  await assert.rejects(get('/'));
  assert.equal(existsSync(base), false);
  assert.deepEqual(contents(data), before);
});
