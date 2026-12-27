// The page as an installed app (F-028-T01), as NERV's app contract asks (nerv:F-265-T02): a built copy in
// ~/.blueprints that launchd starts on demand, without a terminal, npm or this checkout. The owner's data folder is
// served where it is; nothing here reads or writes it.
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { join, sep } from 'node:path';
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

const labelOf = (label: string) => `<key>Label</key><string>${escapeXml(label)}</string>`;

// Finder's file, or a launchd file a kill left half-written.
const isLitter = (name: string) => name === '.DS_Store' || /^agent\.(?:trial\.)?plist\.\d+\.tmp$/.test(name);
const namesIn = (folder: string) => (existsSync(folder) ? readdirSync(folder).filter((name) => !isLitter(name)) : []);

// Something in ~/.blueprints that is not this app's, or undefined. Whoever writes or deletes there asks this first.
// A copy is proven by its own app.json, or by this app's launchd file running from it; its place alone proves nothing.
function foreign({ home, label }: AppOptions): string | undefined {
  const { base, first, versions, agent, trial } = pathsOf(home);
  // lstat: a link is neither a file nor a folder here, whatever it leads to.
  const isFolder = (path: string) => lstatSync(path).isDirectory();
  if (lstatSync(base, { throwIfNoEntry: false })?.isDirectory() === false) return base;
  const isAgent = (path: string) => lstatSync(path).isFile() && readFileSync(path, 'utf8').includes(labelOf(label));
  const runs = [agent, trial].filter((path) => existsSync(path) && isAgent(path)).map((path) => versionIn(home, path));
  const isCopy = (folder: string) => {
    if (!isFolder(folder)) return false;
    if (runs.includes(folder) || readdirSync(folder).length === 0) return true;
    try {
      return appFile(folder).id === 'blueprints';
    } catch {
      return false;
    }
  };
  const isOurs = (name: string): boolean => {
    const path = join(base, name);
    if (path === agent || path === trial) return isAgent(path);
    if (path === first || path === `${first}.new`) return isCopy(path);
    if (!isFolder(path)) return false;
    if (path === versions)
      return namesIn(path).every((commit) => /^[0-9a-f]{40}(?:\.new)?$/.test(commit) && isCopy(join(path, commit)));
    return name === 'logs' && namesIn(path).every((log) => log === 'page.log');
  };
  const name = namesIn(base).find((entry) => !isOurs(entry));
  return name && join(base, name);
}

function refuseForeign(options: AppOptions): void {
  const path = foreign(options);
  if (path) throw new Error(`${pathsOf(options.home).base} exists and is not this app's: look at ${path} first`);
}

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
  ${labelOf(options.label)}
  <key>ProgramArguments</key><array>${text(stableNode(options.node))}${text(join(version, 'src/page-server.ts'))}</array>
  <key>WorkingDirectory</key>${text(base)}
  <key>EnvironmentVariables</key><dict>${variables.join('')}</dict>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key>${text(join(base, 'logs/page.log'))}
  <key>StandardErrorPath</key>${text(join(base, 'logs/page.log'))}
