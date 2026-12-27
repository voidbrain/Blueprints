// The blueprint page's data and its local service (F-004-T01), with invented data only: what the page shows, what a save
// writes, and what is refused. The join is tested over HTTP: the page's JSON in, bom.json and version.json out.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs, {
  appendFileSync,
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { request, type IncomingMessage } from 'node:http';
import { syncBuiltinESMExports } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';

import { openStored } from '../src/models.ts';
import { listBlueprints, openPage, savePage, type PageRow } from '../src/page.ts';
import { pageServer } from '../src/page-server.ts';
import { ToolError } from '../src/store.ts';
import { sha256Of, validateFolder } from '../src/validate.ts';

const HASH = `sha256:${'a'.repeat(64)}`;
const BOM = {
  schema: 1,
  rows: [
    { kind: 'printed', part: 'frame-plate@1', qty: 2, positions: ['m1', 'm2'] },
    { kind: 'bought', model: 'Dual motor driver', qty: 2, owned: 3 },
    { kind: 'bought', model: 'Battery 3S', qty: 4, owned: 1 },
    { kind: 'bought', model: 'Gear motor', qty: 4, category: 'fpv' },
  ],
};

function removeFolder(root: string) {
  for (const path of shutPaths.filter((path) => path.startsWith(root) && fs.existsSync(path))) chmodSync(path, 0o755);
  rmSync(root, { recursive: true, force: true });
}

function dataFolder(
  t: TestContext,
  version: object = { schema: 1, id: '2', status: 'draft', positions: ['m1', 'm2'] },
) {
  const root = mkdtempSync(join(tmpdir(), 'blueprint page '));
  t.after(() => removeFolder(root));
  const put = (file: string, value: object) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), JSON.stringify(value));
  };
  put('blueprints/trail-rover/blueprint.json', { schema: 1, id: 'trail-rover', name: 'Trail rover' });
  put('blueprints/trail-rover/v2/version.json', version);
  put('blueprints/trail-rover/v2/bom.json', BOM);
  const files = [{ sha256: HASH, name: 'frame.stl' }];
  put('parts/frame-plate/part.json', {
    schema: 1,
    id: 'frame-plate',
    name: 'Frame plate',
    revisions: [{ revision: 1, files }],
  });
  put('parts/deck/part.json', {
    schema: 1,
    id: 'deck',
    name: 'Deck',
    process: 'milled',
    revisions: [
      {
        revision: 1,
        files: [{ sha256: HASH, name: 'deck.dxf' }],
        cutFile: { sha256: HASH, name: 'deck.dxf' },
      },
    ],
  });
  const read = (name: string) => JSON.parse(readFileSync(join(root, 'blueprints/trail-rover/v2', name), 'utf8'));
  return { root, read };
}
// The service over a folder; node:http, because fetch sets Host itself and tidies a path with dots.
async function serve(t: TestContext, root: string, filesRoot?: string) {
  const web = join(root, 'web');
  mkdirSync(web);
  writeFileSync(join(web, 'index.html'), '<title>Blueprints</title>');
  const server = pageServer(root, web, '0.0.0', filesRoot);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address() as AddressInfo;
  return (method: string, path: string, headers: Record<string, string> = {}, body?: string) =>
    new Promise<{ status: number; headers: IncomingMessage['headers']; body: Buffer }>((resolve, reject) => {
      const r = request({ port, host: '127.0.0.1', method, path, headers }, (response) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () =>
          resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks) }),
        );
      });
      r.on('error', reject);
      r.end(body);
    });
}
const row = (over: Partial<PageRow>): PageRow => ({
  row: null,
  part: 'M3 screw',
  quantity: 24,
  supplier: '',
  link: '',
  owned: null,
  ...over,
});

test('the page shows the newest version: its rows, notes and counts', (t) => {
  const { root } = dataFolder(t, { schema: 1, id: '2', status: 'draft', positions: ['m1', 'm2'], notes: '# Build' });
  assert.deepEqual(listBlueprints(root), [{ blueprint: 'trail-rover', name: 'Trail rover' }]);
  const page = openPage(root, 'trail-rover');
  assert.deepEqual(
    [page.name, page.version, page.status, page.notes, page.parts, page.files],
    ['Trail rover', '2', 'draft', '# Build', 4, 1],
  );
  // owned is the count in the file; an fpv part is counted in FPVBuddy
  assert.deepEqual(page.rows, [
    { row: 0, part: 'frame-plate@1', quantity: 2, supplier: 'Printed', link: '', owned: null },
    { row: 1, part: 'Dual motor driver', quantity: 2, supplier: '', link: '', owned: 3 },
    { row: 2, part: 'Battery 3S', quantity: 4, supplier: '', link: '', owned: 1 },
    { row: 3, part: 'Gear motor', quantity: 4, supplier: '', link: '', owned: null, category: 'fpv' },
  ]);
  assert.throws(() => openPage(root, 'no-such'), /unknown blueprint/);
  assert.throws(() => openPage(root, '../parts'), /blueprint: must be/);
});

test('a save keeps what the page does not show and writes what it does', (t) => {
  const { root, read } = dataFolder(t);
  const page = openPage(root, 'trail-rover');
  const [frame, driver, battery, motor] = page.rows as [PageRow, PageRow, PageRow, PageRow];
  const saved = savePage(root, 'trail-rover', {
    version: '2',
    base: page.base,
    notes: '## Order\n\n- screws',
    rows: [
      { ...frame, owned: 2 },
      { ...driver, quantity: 4, supplier: 'Sample Parts Co', link: 'https://example.com/dmd' },
      { ...battery, owned: 2 },
      motor,
      row({ owned: 24 }),
      row({ part: 'Wheel', quantity: 1 }),
    ],
  });
  assert.deepEqual(read('bom.json').rows, [
    { kind: 'printed', part: 'frame-plate@1', qty: 2, positions: ['m1', 'm2'], owned: 2 },
    // the count stays 3: no longer enough
    {
      kind: 'bought',
      model: 'Dual motor driver',
      qty: 4,
      owned: 3,
      supplier: 'Sample Parts Co',
      link: 'https://example.com/dmd',
    },
    { kind: 'bought', model: 'Battery 3S', qty: 4, owned: 2 },
    { kind: 'bought', model: 'Gear motor', qty: 4, category: 'fpv' },
    { kind: 'bought', model: 'M3 screw', qty: 24, owned: 24 },
    { kind: 'bought', model: 'Wheel', qty: 1 },
  ]);
  assert.equal(read('version.json').notes, '## Order\n\n- screws');
  assert.deepEqual(validateFolder(root), []);
  assert.deepEqual(saved, openPage(root, 'trail-rover'));
  assert.equal(saved.rows[1]?.owned, 3);
  // emptied notes leave the file
  savePage(root, 'trail-rover', {
    version: '2',
    base: saved.base,
    notes: ' \n',
    rows: [{ ...(saved.rows[2] as PageRow), owned: 0 }],
  });
  assert.deepEqual(read('bom.json').rows, [{ kind: 'bought', model: 'Battery 3S', qty: 4, owned: 0 }]);
  assert.equal('notes' in read('version.json'), false);
});

test('a save with a wrong row writes nothing and names every row and column', (t) => {
  const { root, read } = dataFolder(t);
  const page = openPage(root, 'trail-rover');
  const save = (rows: unknown, more: object = {}) =>
    savePage(root, 'trail-rover', { version: '2', base: page.base, notes: 'new', rows, ...more });
  assert.throws(
    () =>
      save([
        row({ part: ' ' }),
        row({ quantity: null }),
        row({ quantity: 1.5 }),
        row({ link: 'javascript:alert(1)' }),
        row({ part: 'no-such@1' }),
        row({ part: 'frame-plate@7' }),
        row({ part: 'deck@1' }),
        row({ part: 'frame-plate@1', supplier: 'Shop' }),
        row({ part: 'frame-plate@1', link: 'https://example.com' }),
        { ...(page.rows[3] as PageRow), owned: 4 },
        row({ owned: 1.5 }),
        row({ owned: -1 }),
      ]),
    {
      message: [
        'Row 1, Part: write a part',
        'Row 2, Qty: write a whole number, 1 or more',
        'Row 3, Qty: write a whole number, 1 or more',
        'Row 4, Link: write an http or https link',
        'Row 5, Part: unknown part "no-such"',
        'Row 6, Part: part "frame-plate" has no revision 7',
        'Row 7, Part: part "deck" is milled, not printed',
        'Row 8, Supplier: a printed part has none',
        'Row 9, Link: a printed part has none',
        'Row 10, Owned: FPVBuddy counts this part',
        'Row 11, Owned: write a whole number, 0 or more',
        'Row 12, Owned: write a whole number, 0 or more',
      ].join('\n'),
    },
  );
  assert.throws(() => save('x'), /rows: must be/);
  assert.throws(() => save([{ part: 'x' }]), /Row 1: not a row/);
  assert.throws(() => save([row({ row: 9 })]), /Row 1: not a row/);
  assert.throws(() => save([page.rows[1], page.rows[1]]), /Row 2: not a row/);
  assert.throws(() => save(page.rows, { notes: 7 }), /notes: must be text/);
  assert.throws(() => save(page.rows, { extra: 1 }), /extra: unknown field/);
  assert.deepEqual(read('bom.json'), BOM);
  assert.equal('notes' in read('version.json'), false);
});

