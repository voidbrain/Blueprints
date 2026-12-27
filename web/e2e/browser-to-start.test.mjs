// B-012-T02: a hidden test in Google Chrome.app keeps a Mac's owner from opening their own Chrome. The browser tests
// take another browser where there is one. Folders are invented; no browser starts here.
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { browserToStart } from './browser-to-start.mjs';

let home;
let lines;
const choose = (env, platform = 'darwin') => browserToStart({ env, platform, home, say: (line) => lines.push(line) });

// A Playwright download as it lies on a Mac: its folder, and the program in it unless the download is unfinished.
function download(revision, { arch = 'arm64', finished = true } = {}) {
  const folder = join(home, 'Library/Caches/ms-playwright', `chromium_headless_shell-${revision}`);
  const program = join(folder, `chrome-headless-shell-mac-${arch}`, 'chrome-headless-shell');
  mkdirSync(finished ? dirname(program) : folder, { recursive: true });
  if (!finished) return;
  writeFileSync(program, '');
  chmodSync(program, 0o755);
  return program;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'blueprints-browser-choice-'));
  lines = [];
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

test('CHROME_BIN names the browser, on every system, before any other', () => {
  download(1255);
  for (const platform of ['darwin', 'linux']) {
    const choice = choose({ CHROME_BIN: '/invented/browser' }, platform);
    assert.deepEqual(choice, { executablePath: '/invented/browser' });
  }
  assert.deepEqual(lines, []);
});

test('without it, a Mac takes the newest finished headless shell, by number', () => {
  download(999);
  const newest = download(1255, { arch: 'x64' });
  download(1243);
  download(1300, { finished: false });
  assert.deepEqual(choose({}), { executablePath: newest });
  assert.deepEqual(choose({ CHROME_BIN: '' }), { executablePath: newest });
  assert.deepEqual(lines, []);
});

test('with neither, a Mac takes the installed Chrome and says in one line what that blocks', () => {
  assert.deepEqual(choose({}), { channel: 'chrome' });
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^[^\n]*your own Chrome cannot be opened[^\n]*$/);
});

test('elsewhere the installed Chrome stays, with nothing to say', () => {
  download(1255);
  assert.deepEqual(choose({}, 'linux'), { channel: 'chrome' });
  assert.deepEqual(lines, []);
});
