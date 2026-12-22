// The page as an installed app (F-028-T01), as NERV's app contract asks (nerv:F-265-T02): a built copy in
// ~/.blueprints that launchd starts on demand, without a terminal, npm or this checkout. The owner's data folder is
// served where it is; nothing here reads or writes it.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

import { writeAtomic } from './atomic.ts';

export const APP_LABEL = 'com.voidbrain.blueprints';
export const APP_PORT = 4340;

export type AppOptions = {
  /** The checkout the copy is made from. */
  repo: string;
  /** The user's home: `.blueprints/` lives in it. */
  home: string;
  /** The data folder, served in place. */
  data: string;
  label: string;
  port: number;
  node: string;
  run: (command: string, args: string[], cwd?: string) => { status: number | null; stdout: string };
  /** How long launchd and the page may take to answer. */
  patienceMs: number;
};

const pathsOf = (home: string) => {
  const base = join(home, '.blueprints');
  return {
    base,
    first: join(base, 'app'),
    versions: join(base, 'versions'),
    // What launchd starts: it only ever names a version that has answered, so a killed install changes nothing.
    agent: join(base, 'agent.plist'),
    // The version an install is trying.
    trial: join(base, 'agent.trial.plist'),
  };
};

// A killed install may leave its trial file or a half-written launchd file.
const isOurs = (name: string) => ['app', 'versions', 'logs'].includes(name) || /^agent\..*(?:plist|tmp)$/.test(name);

// Homebrew removes Cellar/node/<version> at an upgrade; its opt/node link moves to the new one.
function stableNode(node: string): string {
  const link = node.replace(/\/Cellar\/([^/]+)\/[^/]+\/bin\/node$/, '/opt/$1/bin/node');
  return existsSync(link) ? link : node;
}

const escapeXml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function agentOf(options: AppOptions, version: string): string {
  const { base } = pathsOf(options.home);
  const text = (value: string) => `<string>${escapeXml(value)}</string>`;
  const env = {
    BLUEPRINTS_DATA: options.data,
    BLUEPRINTS_PAGE: join(version, 'page'),
    BLUEPRINTS_PORT: String(options.port),
  };
  const variables = Object.entries(env).map(([key, value]) => `<key>${key}</key>${text(value)}`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key>${text(options.label)}
  <key>ProgramArguments</key><array>${text(stableNode(options.node))}${text(join(version, 'src/page-server.ts'))}</array>
  <key>WorkingDirectory</key>${text(base)}
  <key>EnvironmentVariables</key><dict>${variables.join('')}</dict>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key>${text(join(base, 'logs/page.log'))}
  <key>StandardErrorPath</key>${text(join(base, 'logs/page.log'))}
</dict></plist>
`;
}

type AppFile = { version: string; source: { commit: string } };
const appFile = (version: string): AppFile => JSON.parse(readFileSync(join(version, 'app.json'), 'utf8')) as AppFile;

// The version folder the launchd file starts.
function currentVersion(home: string): string | undefined {
  const { agent, first, versions } = pathsOf(home);
  if (!existsSync(agent)) return undefined;
  const text = readFileSync(agent, 'utf8');
  const commit = /\/versions\/([0-9a-f]{40})\/src\/page-server\.ts</.exec(text)?.[1];
  return commit ? join(versions, commit) : first;
}

function build({ repo, port, run }: AppOptions, folder: string, commit: string): void {
  if (run('npm', ['run', 'build:web'], repo).status !== 0) throw new Error('npm run build:web failed');
  const next = `${folder}.new`;
  rmSync(next, { recursive: true, force: true });
  for (const part of ['src', 'package.json']) cpSync(join(repo, part), join(next, part), { recursive: true });
  cpSync(join(repo, 'dist/web/browser'), join(next, 'page'), { recursive: true });
  const { version } = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')) as { version: string };
  const app = {
    contract: 1,
    id: 'blueprints',
    name: 'Blueprints',
    icon: '🏗️',
    what: { en: 'Parts lists and notes of your designs', it: 'Elenchi dei pezzi e note dei tuoi progetti' },
    version: `${version}+${commit.slice(0, 7)}`,
    source: { checkout: repo, commit },
    address: `http://127.0.0.1:${port}`,
    runs: 'on-demand',
    data: 'elsewhere',
  };
  writeFileSync(join(next, 'app.json'), `${JSON.stringify(app, null, 2)}\n`);
  rmSync(folder, { recursive: true, force: true });
  renameSync(next, folder);
}

const target = (label: string) => `gui/${process.getuid!()}/${label}`;
const isLoaded = ({ run, label }: AppOptions) => run('launchctl', ['print', target(label)]).status === 0;

const portFree = (port: number) =>
  new Promise<boolean>((resolve) => {
    const probe = createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
  });