test('a page opened before another change, and a frozen version, are not saved', (t) => {
  const { root, read } = dataFolder(t);
  const page = openPage(root, 'trail-rover');
  const body = { version: '2', base: page.base, notes: 'mine', rows: page.rows };
  savePage(root, 'trail-rover', { ...body, notes: 'theirs' });
  assert.throws(() => savePage(root, 'trail-rover', body), /changed since you opened it/);
  assert.equal(read('version.json').notes, 'theirs');

  const frozen = dataFolder(t, {
    schema: 1,
    id: '2',
    status: 'frozen',
    bomSha256: sha256Of(Buffer.from(JSON.stringify(BOM))),
  });
  const open = openPage(frozen.root, 'trail-rover');
  assert.throws(
    () => savePage(frozen.root, 'trail-rover', { version: '2', base: open.base, notes: '', rows: [] }),
    /version 2 is frozen/,
  );
  assert.deepEqual(frozen.read('bom.json'), BOM);
});

test('a copied folder that still has the old id is refused, and the other design keeps its parts list', (t) => {
  const { root, read } = dataFolder(t);
  cpSync(join(root, 'blueprints/trail-rover'), join(root, 'blueprints/trail-rover-copy'), { recursive: true });
  const refused = /blueprint\.json's id is "trail-rover", but its folder is "trail-rover-copy"/;
  // the list still opens, with one link for each folder
  assert.deepEqual(
    listBlueprints(root).map(({ blueprint }) => blueprint),
    ['trail-rover', 'trail-rover-copy'],
  );
  assert.throws(() => openPage(root, 'trail-rover-copy'), refused);
  const { base } = openPage(root, 'trail-rover');
  assert.throws(() => savePage(root, 'trail-rover-copy', { version: '2', base, notes: 'x', rows: [] }), refused);
  assert.deepEqual(read('bom.json'), BOM);
});

test('a save whose notes cannot be written changes nothing, and the same save works later', (t) => {
  const { root, read } = dataFolder(t);
  const page = openPage(root, 'trail-rover');
  const body = { version: '2', base: page.base, notes: 'Mine', rows: [row({})] };
  // a folder where the notes' temporary file goes makes only that write fail
  const blocked = join(root, `blueprints/trail-rover/v2/version.json.${process.pid}.tmp`);
  mkdirSync(blocked);
  assert.throws(() => savePage(root, 'trail-rover', body), /could not be written, so nothing was saved/);
  assert.deepEqual(read('bom.json'), BOM);
  rmSync(blocked, { recursive: true });
  assert.equal(savePage(root, 'trail-rover', body).notes, 'Mine');
  assert.equal(read('bom.json').rows.length, 1);
});

test('a part renamed in its row leaves what belonged to the old one', (t) => {
  const { root, read } = dataFolder(t);
  const page = openPage(root, 'trail-rover');
  const [frame, , , motor] = page.rows as [PageRow, PageRow, PageRow, PageRow];
  const rows = [
    // the same part, written with other capitals: still FPVBuddy's to count
    { ...motor, part: 'GEAR motor' },
    { ...frame, part: 'M3 screw', supplier: '', owned: 1 },
  ];
  savePage(root, 'trail-rover', { version: '2', base: page.base, notes: '', rows });
  assert.deepEqual(read('bom.json').rows, [
    { kind: 'bought', model: 'GEAR motor', qty: 4, category: 'fpv' },
    { kind: 'bought', model: 'M3 screw', qty: 2, owned: 1 },
  ]);
  const again = openPage(root, 'trail-rover');
  savePage(root, 'trail-rover', {
    version: '2',
    base: again.base,
    notes: '',
    rows: [{ ...(again.rows[0] as PageRow), part: 'Toothed belt', owned: 4 }],
  });
  assert.deepEqual(read('bom.json').rows, [{ kind: 'bought', model: 'Toothed belt', qty: 4, owned: 4 }]);
});

test('a save names the renamed parts FPVBuddy no longer counts', (t) => {
  const { root } = dataFolder(t);
  const page = openPage(root, 'trail-rover');
  const motor = page.rows[3] as PageRow;
  const save = (base: string, rows: PageRow[]) =>
    savePage(root, 'trail-rover', { version: '2', base, notes: '', rows });
  const same = save(page.base, [{ ...motor, part: 'GEAR motor' }]);
  assert.equal(same.notices, undefined);
  const renamed = save(same.base, [{ ...(same.rows[0] as PageRow), part: 'Toothed belt' }]);
  assert.deepEqual(renamed.notices, [
    'GEAR motor is now Toothed belt. FPVBuddy no longer counts it: set its category again in bom.json and reload this page, or fill in Owned.',
  ]);
  // said once: the row has no category to lose any more
  assert.equal(save(renamed.base, [{ ...(renamed.rows[0] as PageRow), part: 'Belt' }]).notices, undefined);
});

test('a version with an alias clash opens with a warning, and the save that removes the clash works (F-025-T03)', (t) => {
  const { root, read } = dataFolder(t);
  const rows = [...BOM.rows, { kind: 'printed', part: 'deck@1', qty: 1 }];
  writeFileSync(join(root, 'blueprints/trail-rover/v2/bom.json'), JSON.stringify({ schema: 1, rows }));
  const deck = join(root, 'parts/deck/part.json');
  // the clash comes from a part changed elsewhere: this blueprint's own files did not change
  writeFileSync(deck, JSON.stringify({ ...JSON.parse(readFileSync(deck, 'utf8')), name: 'Plate' }));
  const plate = join(root, 'parts/frame-plate/part.json');
  writeFileSync(plate, JSON.stringify({ ...JSON.parse(readFileSync(plate, 'utf8')), aliases: ['plate'] }));

  const page = openPage(root, 'trail-rover');
  const clash = 'alias "plate" of frame-plate is the name of deck';
  assert.equal(page.rows.length, 5);
  assert.equal(page.notices?.length, 1);
  assert.ok(page.notices?.[0]?.includes(clash), page.notices?.[0]);
  const save = (rows: PageRow[]) => savePage(root, 'trail-rover', { version: '2', base: page.base, notes: '', rows });
  assert.throws(() => save(page.rows), new RegExp(clash));
  assert.equal(read('bom.json').rows.length, 5);
  const saved = save(page.rows.slice(0, 4));
  assert.equal(saved.notices, undefined);
  assert.equal(read('bom.json').rows.length, 4);
});

test('a read-only folder is named in plain words, and nothing changes', (t) => {
  const { root, read } = dataFolder(t);
  const page = openPage(root, 'trail-rover');
  const folder = join(root, 'blueprints/trail-rover/v2');
  const body = { version: '2', base: page.base, notes: 'Mine', rows: [] };
  chmodSync(folder, 0o555);
  assert.throws(() => savePage(root, 'trail-rover', body), {
    message: 'Nothing was saved: the folder of version 2 is read-only. Make it writable, then save again.',
  });
  chmodSync(folder, 0o755);
  assert.deepEqual(read('bom.json'), BOM);
});

