// Which browser the browser tests start. On a Mac a hidden test in Google Chrome.app keeps the owner from opening their
// own Chrome, so that one comes last (B-012-T02).
import console from 'node:console';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

const SHELL = 'chrome-headless-shell';

// The newest headless shell Playwright has already downloaded on this Mac, if any.
function newestShell(home) {
  const cache = join(home, 'Library/Caches/ms-playwright');
  if (!existsSync(cache)) return;
  return readdirSync(cache)
    .map((name) => ({ name, revision: Number(/^chromium_headless_shell-(\d+)$/.exec(name)?.[1]) }))
    .filter(({ revision }) => revision)
    .sort((a, b) => b.revision - a.revision)
    .flatMap(({ name }) => ['arm64', 'x64'].map((arch) => join(cache, name, `${SHELL}-mac-${arch}`, SHELL)))
    .find((program) => existsSync(program));
}

// Which browser to start, as Playwright's launch options.
export function browserToStart({
  env = process.env,
  platform = process.platform,
  home = homedir(),
  say = console.warn,
} = {}) {
  if (env.CHROME_BIN) return { executablePath: env.CHROME_BIN };
  if (platform !== 'darwin') return { channel: 'chrome' };
  const executablePath = newestShell(home);
  if (executablePath) return { executablePath };
  say(
    'Testing in the installed Google Chrome: until this ends, your own Chrome cannot be opened. CHROME_BIN can name another browser.',
  );
  return { channel: 'chrome' };
}