</dict></plist>
`;
}

type AppFile = { id: string; version: string; source: { commit: string } };
const appFile = (version: string): AppFile => JSON.parse(readFileSync(join(version, 'app.json'), 'utf8')) as AppFile;

// The version folder the installed launchd file starts.
function currentVersion(home: string): string | undefined {
  const { agent } = pathsOf(home);
  return existsSync(agent) ? versionIn(home, agent) : undefined;
}

// The app's own folder that a launchd file runs from; undefined when it runs something else.
function versionIn(home: string, agent: string): string | undefined {
  const { first, versions } = pathsOf(home);
  const text = readFileSync(agent, 'utf8');
  const commit = /\/versions\/([0-9a-f]{40})\/src\/page-server\.ts</.exec(text)?.[1];
  const folder = commit ? join(versions, commit) : first;
  return text.includes(`<string>${escapeXml(join(folder, 'src/page-server.ts'))}</string>`) ? folder : undefined;
}

// app.json goes last, so that a copy half deleted by a kill still says whose it is.
function removeCopy(folder: string): void {
  if (!existsSync(folder)) return;
  for (const name of readdirSync(folder))
    if (name !== 'app.json') rmSync(join(folder, name), { recursive: true, force: true });
  rmSync(folder, { recursive: true });
}

function isComplete(version: string): boolean {
  try {
    return typeof appFile(version).source.commit === 'string';
  } catch {
    return false;
  }
}

/** The version a copy of this commit has, from the package.json beside its sources. */
export function versionOf(source: string, commit: string): string {
  const { version } = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8')) as { version: string };
  return `${version}+${commit.slice(0, 7)}`;
}

/** Fills a version folder from built sources. */
export function fillCopy(source: string, folder: string, app: object): void {
  mkdirSync(folder, { recursive: true });
  // First: it says whose folder this is if the copy is killed.
  writeFileSync(join(folder, 'app.json'), `${JSON.stringify(app, null, 2)}\n`);
  for (const part of ['src', 'package.json']) cpSync(join(source, part), join(folder, part), { recursive: true });
  cpSync(join(source, 'dist/web/browser'), join(folder, 'page'), { recursive: true });
}

function copy({ repo, port }: AppOptions, folder: string, commit: string): void {
  const next = `${folder}.new`;
  removeCopy(next);
  const app = {
    contract: 1,
    id: 'blueprints',
    name: 'Blueprints',
    icon: '🏗️',
    what: { en: 'Parts lists and notes of your designs', it: 'Elenchi dei pezzi e note dei tuoi progetti' },
    version: versionOf(repo, commit),
    source: { checkout: repo, commit },
    address: `http://127.0.0.1:${port}`,
    runs: 'on-demand',
    data: 'elsewhere',
    // NERV's Update button runs it to make the next version (app-build.ts).
    build: 'src/app-build.ts',
  };
  fillCopy(repo, next, app);
  removeCopy(folder);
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
  if (!isComplete(version)) throw new Error('The installed copy is not complete: install it again');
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
  // An update or an uninstall would delete data inside it.
  const [own, theirs] = [base, data].map((folder) => (existsSync(folder) ? realpathSync.native(folder) : folder) + sep);
  if (theirs!.startsWith(own!) || own!.startsWith(theirs!))
    throw new Error(`the data folder and ${base} may not hold one another: move the data first`);
  refuseForeign(options);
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
  const installed = currentVersion(options.home);
  const old = installed && isComplete(installed) ? installed : undefined;
  const same = old !== undefined && appFile(old).source.commit === commit;
  const next = same ? old : old ? join(paths.versions, commit) : paths.first;
  if (!same && options.run('npm', ['run', 'build:web'], options.repo).status !== 0)
    throw new Error('npm run build:web failed');
  mkdirSync(paths.base, { recursive: true, mode: 0o700 });
  // First of all, so that whatever a kill leaves here is known as this app's.
  writeAtomic(paths.trial, agentOf(options, next));
  mkdirSync(join(paths.base, 'logs'), { recursive: true, mode: 0o700 });
  if (!same) copy(options, next, commit);

  const oldAgent = old && readFileSync(paths.agent, 'utf8');
  const wasRunning = isLoaded(options);
  try {
    await stop(options);
    await startFrom(options, paths.trial, next);
    renameSync(paths.trial, paths.agent);
    // Once more if it stays on, so that launchd has it from the file that stays.
    await stop(options);
    if (!old || wasRunning) await start(options);
  } catch (error) {
    // The files first: the port may be another program's by now, and then neither a stop nor a start succeeds.
    if (oldAgent) writeAtomic(paths.agent, oldAgent);
    else rmSync(paths.agent, { force: true });
    let now = oldAgent ? 'The version before is installed again, and off as it was' : 'Nothing is installed';
    try {
      await stop(options);
      if (oldAgent && wasRunning) {
        await start(options);
        now = 'The version before runs again';
      }
    } catch (failure) {
      if (oldAgent && wasRunning)
        now = `The version before is installed again, but does not run: ${(failure as Error).message}`;
    }
    if (!same) removeCopy(next);
    rmSync(paths.trial, { force: true });
    throw new Error(`${(error as Error).message}. ${now}.`, { cause: error });
  }
  // The version before stays beside the new one; older ones go.
  if (!same)
    for (const folder of [paths.first, ...versionFolders(paths.versions)])
      if (folder !== next && folder !== old) removeCopy(folder);
  return { version: appFile(next).version, running: !old || wasRunning };
}

const versionFolders = (versions: string) => namesIn(versions).map((name) => join(versions, name));

/** Stops the page and removes its copy, its launchd file and its log. The data folder stays as it is. */
export async function uninstall(options: AppOptions): Promise<void> {
  const { base, first, versions, agent, trial } = pathsOf(options.home);
  refuseForeign(options);
  await stop(options);
  if (!existsSync(base)) return;
  // The launchd file first: should this end halfway, nothing starts a copy that is half gone.
  for (const file of [agent, trial]) rmSync(file, { force: true });
  for (const folder of [first, `${first}.new`, ...versionFolders(versions)]) removeCopy(folder);
  for (const name of ['versions', 'logs']) rmSync(join(base, name), { recursive: true, force: true });
  for (const name of readdirSync(base)) rmSync(join(base, name));
  rmdirSync(base);
}