test('the service answers this Mac only: the page, its data and its saves', async (t) => {
  const { root, read } = dataFolder(t);
  const outside = mkdtempSync(join(tmpdir(), 'blueprint web '));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  const web = join(outside, 'web');
  mkdirSync(web);
  writeFileSync(join(web, 'index.html'), '<title>Blueprints</title>');
  writeFileSync(join(outside, 'outside.txt'), 'private');
  const server = pageServer(root, web);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address() as AddressInfo;
  // node:http, because fetch sets Host itself and tidies a path with dots
  const ask = (method: string, path: string, headers: Record<string, string> = {}, body = '') =>
    new Promise<{ status: number; text: string }>((resolve, reject) => {
      const r = request({ port, host: '127.0.0.1', method, path, headers }, (response) => {
        let text = '';
        response.on('data', (chunk) => (text += String(chunk)));
        response.on('end', () => resolve({ status: response.statusCode ?? 0, text }));
      });
      r.on('error', reject);
      r.end(body);
    });
  const json = { 'content-type': 'application/json' };
  const at = '/api/blueprints/trail-rover';

  assert.deepEqual(JSON.parse((await ask('GET', '/api/blueprints')).text), listBlueprints(root));
  const page = JSON.parse((await ask('GET', at)).text);
  assert.deepEqual(page, openPage(root, 'trail-rover'));
  const body = JSON.stringify({ version: '2', base: page.base, notes: 'Saved', rows: page.rows });

  // a page from elsewhere, a foreign host name and a form are refused, and nothing is written
  assert.equal((await ask('GET', at, { host: 'evil.example' })).status, 403);
  assert.equal((await ask('PUT', at, { ...json, origin: 'https://evil.example' }, body)).status, 403);
  assert.equal((await ask('PUT', at, { ...json, origin: `http://localhost:${port + 1}` }, body)).status, 403);
  assert.equal((await ask('PUT', at, { 'content-type': 'text/plain' }, body)).status, 415);
  assert.equal((await ask('PUT', at, json, '{')).status, 400);
  assert.equal((await ask('PUT', at, json, 'x'.repeat(1024 * 1024 + 1))).status, 413);
  assert.equal((await ask('DELETE', at)).status, 405);
  assert.equal('notes' in read('version.json'), false);

  const saved = await ask('PUT', at, { ...json, origin: `http://127.0.0.1:${port}` }, body);
  assert.equal(saved.status, 200, saved.text);
  assert.equal(read('version.json').notes, 'Saved');
  const again = await ask('PUT', at, json, body);
  assert.equal(again.status, 400);
  assert.match(JSON.parse(again.text).error, /changed since you opened it/);
  const none = await ask('GET', '/api/blueprints/no-such');
  assert.equal(none.status, 400);
  assert.equal(none.text.includes(root), false);

  // the page itself; a route of the page gets index.html, and no path leaves its folder
  assert.match((await ask('GET', '/b/trail-rover')).text, /<title>Blueprints/);
  assert.match((await ask('GET', '/../outside.txt')).text, /<title>Blueprints/);
  assert.match((await ask('GET', '/%2e%2e/outside.txt')).text, /<title>Blueprints/);
});

test('a data file that is broken is reported without the machine folder', async (t) => {
  const { root } = dataFolder(t);
  writeFileSync(join(root, 'blueprints/trail-rover/v2/bom.json'), '{');
  const server = pageServer(root, root);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const r = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/blueprints/trail-rover`);
  const text = await r.text();
  assert.equal(r.status, 400);
  assert.match(text, /not valid JSON/);
  assert.equal(text.includes(root), false);
});

test('the health answer says the app, its version and the last use, and holds nothing of the data (F-028-T01)', async (t) => {
  const { root } = dataFolder(t);
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 22, 14) });
  const server = pageServer(root, root, '1.2.3');
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address() as AddressInfo;
  const ask = (path: string, init?: RequestInit) => fetch(`http://127.0.0.1:${port}${path}`, init);
  const health = async () => (await (await ask('/app/health')).json()) as { lastUse: string };
  const at = (minute: number) => new Date(Date.UTC(2026, 11, 22, 14, minute)).toISOString();

  t.mock.timers.setTime(Date.parse(at(5)));
  assert.deepEqual(await health(), { app: 'blueprints', version: '1.2.3', lastUse: at(0), busy: false });
  const answer = await ask('/app/health');
  assert.equal(answer.headers.get('cache-control'), 'no-store');
  assert.equal(answer.headers.get('access-control-allow-origin'), null);

  // Only the open page's own ping is a use: it carries this address as its Origin.
  const ping = (origin?: string) => ask('/app/ping', { method: 'POST', ...(origin && { headers: { origin } }) });
  assert.equal((await ping()).status, 200);
  assert.equal((await health()).lastUse, at(0));
  assert.equal((await ping(`http://127.0.0.1:${port}`)).status, 200);
  assert.equal((await health()).lastUse, at(5));
  t.mock.timers.setTime(Date.parse(at(9)));
  for (const path of ['/', '/x.png', '/api/blueprints']) await ask(path);
  assert.equal((await ask('/app/ping')).status, 405);
  assert.equal((await ping('http://127.0.0.1:4320')).status, 403);
  assert.equal((await health()).lastUse, at(5));

  // Another site's page neither reads the data nor counts as use.
  t.mock.timers.setTime(Date.parse(at(12)));
  for (const site of ['cross-site', 'same-site']) {
    assert.equal((await ask('/api/blueprints', { headers: { 'sec-fetch-site': site } })).status, 403, site);
    assert.equal((await ask('/app/ping', { method: 'POST', headers: { 'sec-fetch-site': site } })).status, 403, site);
  }
  // NERV's own page, on another port, may open the page by a link; the opened page then pings by itself.
  const opened = await ask('/', { headers: { 'sec-fetch-site': 'same-site' } });
  assert.notEqual(opened.status, 403);
  await ask('/x.png', { headers: { 'sec-fetch-site': 'cross-site' } });
  assert.equal((await health()).lastUse, at(5));
  // A hidden frame would ping as the page itself, so no page may frame it.
  assert.equal(opened.headers.get('content-security-policy'), "frame-ancestors 'none'");
});

test('a save on its way in is busy, and a stop lets it finish', async (t) => {
  const { root, read } = dataFolder(t);
  const page = openPage(root, 'trail-rover');
  const child = spawn(process.execPath, [join(import.meta.dirname, '../src/page-server.ts')], {
    env: { BLUEPRINTS_DATA: root, BLUEPRINTS_PORT: '0', BLUEPRINTS_PAGE: root },
  });
  t.after(() => child.kill('SIGKILL'));
  const [line] = (await once(child.stdout, 'data')) as [Buffer];
  const port = /:(\d+)$/.exec(String(line).trim())![1]!;
  const body = JSON.stringify({ version: '2', base: page.base, notes: 'Last words', rows: page.rows });
  const headers = { 'content-type': 'application/json' };
  const saving = request({ port, host: '127.0.0.1', method: 'PUT', path: '/api/blueprints/trail-rover', headers });
  const answered = once(saving, 'response') as Promise<[IncomingMessage]>;
  saving.write(body.slice(0, 20));
  const busy = async () =>
    ((await (await fetch(`http://127.0.0.1:${port}/app/health`)).json()) as { busy: boolean }).busy;
  while (!(await busy())) await new Promise((resolve) => setTimeout(resolve, 20));
  const ended = once(child, 'exit');
  child.kill('SIGTERM');
  await new Promise((resolve) => setTimeout(resolve, 200));
  saving.end(body.slice(20));
  const [response] = await answered;
  assert.equal(response.statusCode, 200);
  response.resume();
  assert.deepEqual(await ended, [0, null]);
  assert.equal(read('version.json').notes, 'Last words');
});

