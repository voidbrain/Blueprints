// The blueprint page's data and its local service (F-004-T01), with invented data only: what the page shows, what a save
// writes, and what is refused. The join is tested over HTTP: the page's JSON in, bom.json and version.json out.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { request, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';

import { listBlueprints, openPage, savePage, type PageRow } from '../src/page.ts';
import { pageServer } from '../src/page-server.ts';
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

function dataFolder(
  t: TestContext,
  version: object = { schema: 1, id: '2', status: 'draft', positions: ['m1', 'm2'] },
) {
  const root = mkdtempSync(join(tmpdir(), 'blueprint page '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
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
    { row: 3, part: 'Gear motor', quantity: 4, supplier: '', link: '', owned: null },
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

test("notes that name a file in the version's notes folder are read from it and saved into it (B-017)", (t) => {
  const named = { schema: 1, id: '2', status: 'draft', positions: ['m1', 'm2'], notes: 'notes/draft.md' };
  const { root, read } = dataFolder(t, named);
  const folder = join(root, 'blueprints/trail-rover/v2');
  // No such file: the words are shown as they are.
  assert.equal(openPage(root, 'trail-rover').notes, 'notes/draft.md');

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
