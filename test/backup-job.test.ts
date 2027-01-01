import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const section = readme.slice(
  readme.indexOf('### The nightly copy and the restore drill'),
  readme.indexOf('## Where things are'),
);
const plist = /```xml\n([\s\S]*?)```/.exec(section)?.[1] ?? '';

test('the README names the home backup drive and says the job runs', () => {
  assert.match(section, /home backup drive, `<drive>\/NERV-backups\/blueprints\/`/);
  assert.match(section, /loaded on the Mac \(2027-01-01\)/);
  assert.match(section, /drive that is not connected is reported and nothing is created/);
  assert.doesNotMatch(section, /iCloud|CloudDocs|not loaded yet/);
  assert.doesNotMatch(section, /\/Volumes\//);
});

test('the README launchd job runs the backup command nightly and is well-formed', () => {
  assert.match(plist, /<key>Label<\/key><string>io\.voidbrain\.blueprints-backup<\/string>/);
  assert.match(plist, /<string>src\/backup-cli\.ts<\/string>\s*<string>backup<\/string>/);
  assert.match(plist, /<key>StartCalendarInterval<\/key>/);
  assert.match(plist, /<string><drive>\/NERV-backups\/blueprints<\/string>/);
  assert.doesNotMatch(plist, /\/path\/to\/off-host-folder/);
  const opened = plist.match(/<(dict|array)>/g) ?? [];
  const closed = plist.match(/<\/(dict|array)>/g) ?? [];
  assert.equal(opened.length, closed.length);
});