// F-005-T02: the page draws the version's wiring and top view.
test('the page has the drawing, says why a wrong one is missing, and still opens and saves', (t) => {
  const { root } = dataFolder(t);
  assert.equal('drawing' in openPage(root, 'trail-rover'), false);
  const folder = join(root, 'blueprints/trail-rover/v2');
  const parts = [
    { id: 'pack', name: 'Pack', pads: [{ id: 'plus', label: 'BAT' }] },
    { id: 'board', name: 'Board', pads: [{ id: 'gnd', label: 'GND' }] },
  ];
  const wires = [{ from: 'pack.plus', to: 'board.gnd' }];
  writeFileSync(join(folder, 'wiring.json'), JSON.stringify({ schema: 1, parts, wires }));
  const { drawing } = openPage(root, 'trail-rover');
  assert.equal(drawing?.parts.length, 2);
  assert.equal(drawing?.wires[0]?.plusToGround, 'certain');
  assert.equal(drawing?.layout, undefined);

  writeFileSync(
    join(folder, 'wiring.json'),
    JSON.stringify({ schema: 1, parts, wires: [{ from: 'pack.plus', to: 'x.y' }] }),
  );
  const page = openPage(root, 'trail-rover');
  assert.equal(page.drawing, undefined);
  assert.match(page.drawingProblem ?? '', /^invalid data file blueprints.*unknown pad "x.y"/);
  const { version, base, notes, rows } = page;
  assert.equal(savePage(root, 'trail-rover', { version, base, notes: `${notes}!`, rows }).notes, '!');
});

// The first bytes of a picture of each kind; the rest is invented.
const PICTURE = {
  png: Buffer.from('89504e470d0a1a0a00', 'hex'),
  jpg: Buffer.from('ffd8ffe000', 'hex'),
  webp: Buffer.from('RIFF0000WEBPVP8 '),
};
type Listed = { file: string; text: string };
function putPictures(root: string, images: Listed[], files: Record<string, Buffer>) {
  const folder = join(root, 'blueprints/trail-rover/v2/images');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'images.json'), JSON.stringify({ schema: 1, images }));
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(folder, name), bytes);
  return folder;
}
const front = { file: 'front.png', text: 'The rover from the front' };
const side = { file: 'side.jpg', text: 'The rover from the side' };
const at = (file: string) => `/api/blueprints/trail-rover/2/images/${file}`;

test('the page and the list have the pictures the version names, in its order (F-031-T01)', (t) => {
  const { root } = dataFolder(t);
  assert.deepEqual(openPage(root, 'trail-rover').pictures, []);
  assert.equal('picture' in listBlueprints(root)[0]!, false);

  const folder = putPictures(root, [side, front], { 'side.jpg': PICTURE.jpg, 'front.png': PICTURE.png });
  const page = openPage(root, 'trail-rover');
  assert.deepEqual(page.pictures, [
    { src: at('side.jpg'), text: side.text },
    { src: at('front.png'), text: front.text },
  ]);
  assert.equal('picturesProblem' in page, false);
  assert.deepEqual(listBlueprints(root), [{ blueprint: 'trail-rover', name: 'Trail rover', picture: at('side.jpg') }]);
  const { version, base, notes, rows } = page;
  assert.deepEqual(savePage(root, 'trail-rover', { version, base, notes, rows }).pictures, page.pictures);

  // One that is gone is named and the others stay; a broken list closes nothing else.
  rmSync(join(folder, 'side.jpg'));
  const less = openPage(root, 'trail-rover');
  assert.deepEqual(less.pictures, [{ src: at('front.png'), text: front.text }]);
  assert.match(less.picturesProblem ?? '', /side\.jpg/);
  writeFileSync(join(folder, 'images.json'), '{');
  const broken = openPage(root, 'trail-rover');
  assert.deepEqual(broken.pictures, []);
  assert.match(broken.picturesProblem ?? '', /not valid JSON/);
  assert.equal(broken.picturesProblem?.includes(root), false);
  assert.equal(broken.rows.length, 4);
  assert.equal(listBlueprints(root).length, 1);

  // A design with no version yet stays in the list.
  mkdirSync(join(root, 'blueprints/new-idea'));
  writeFileSync(
    join(root, 'blueprints/new-idea/blueprint.json'),
    JSON.stringify({ schema: 1, id: 'new-idea', name: 'New idea' }),
  );
  assert.deepEqual(listBlueprints(root)[0], { blueprint: 'new-idea', name: 'New idea' });
});

test("the service answers a version's own pictures and nothing else beside them (F-031-T01)", async (t) => {
  const { root } = dataFolder(t);
  const third = { file: 'top.webp', text: 'From above' };
  const linked = { file: 'linked.png', text: 'A link' };
  const folder = putPictures(root, [front, side, third, linked], {
    'front.png': PICTURE.png,
    'side.jpg': PICTURE.jpg,
    'top.webp': PICTURE.webp,
    'unlisted.png': PICTURE.png,
  });
  const outside = mkdtempSync(join(tmpdir(), 'blueprint outside '));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  writeFileSync(join(outside, 'front.png'), PICTURE.png);
  writeFileSync(join(outside, 'images.json'), JSON.stringify({ schema: 1, images: [front] }));
  symlinkSync(join(outside, 'front.png'), join(folder, 'linked.png'));
  // A whole version that is a link to pictures elsewhere.
  mkdirSync(join(root, 'blueprints/trail-rover/v1'));
  symlinkSync(outside, join(root, 'blueprints/trail-rover/v1/images'));
  const ask = await serve(t, root);

  for (const [file, type, bytes] of [
    ['front.png', 'image/png', PICTURE.png],
    ['side.jpg', 'image/jpeg', PICTURE.jpg],
    ['top.webp', 'image/webp', PICTURE.webp],
  ] as const) {
    const { status, headers, body } = await ask('GET', at(file));
    assert.deepEqual([status, headers['content-type'], body], [200, type, bytes], file);
    assert.equal(headers['x-content-type-options'], 'nosniff');
  }
  const refused = [
    'unlisted.png',
    'linked.png',
    'images.json',
    'no-such.png',
    'FRONT.png',
    '',
    '../bom.json',
    '..%2fbom.json',
    '%2e%2e/bom.json',
    '..\\bom.json',
    'front.png/../../bom.json',
    'front.png%00',
    '%ff',
  ].map(at);
  refused.push(
    '/api/blueprints/trail-rover/1/images/front.png',
    '/api/blueprints/trail-rover/9/images/front.png',
    '/api/blueprints/no-such/2/images/front.png',
    '/api/blueprints/../blueprints/trail-rover/2/images/front.png',
    '/api/blueprints/trail-rover/../v2/images/front.png',
    '/api/blueprints/trail-rover/2/images//front.png',
  );
  for (const path of refused) {
    const { status, body } = await ask('GET', path);
    assert.equal(status, 404, path);
    assert.equal(String(body).includes(root), false, path);
  }
  assert.equal((await ask('PUT', at('front.png'))).status, 405);
  assert.equal((await ask('GET', at('front.png'), { host: 'evil.example' })).status, 403);
  assert.equal((await ask('GET', at('front.png'), { 'sec-fetch-site': 'cross-site' })).status, 403);
});

test("notes that name a file in the version's notes folder are read from it and saved into it (B-017)", (t) => {
  const named = { schema: 1, id: '2', status: 'draft', positions: ['m1', 'm2'], notes: 'notes/draft.md' };
  const { root, read } = dataFolder(t, named);
  const folder = join(root, 'blueprints/trail-rover/v2');
  // No such file: B-017-T02, below.
  assert.equal(openPage(root, 'trail-rover').notes, '');

  mkdirSync(join(folder, 'notes'));
  const file = join(folder, 'notes/draft.md');
  writeFileSync(file, '# Rover\n\nFirst idea.\n');
  const page = openPage(root, 'trail-rover');
  assert.equal(page.notes, '# Rover\n\nFirst idea.\n');
  const { version, base, rows } = page;
  const saved = savePage(root, 'trail-rover', { version, base, notes: '# Rover\n\nSecond idea.\n', rows });
  assert.equal(saved.notes, '# Rover\n\nSecond idea.\n');
  assert.equal(readFileSync(file, 'utf8'), '# Rover\n\nSecond idea.\n');
  assert.deepEqual(read('version.json'), named);

  // Written by someone else meanwhile: the save is refused and their words stay.
  writeFileSync(file, 'Theirs');
  const late = { version, base: saved.base, notes: 'Mine', rows };
  assert.throws(() => savePage(root, 'trail-rover', late), /changed since you opened it/);
  assert.equal(readFileSync(file, 'utf8'), 'Theirs');

  // Emptied: the file is empty and still named.
  savePage(root, 'trail-rover', { ...late, base: openPage(root, 'trail-rover').base, notes: '' });
  assert.equal(readFileSync(file, 'utf8'), '');
  assert.equal(read('version.json').notes, 'notes/draft.md');
});

