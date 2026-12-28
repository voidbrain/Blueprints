// Which browser the browser tests start. On a Mac a hidden test in Google Chrome.app keeps the owner from opening their
// own Chrome, and it leaves a copy of itself when killed (B-012-T01), so it is not started on a Mac (B-012-T02).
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
export function browserToStart({ env = process.env, platform = process.platform, home = homedir() } = {}) {
  if (env.CHROME_BIN) return { executablePath: env.CHROME_BIN };
  if (platform !== 'darwin') return { channel: 'chrome' };
  const executablePath = newestShell(home);
  if (executablePath) return { executablePath };
  // B-012-T01: the installed Chrome copies itself into the temporary folder at each start (about 1,350 files) and leaves
  // the copy when it is killed. `--disable-features=MacAppCodeSignClone` is no way out: Playwright passes its own
  // `--disable-features` list, and a second one replaces it instead of adding to it, so the browser would start with other
  // features than the ones the tests were written for. Playwright's own headless shell makes no copy.
  throw new Error(
    "No headless shell for the browser tests. Install Playwright's: node node_modules/playwright-core/cli.js install chromium-headless-shell. CHROME_BIN can name another browser.",
  );
}