async function answers(port: number, version: string): Promise<boolean> {
  try {
    const reply = await fetch(`http://127.0.0.1:${port}/app/health`, { signal: AbortSignal.timeout(2000) });
    const health = (await reply.json()) as { app?: unknown; version?: unknown };
    return health.app === 'blueprints' && health.version === version;
  } catch {
    return false;
  }
}

// launchd answers before a change is complete, so each result is waited for.
async function eventually({ patienceMs }: AppOptions, attempt: () => boolean | Promise<boolean>, failure: string) {
  const end = Date.now() + patienceMs;
  while (!(await attempt())) {
    if (Date.now() > end) throw new Error(failure);
    await wait(100);
  }
}

export async function stop(options: AppOptions): Promise<void> {
  if (!isLoaded(options)) return;
  options.run('launchctl', ['bootout', target(options.label)]);
  await eventually(options, () => !isLoaded(options), `launchd did not stop ${options.label}`);
  await eventually(options, () => portFree(options.port), `port ${options.port} still answers`);
}

export async function start(options: AppOptions): Promise<void> {
  const version = currentVersion(options.home);
  if (!version) throw new Error('Blueprints is not installed');
  await startFrom(options, pathsOf(options.home).agent, version);
}

async function startFrom(options: AppOptions, agent: string, version: string): Promise<void> {
  const { base } = pathsOf(options.home);
  // An app that ended by itself stays loaded without a process.
  if (!(await answers(options.port, appFile(version).version))) await stop(options);
  if (!isLoaded(options)) options.run('launchctl', ['bootstrap', `gui/${process.getuid!()}`, agent]);
  const failure = `the page did not answer on port ${options.port}; what went wrong: ${join(base, 'logs/page.log')}`;
  await eventually(options, () => answers(options.port, appFile(version).version), failure);
}

async function check(options: AppOptions): Promise<string> {
  const { repo, home, data, port, run } = options;
  const { base } = pathsOf(home);
  if (!existsSync(join(data, 'blueprints'))) throw new Error(`no blueprints folder in ${data}`);
  if (existsSync(base) && readdirSync(base).some((name) => !isOurs(name)))
    throw new Error(`${base} exists and is not this app's: look at it first`);
  // The copy names its commit, so it is made from that commit only.
  if (run('git', ['status', '--porcelain'], repo).stdout.trim() !== '')
    throw new Error(`${repo} has changes that are not committed`);
  const commit = run('git', ['rev-parse', 'HEAD'], repo).stdout.trim();
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`${repo} is not a Git checkout`);
  if (!isLoaded(options) && !(await portFree(port))) throw new Error(`port ${port} is used by another program`);
  return commit;
}

/** Installs the page, or updates it to this checkout. A version that does not answer is taken away again. */
export async function install(options: AppOptions): Promise<{ version: string; running: boolean }> {
  const paths = pathsOf(options.home);
  const commit = await check(options);
  const old = currentVersion(options.home);
  const same = old !== undefined && appFile(old).source.commit === commit;
  const next = same ? old : old ? join(paths.versions, commit) : paths.first;
  mkdirSync(join(paths.base, 'logs'), { recursive: true, mode: 0o700 });
  if (!same) build(options, next, commit);

  const oldAgent = old && readFileSync(paths.agent, 'utf8');
  const wasRunning = isLoaded(options);
  try {
    await stop(options);
    writeAtomic(paths.trial, agentOf(options, next));
    await startFrom(options, paths.trial, next);
    renameSync(paths.trial, paths.agent);
    // Once more if it stays on, so that launchd has it from the file that stays.
    await stop(options);
    if (!old || wasRunning) await start(options);
  } catch (error) {
    await stop(options);
    rmSync(paths.trial, { force: true });
    if (oldAgent) writeAtomic(paths.agent, oldAgent);
    else rmSync(paths.agent, { force: true });
    if (!same) rmSync(next, { recursive: true, force: true });
    if (oldAgent && wasRunning) await start(options);
    const now = !oldAgent
      ? 'Nothing is installed'
      : wasRunning
        ? 'The version before runs again'
        : 'The version before is installed again, and off as it was';
    throw new Error(`${(error as Error).message}. ${now}.`, { cause: error });
  }
  // The version before stays beside the new one; older ones go.
  if (!same)
    for (const folder of [paths.first, ...versionFolders(paths.versions)])
      if (folder !== next && folder !== old) rmSync(folder, { recursive: true, force: true });
  return { version: appFile(next).version, running: !old || wasRunning };
}

const versionFolders = (versions: string) =>
  existsSync(versions) ? readdirSync(versions).map((name) => join(versions, name)) : [];

/** Stops the page and removes its copy, its launchd file and its log. The data folder stays as it is. */
export async function uninstall(options: AppOptions): Promise<void> {
  const { base } = pathsOf(options.home);
  await stop(options);
  if (!existsSync(base)) return;
  for (const name of readdirSync(base).filter(isOurs)) rmSync(join(base, name), { recursive: true, force: true });
  if (readdirSync(base).length === 0) rmSync(base, { recursive: true });
}