test('notes never open a file outside the notes folder (B-017)', (t) => {
  const named = (notes: string) => ({ schema: 1, id: '2', status: 'draft', positions: ['m1', 'm2'], notes });
  for (const notes of ['notes/../bom.json', '../v2/notes/draft.md', '/etc/hosts', 'See notes/draft.md']) {
    const { root } = dataFolder(t, named(notes));
    mkdirSync(join(root, 'blueprints/trail-rover/v2/notes'));
    writeFileSync(join(root, 'blueprints/trail-rover/v2/notes/draft.md'), 'Private');
    assert.equal(openPage(root, 'trail-rover').notes, notes);
  }
  // A link in the place of the file, or of the folder, is not followed.
  const outside = mkdtempSync(join(tmpdir(), 'blueprint outside '));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  writeFileSync(join(outside, 'draft.md'), 'Outside');
  const file = dataFolder(t, named('notes/draft.md')).root;
  mkdirSync(join(file, 'blueprints/trail-rover/v2/notes'));
  symlinkSync(join(outside, 'draft.md'), join(file, 'blueprints/trail-rover/v2/notes/draft.md'));
  assert.equal(openPage(file, 'trail-rover').notes, 'notes/draft.md');
  const folder = dataFolder(t, named('notes/draft.md')).root;
  symlinkSync(outside, join(folder, 'blueprints/trail-rover/v2/notes'));
  assert.equal(openPage(folder, 'trail-rover').notes, 'notes/draft.md');
});

test('a notes file that is missing is said so, and a save creates it and keeps its name (B-017-T02)', (t) => {
  const named = { schema: 1, id: '2', status: 'draft', positions: ['m1', 'm2'], notes: 'notes/draft.md' };
  const { root, read } = dataFolder(t, named);
  const file = join(root, 'blueprints/trail-rover/v2/notes/draft.md');
  const page = openPage(root, 'trail-rover');
  assert.equal(page.notes, '');
  assert.match(page.notesProblem ?? '', /notes\/draft\.md is missing/);
  assert.equal('notesLocked' in page, false);
  const { version, base, rows } = page;
  const saved = savePage(root, 'trail-rover', { version, base, notes: 'Found again', rows });
  assert.equal(readFileSync(file, 'utf8'), 'Found again');
  assert.deepEqual(read('version.json'), named);
  assert.equal(saved.notes, 'Found again');
  assert.equal('notesProblem' in saved, false);

  // Empty when the page opened, deleted before the save: the text goes into the file, never over its name.
  writeFileSync(file, '');
  const empty = openPage(root, 'trail-rover');
  rmSync(file);
  savePage(root, 'trail-rover', { version, base: empty.base, notes: 'Written late', rows });
  assert.equal(readFileSync(file, 'utf8'), 'Written late');
  assert.deepEqual(read('version.json'), named);

  // Nothing written: no empty file hides that the notes are missing, and the parts list is saved.
  rmSync(file);
  const gone = openPage(root, 'trail-rover');
  const again = savePage(root, 'trail-rover', { version, base: gone.base, notes: '', rows: rows.slice(0, 1) });
  assert.match(again.notesProblem ?? '', /is missing/);
  assert.equal(read('bom.json').rows.length, 1);
  assert.deepEqual(read('version.json'), named);
});

test('a notes file that cannot be read stops only the notes, and a save leaves it alone (B-017-T02)', (t) => {
  const named = { schema: 1, id: '2', status: 'draft', positions: ['m1', 'm2'], notes: 'notes/draft.md' };
  const latin = Buffer.from('Perch\xe9', 'latin1');
  const cases: Record<string, (file: string, outside: string) => void> = {
    'no permission': (file) => {
      writeFileSync(file, 'Private');
      chmodSync(file, 0o000);
    },
    'a folder in its place': (file) => mkdirSync(file),
    'not UTF-8 text': (file) => writeFileSync(file, latin),
    'a link': (file, outside) => symlinkSync(outside, file),
  };
  for (const [name, put] of Object.entries(cases)) {
    const { root, read } = dataFolder(t, named);
    const folder = join(root, 'blueprints/trail-rover/v2/notes');
    const file = join(folder, 'draft.md');
    const outside = join(root, 'outside.md');
    writeFileSync(outside, 'Outside');
    mkdirSync(folder);
    writeFileSync(file, '');
    const before = openPage(root, 'trail-rover');
    rmSync(file);
    put(file, outside);

    const page = openPage(root, 'trail-rover');
    assert.equal(page.rows.length, 4, name);
    assert.match(page.notesProblem ?? '', /notes\/draft\.md cannot be read/, name);
    assert.equal(page.notesProblem?.includes(root), false, name);
    assert.equal(page.notesLocked, true, name);
    const { version, base, notes, rows } = page;
    // Readable when the page opened: what was typed since is not dropped without a word.
    const late = { version, base: before.base, notes: 'Typed', rows };
    assert.throws(() => savePage(root, 'trail-rover', late), /changed since you opened it/, name);
    const saved = savePage(root, 'trail-rover', { version, base, notes, rows: rows.slice(0, 2) });
    assert.equal(saved.rows.length, 2, name);
    assert.deepEqual(read('version.json'), named, name);
    assert.equal(readFileSync(outside, 'utf8'), 'Outside', name);
    if (name === 'no permission') {
      chmodSync(file, 0o600);
      assert.equal(readFileSync(file, 'utf8'), 'Private');
    }
    if (name === 'not UTF-8 text') assert.deepEqual(readFileSync(file), latin);
  }
});

// F-031-T02: a printed part's 3D files, from the Mac files folder.
const hashOf = (text: string | Buffer) => sha256Of(Buffer.from(text));
function filesFolder(t: TestContext, stored: Record<string, string | Buffer>) {
  const filesRoot = mkdtempSync(join(tmpdir(), 'blueprint files '));
  t.after(() => removeFolder(filesRoot));
  for (const [ext, bytes] of Object.entries(stored)) {
    writeFileSync(join(filesRoot, `${hashOf(bytes).slice(7)}.${ext}`), bytes);
  }
  return filesRoot;
}
function putPart(root: string, id: string, name: string, files: { sha256: string; name: string }[]) {
  mkdirSync(join(root, 'parts', id), { recursive: true });
  const part = { schema: 1, id, name, revisions: [{ revision: 1, files }] };
  writeFileSync(join(root, 'parts', id, 'part.json'), JSON.stringify(part));
}
const putRows = (root: string, ...parts: string[]) =>
  writeFileSync(
    join(root, 'blueprints/trail-rover/v2/bom.json'),
    JSON.stringify({ schema: 1, rows: parts.map((part) => ({ kind: 'printed', part, qty: 1 })) }),
  );
const modelAt = (sha256: string) => `/api/blueprints/trail-rover/2/models/${sha256.slice(7)}`;

test("the page names each printed part's 3D files, or says why there are none (F-031-T02)", (t) => {
  const { root } = dataFolder(t);
  const filesRoot = filesFolder(t, { stl: 'solid plate', '3mf': 'zip arm', glb: 'glTF arm' });
  const [stl, threeMf] = [hashOf('solid plate'), hashOf('zip arm')];
  putPart(root, 'frame-plate', 'Frame plate', [
    { sha256: threeMf, name: 'plate.3mf' },
    { sha256: stl, name: 'Plate.STL' },
  ]);
  putPart(root, 'arm', 'Arm', [{ sha256: threeMf, name: 'arm.3mf' }]);
  putPart(root, 'foot', 'Foot', [{ sha256: hashOf('pages'), name: 'foot.pdf' }]);
  putPart(root, 'cover', 'Cover', [{ sha256: HASH, name: 'cover.stl' }]);
  putRows(root, 'frame-plate@1', 'arm@1', 'foot@1', 'cover@1', 'arm@1');
  const page = openPage(root, 'trail-rover', undefined, filesRoot);
  // The STL when there is one: a 3MF beside it is the same part.
  assert.deepEqual(page.models, [
    { part: 'frame-plate@1', name: 'Frame plate', files: [{ name: 'Plate.STL', src: modelAt(stl) }] },
    { part: 'arm@1', name: 'Arm', files: [{ name: 'arm.3mf', src: modelAt(threeMf) }] },
    { part: 'foot@1', name: 'Foot', files: [], problem: 'No 3D file is stored for this part.' },
    { part: 'cover@1', name: 'Cover', files: [], problem: 'cover.stl is not in the files folder.' },
  ]);
  const { version, base, notes, rows } = page;
  const saved = savePage(root, 'trail-rover', { version, base, notes, rows: rows.slice(0, 1) }, filesRoot);
  assert.deepEqual(saved.models, page.models.slice(0, 1));
  // No files folder on this Mac: every part says so, and the page opens.
  const none = openPage(root, 'trail-rover', undefined, join(root, 'no-such'));
  assert.equal(none.models[0]?.problem, 'Plate.STL is not in the files folder.');
});

test("the service answers the 3D files of the version's own parts, whole and undamaged, and no other (F-031-T02)", async (t) => {
  const { root } = dataFolder(t);
  const big = Buffer.alloc(9 * 1024 * 1024, 'invented triangles ');
  const filesRoot = filesFolder(t, { stl: big, '3mf': 'another design', pdf: 'pages', glb: 'glTF' });
  const [stl, other, pdf] = [hashOf(big), hashOf('another design'), hashOf('pages')];
  const [damaged, linked, gone] = [hashOf('before'), hashOf('linked'), hashOf('gone')];
  writeFileSync(join(filesRoot, `${damaged.slice(7)}.stl`), 'after');
  writeFileSync(join(root, 'outside.stl'), 'linked');
  symlinkSync(join(root, 'outside.stl'), join(filesRoot, `${linked.slice(7)}.stl`));
  writeFileSync(join(filesRoot, 'readme.stl'), 'not stored by hash');
  putPart(root, 'frame-plate', 'Frame plate', [
    { sha256: stl, name: 'plate.stl' },
    { sha256: damaged, name: 'worn.stl' },
    { sha256: linked, name: 'linked.stl' },
    { sha256: gone, name: 'gone.stl' },
    { sha256: pdf, name: 'plate.pdf' },
  ]);
  putPart(root, 'elsewhere', 'Of another design', [{ sha256: other, name: 'other.3mf' }]);
  putRows(root, 'frame-plate@1');
  const ask = await serve(t, root, filesRoot);

  const { status, headers, body } = await ask('GET', modelAt(stl));
  assert.deepEqual(
    [status, headers['content-type'], headers['content-length']],
    [200, 'model/stl', String(big.length)],
  );
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.ok(body.equals(big));

  const said = async (path: string) => {
    const reply = await ask('GET', path);
    assert.equal(String(reply.body).includes(filesRoot), false, path);
    return [reply.status, JSON.parse(String(reply.body)).error];
  };
  assert.deepEqual(await said(modelAt(damaged)), [
    409,
    'worn.stl is damaged: the files folder no longer holds the file that was stored.',
  ]);
  assert.deepEqual(await said(modelAt(gone)), [404, 'gone.stl is not in the files folder.']);
  assert.deepEqual(await said(modelAt(linked)), [404, 'linked.stl is not in the files folder.']);
  for (const sha256 of [other, pdf]) {
    const why = 'This design no longer lists that 3D file. Reload the page.';
    assert.deepEqual(await said(modelAt(sha256)), [404, why]);
  }
  for (const path of [
    `${modelAt(stl)}.stl`,
    `${modelAt(stl)}/`,
    modelAt(stl).toUpperCase().replace('/API/BLUEPRINTS/TRAIL-ROVER/2/MODELS', '/api/blueprints/trail-rover/2/models'),
    '/api/blueprints/trail-rover/2/models/readme.stl',
    '/api/blueprints/trail-rover/2/models/..%2foutside.stl',
    '/api/blueprints/trail-rover/2/models/../../../outside.stl',
    '/api/blueprints/trail-rover/2/models/',
  ]) {
    assert.deepEqual(await said(path), [404, 'not found'], path);
  }
  assert.equal((await ask('PUT', modelAt(stl))).status, 405);
  assert.equal((await ask('GET', modelAt(stl), { host: 'evil.example' })).status, 403);
  assert.equal((await ask('GET', modelAt(stl), { 'sec-fetch-site': 'cross-site' })).status, 403);
});

test('a price is shown, saved and kept, and a save without one drops nothing unsaid (F-031-T03)', (t) => {
  const { root, read } = dataFolder(t);
  const price = { amount: 7.9, currency: 'EUR', seen: '2026-12-01', basis: 'guess' };
  const rows = BOM.rows.map((saved) => (saved.model === 'Battery 3S' ? { ...saved, price } : saved));
  writeFileSync(join(root, 'blueprints/trail-rover/v2/bom.json'), JSON.stringify({ schema: 1, rows }));
  const page = openPage(root, 'trail-rover');
  const [, driver, battery, motor] = page.rows as [PageRow, PageRow, PageRow, PageRow];
  assert.deepEqual([battery.price, battery.seen, battery.checked], ['7.90 EUR', '2026-12-01', false]);
  assert.equal('price' in driver, false);
  assert.deepEqual(page.fpvbuddy, [3]);
  let base = page.base;
  const save = (...changed: object[]) => {
    const saved = savePage(root, 'trail-rover', { version: '2', base, notes: '', rows: changed });
    base = saved.base;
    return saved;
  };
  const refused = (changed: object, why: RegExp) => assert.throws(() => save(changed), why);

  // A page from before prices existed: the same part keeps its price, a renamed one says that it lost it.
  const { row: at, part, quantity, supplier, link, owned } = battery;
  const older = { row: at, part, quantity, supplier, link, owned };
  assert.equal('notices' in save({ ...older, quantity: 5 }), false);
  assert.deepEqual(read('bom.json').rows[0].price, price);
  const renamed = save({ ...older, row: 0, part: 'Battery 4S' });
  assert.equal('price' in read('bom.json').rows[0], false);
  assert.match(renamed.notices?.join() ?? '', /Battery 3S is now Battery 4S, and its price was not kept/);

  const priced = { ...driver, row: 0, price: '12,5 €', seen: '2026-12-24', checked: true };
  save(priced);
  const kept = { amount: 12.5, currency: 'EUR', seen: '2026-12-24', basis: 'checked' };
  assert.deepEqual(read('bom.json').rows[0].price, kept);
  assert.deepEqual(validateFolder(root), []);
  refused({ ...priced, price: '12.50' }, /Row 1, Price: write an amount and its currency/);
  refused({ ...priced, seen: '24/12/2026' }, /Row 1, Price seen: write the day/);
  refused({ ...priced, price: '' }, /Row 1, Price: write the price, or clear its day/);
  refused({ ...priced, price: 12.5 }, /not a row of this page/);
  refused({ ...priced, part: 'frame-plate@1', owned: null }, /Row 1, Price: a printed part has none/);
  assert.deepEqual(read('bom.json').rows[0].price, kept);
  save({ ...priced, price: '', seen: '', checked: false });
  assert.equal('price' in read('bom.json').rows[0], false);

  const other = dataFolder(t).root;
  const input = { version: '2', base: openPage(other, 'trail-rover').base, notes: '' };
  assert.throws(
    () => savePage(other, 'trail-rover', { ...input, rows: [{ ...motor, price: '9 EUR', seen: '2026-12-24' }] }),
    /Row 1, Price: FPVBuddy counts this part, and its price belongs there/,
  );
});

test('a bought category is shown, saved, checked and kept, and printed parts have none (F-004-T08)', (t) => {
  const { root, read } = dataFolder(t);
  const page = openPage(root, 'trail-rover');
  const [frame, driver, battery, motor] = page.rows as [PageRow, PageRow, PageRow, PageRow];
  assert.equal('category' in frame, false);
  assert.equal('category' in driver, false);
  assert.equal(motor.category, 'fpv');
  let base = page.base;
  const save = (rows: object[], notes = '') => {
    const saved = savePage(root, 'trail-rover', { version: '2', base, notes, rows });
    base = saved.base;
    return saved;
  };
  const refused = (rows: object[], why: RegExp) => assert.throws(() => save(rows), why);

  // Setting, changing and clearing categories on bought rows; an older page omitting category keeps it.
  const first = save([
    frame,
    { ...driver, owned: null, category: 'rc' },
    { ...battery, category: 'other' },
    { row: motor.row, part: motor.part, quantity: motor.quantity, supplier: '', link: '', owned: null },
  ]);
  assert.deepEqual(read('bom.json').rows, [
    { kind: 'printed', part: 'frame-plate@1', qty: 2, positions: ['m1', 'm2'] },
    { kind: 'bought', model: 'Dual motor driver', qty: 2, category: 'rc' },
    { kind: 'bought', model: 'Battery 3S', qty: 4, category: 'other', owned: 1 },
    { kind: 'bought', model: 'Gear motor', qty: 4, category: 'fpv' },
  ]);
  assert.deepEqual(first.fpvbuddy, [1, 3]);
  assert.equal(validateFolder(root).length, 0);

  // Clearing a category lets Owned be set; renaming while picking a new category keeps the new one with no notice.
  const second = save([
    { ...first.rows[1]!, category: '', owned: 2 },
    { ...first.rows[3]!, part: 'Servo', category: 'rc' },
  ]);
  assert.equal(second.notices, undefined);
  assert.deepEqual(read('bom.json').rows, [
    { kind: 'bought', model: 'Dual motor driver', qty: 2, owned: 2 },
    { kind: 'bought', model: 'Servo', qty: 4, category: 'rc' },
  ]);
  assert.deepEqual(second.fpvbuddy, [1]);

  // Refusals leave the saved files untouched.
  const kept = read('bom.json');
  refused([row({ category: 'boat' })], /Row 1, Category: write fpv, rc or other, or leave it empty/);
  refused([row({ part: 'frame-plate@1', category: 'fpv' })], /Row 1, Category: a printed part has none/);
  refused([row({ part: 'frame-plate@1', category: 'other' })], /Row 1, Category: a printed part has none/);
  refused([row({ category: 'rc', owned: 1 })], /Row 1, Owned: FPVBuddy counts this part/);
  refused(
    [row({ category: 'rc', price: '9 EUR', seen: '2026-12-24' })],
    /Row 1, Price: FPVBuddy counts this part, and its price belongs there/,
  );
  refused([{ ...row({}), category: 7 }], /Row 1: not a row of this page/);
  assert.deepEqual(read('bom.json'), kept);

  // Both files or neither when saving a category change.
  const blocked = join(root, `blueprints/trail-rover/v2/version.json.${process.pid}.tmp`);
  mkdirSync(blocked);
  assert.throws(
    () => save([row({ category: 'other' })], 'With category'),
    /could not be written, so nothing was saved/,
  );
  assert.deepEqual(read('bom.json'), kept);
  assert.equal('notes' in read('version.json'), false);
  rmSync(blocked, { recursive: true });
  save([row({ category: 'other' })], 'With category');
  assert.deepEqual(read('bom.json').rows, [{ kind: 'bought', model: 'M3 screw', qty: 24, category: 'other' }]);
  assert.equal(read('version.json').notes, 'With category');
});

// One file or folder that cannot be read costs only itself (review of F-031-T01).
function secondDesign(root: string) {
  const dir = join(root, 'blueprints/garden-lamp');
  mkdirSync(dir);
  writeFileSync(join(dir, 'blueprint.json'), JSON.stringify({ schema: 1, id: 'garden-lamp', name: 'Garden lamp' }));
  return dir;
}
// Shut until removeFolder, which could not remove it as it is.
const shutPaths: string[] = [];
function shut(path: string, mode = 0o000) {
  chmodSync(path, mode);
  shutPaths.push(path);
}

test('pictures that cannot be read close neither the page, the list nor a save', async (t) => {
  const folderOf = (root: string) => join(root, 'blueprints/trail-rover/v2/images');
  const unreadable: Record<string, (root: string) => void> = {
    'one picture': (root) => shut(join(folderOf(root), 'front.png')),
    'images.json': (root) => shut(join(folderOf(root), 'images.json')),
    'the folder': (root) => shut(folderOf(root)),
    'the files in the folder': (root) => shut(folderOf(root), 0o444),
    'a file named images': (root) => {
      rmSync(folderOf(root), { recursive: true });
      writeFileSync(folderOf(root), 'not a folder');
    },
    'a link to nothing': (root) => {
      rmSync(folderOf(root), { recursive: true });
      symlinkSync(join(root, 'nowhere'), folderOf(root));
    },
  };
  for (const [what, spoil] of Object.entries(unreadable)) {
    await t.test(what, async (t) => {
      const { root, read } = dataFolder(t);
      secondDesign(root);
      putPictures(root, [front, side], { 'front.png': PICTURE.png, 'side.jpg': PICTURE.jpg });
      const { version, base, rows } = openPage(root, 'trail-rover');
      spoil(root);

      const page = openPage(root, 'trail-rover');
      assert.match(page.picturesProblem ?? '', /cannot be read/);
      assert.equal(page.picturesProblem?.includes(root), false);
      assert.deepEqual(
        page.pictures.map(({ src }) => src),
        what === 'one picture' ? [at('side.jpg')] : [],
      );
      assert.deepEqual(
        listBlueprints(root).map(({ name }) => name),
        ['Garden lamp', 'Trail rover'],
      );
      const saved = savePage(root, 'trail-rover', { version, base, notes: 'Kept', rows });
      assert.equal(saved.notes, 'Kept');
      assert.equal(read('version.json').notes, 'Kept');
      const ask = await serve(t, root);
      assert.equal((await ask('GET', '/api/blueprints')).status, 200);
      assert.equal((await ask('GET', at('front.png'))).status, 404);
      assert.notDeepEqual(validateFolder(root), []);
    });
  }
});

test('a design that cannot be read is listed with the reason, and the others open', (t) => {
  const spoiled: [RegExp, (dir: string) => void][] = [
    [
      /not valid JSON: blueprints\/garden-lamp\/blueprint\.json/,
      (dir) => writeFileSync(join(dir, 'blueprint.json'), '{'),
    ],
    [/cannot be read: blueprints\/garden-lamp\/blueprint\.json/, (dir) => shut(join(dir, 'blueprint.json'))],
    [/cannot be read: blueprints\/garden-lamp\/blueprint\.json/, (dir) => shut(dir)],
  ];
  for (const [why, spoil] of spoiled) {
    const { root } = dataFolder(t);
    spoil(secondDesign(root));
    const [lamp, rover] = listBlueprints(root);
    assert.equal(lamp?.name, 'garden-lamp');
    assert.match(lamp?.problem ?? '', why);
    assert.deepEqual(rover, { blueprint: 'trail-rover', name: 'Trail rover' });
    assert.throws(() => openPage(root, 'garden-lamp'), ToolError);
  }
  const { root } = dataFolder(t);
  shut(join(root, 'blueprints/trail-rover'), 0o111);
  assert.throws(() => openPage(root, 'trail-rover'), ToolError);
});

test('a notes folder that cannot be read stops only the notes', (t) => {
  const { root } = dataFolder(t, { schema: 1, id: '2', status: 'draft', notes: 'notes/build.md' });
  const folder = join(root, 'blueprints/trail-rover/v2/notes');
  mkdirSync(folder);
  writeFileSync(join(folder, 'build.md'), 'Invented');
  shut(folder);
  const { version, base, rows, notes, notesLocked, notesProblem } = openPage(root, 'trail-rover');
  assert.equal(notesLocked, true);
  assert.match(notesProblem ?? '', /cannot be read/);
  assert.equal(savePage(root, 'trail-rover', { version, base, notes, rows }).parts, rows.length);
});

test('a save that wrote says so, also when the page cannot be opened again', async (t) => {
  const { root, read } = dataFolder(t);
  const ask = await serve(t, root);
  const { version, base, rows } = openPage(root, 'trail-rover');
  // Another program spoils the version the moment after the save's last write.
  const meta = join(root, 'blueprints/trail-rover/v2/version.json');
  const rename = fs.renameSync;
  t.mock.method(fs, 'renameSync', (from: string, to: string) => {
    rename(from, to);
    if (to === meta) writeFileSync(meta, '{');
  });
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const body = JSON.stringify({ version, base, notes: 'Kept', rows: rows.slice(1) });
  const answer = await ask('PUT', '/api/blueprints/trail-rover', { 'content-type': 'application/json' }, body);
  const { error, saved } = JSON.parse(answer.body.toString()) as { error: string; saved?: boolean };
  assert.equal(saved, true);
  assert.match(error, /^Saved, but the page could not be opened again: not valid JSON/);
  assert.equal(read('bom.json').rows.length, rows.length - 1);
});

test('a files folder that cannot be read closes only the 3D parts (review of F-031-T02)', async (t) => {
  const unreadable: Record<string, (filesRoot: string) => void> = {
    'the folder': (filesRoot) => shut(filesRoot),
    'a file in its place': (filesRoot) => {
      rmSync(filesRoot, { recursive: true });
      writeFileSync(filesRoot, 'not a folder');
    },
  };
  for (const [what, spoil] of Object.entries(unreadable)) {
    await t.test(what, async (t) => {
      const { root, read } = dataFolder(t);
      const filesRoot = filesFolder(t, { stl: 'solid plate' });
      const stl = hashOf('solid plate');
      putPart(root, 'frame-plate', 'Frame plate', [{ sha256: stl, name: 'plate.stl' }]);
      const { version, base, rows } = openPage(root, 'trail-rover', undefined, filesRoot);
      spoil(filesRoot);

      const page = openPage(root, 'trail-rover', undefined, filesRoot);
      const why = 'The files folder cannot be read, so no part can be shown in 3D.';
      assert.equal(page.modelsProblem, why);
      // It may well be there: nothing says that it is missing.
      assert.deepEqual(page.models, [{ part: 'frame-plate@1', name: 'Frame plate', files: [] }]);
      const saved = savePage(root, 'trail-rover', { version, base, notes: 'Kept', rows }, filesRoot);
      assert.equal(saved.modelsProblem, why);
      assert.equal(read('version.json').notes, 'Kept');
      const reply = await (await serve(t, root, filesRoot))('GET', modelAt(stl));
      assert.deepEqual([reply.status, JSON.parse(String(reply.body)).error], [409, why]);
      putRows(root);
      assert.equal('modelsProblem' in openPage(root, 'trail-rover', undefined, filesRoot), false);
    });
  }
});

test('a stored file that cannot be read, or that the design no longer has, is said in words', async (t) => {
  const { root } = dataFolder(t);
  const filesRoot = filesFolder(t, { stl: 'solid plate' });
  const stl = hashOf('solid plate');
  putPart(root, 'frame-plate', 'Frame plate', [{ sha256: stl, name: 'plate.stl' }]);
  shut(join(filesRoot, `${stl.slice(7)}.stl`));
  const ask = await serve(t, root, filesRoot);
  const said = async (path: string) => {
    const reply = await ask('GET', path);
    return [reply.status, JSON.parse(String(reply.body)).error];
  };
  assert.deepEqual(await said(modelAt(stl)), [409, 'plate.stl cannot be read in the files folder.']);
  assert.deepEqual(await said(modelAt(hashOf('older plate'))), [
    404,
    'This design no longer lists that 3D file. Reload the page.',
  ]);
});

test('a stored file that grows while it is sent keeps the length it was checked with', async (t) => {
  const bytes = Buffer.alloc(3_000_000, 'invented triangles ');
  const filesRoot = filesFolder(t, { stl: bytes });
  const path = join(filesRoot, `${hashOf(bytes).slice(7)}.stl`);
  const stored = await openStored(path, hashOf(bytes));
  appendFileSync(path, 'more');
  const sent: Buffer[] = [];
  for await (const piece of stored!.bytes()) sent.push(piece);
  await stored!.file.close();
  assert.equal(stored!.size, bytes.length);
  assert.ok(Buffer.concat(sent).equals(bytes));
});

test('the running service outlives a reader who leaves while a file is checked', async (t) => {
  const { root } = dataFolder(t);
  // Large enough that the check still runs when the reader leaves.
  const big = Buffer.alloc(64 * 1024 * 1024, 'invented triangles ');
  const filesRoot = filesFolder(t, { stl: big });
  putPart(root, 'frame-plate', 'Frame plate', [{ sha256: hashOf(big), name: 'plate.stl' }]);
  const child = spawn(process.execPath, [join(import.meta.dirname, '../src/page-server.ts')], {
    env: { BLUEPRINTS_DATA: root, BLUEPRINTS_PORT: '0', BLUEPRINTS_PAGE: root, BLUEPRINTS_FILES: filesRoot },
  });
  t.after(() => child.kill('SIGKILL'));
  let printed = '';
  child.stderr.on('data', (chunk: Buffer) => (printed += String(chunk)));
  const [line] = (await once(child.stdout, 'data')) as [Buffer];
  const port = /:(\d+)$/.exec(String(line).trim())![1]!;
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const at = { port, host: '127.0.0.1' };
  const leave = async (method: string, path: string, ms: number) => {
    const headers = method === 'PUT' ? { 'content-type': 'application/json', 'content-length': 900 } : {};
    const asked = request({ ...at, method, path, headers });
    asked.on('error', () => {});
    if (method === 'PUT') asked.write('{');
    else asked.end();
    await wait(ms);
    asked.destroy();
  };
  for (const ms of [8, 12, 8, 20, 8, 60]) await leave('GET', modelAt(hashOf(big)), ms);
  await leave('PUT', '/api/blueprints/trail-rover', 20);
  // A file left open is only noticed when memory is tidied up, which these answers bring about.
  for (let i = 0; i < 20 && child.exitCode === null; i++) {
    await fetch(`http://127.0.0.1:${port}/api/blueprints/trail-rover`).then(
      (reply) => reply.text(),
      () => '',
    );
    await wait(100);
  }
  assert.equal(child.exitCode, null, printed);
  assert.equal(printed, '');
  const reply = await fetch(`http://127.0.0.1:${port}${modelAt(hashOf(big))}`);
  assert.equal((await reply.arrayBuffer()).byteLength, big.length);
});

test('the evaluation is shown as it was written, and a wrong one closes nothing else (F-031-T04)', (t) => {
  const { root } = dataFolder(t);
  const file = join(root, 'blueprints/trail-rover/v2/evaluation.json');
  const none = openPage(root, 'trail-rover');
  assert.equal('evaluation' in none || 'evaluationProblem' in none, false);
  assert.deepEqual(validateFolder(root), []);

  const known = { verdict: 'It should roll.', measured: ['It stands.'], assumed: ['It turns.'], stops: [] };
  const next = { test: 'Push it down a ramp.', pass: 'It rolls one metre.' };
  writeFileSync(file, JSON.stringify({ schema: 1, ...known, next }));
  const { evaluation, version, base, notes, rows } = openPage(root, 'trail-rover');
  assert.deepEqual(evaluation, { ...known, next });
  assert.deepEqual(validateFolder(root), []);
  const before = readFileSync(file);
  assert.deepEqual(savePage(root, 'trail-rover', { version, base, notes, rows }).evaluation, evaluation);
  assert.deepEqual(readFileSync(file), before);

  const outside = join(root, 'outside.json');
  writeFileSync(outside, before);
  const spoiled: [RegExp, () => void][] = [
    [/evaluation\.json: not valid JSON/, () => writeFileSync(file, '{')],
    [
      /evaluation\.json: measured: required/,
      () => writeFileSync(file, '{"schema":1,"verdict":"x","assumed":[],"stops":[]}'),
    ],
    [/evaluation\.json: cannot be read/, () => shut(file)],
    [/evaluation\.json: not a file of this version/, () => (rmSync(file), symlinkSync(outside, file))],
    [/evaluation\.json: not a file of this version/, () => (rmSync(file), mkdirSync(file))],
  ];
  for (const [why, spoil] of spoiled) {
    spoil();
    const page = openPage(root, 'trail-rover');
    assert.match(page.evaluationProblem ?? '', why);
    assert.equal('evaluation' in page || page.evaluationProblem?.includes(root), false);
    assert.equal(
      savePage(root, 'trail-rover', { version, base: page.base, notes, rows: page.rows }).parts,
      rows.length,
    );
    assert.match(validateFolder(root).join(), why);
  }
});

test('the service answers the same whichever way its data folder is written', async (t) => {
  const { root } = dataFolder(t);
  writeFileSync(join(root, 'blueprints/trail-rover/v2/bom.json'), '{');
  const answer = async (data: string) => {
    const server = pageServer(data, root);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    const { port } = server.address() as AddressInfo;
    return (await fetch(`http://127.0.0.1:${port}/api/blueprints/trail-rover`)).text();
  };
  const plain = await answer(root);
  assert.match(plain, /bom\.json/);
  assert.equal(await answer(`${root}/`), plain);
  assert.equal(await answer(`${root}/parts/..`), plain);
});
