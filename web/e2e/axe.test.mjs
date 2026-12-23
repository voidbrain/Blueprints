// The production build in a browser, served by the page's own service (src/page-server.ts) over an invented data
// folder. Accessibility (F-004-T06): one axe pass per main route, with the harness helper tools/axe-routes.mjs; a
// serious or critical violation fails, a moderate or minor one is printed. F-004-T01: rows pasted from a spreadsheet
// and notes reach the files, a half-typed number is not saved, and leaving with unsaved edits asks first. Run `npm run build:web` first: npm run test:axe. Uses the system Chrome, no download.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { pageServer } from '../../src/page-server.ts';
import { axeReport, axeRoutes } from '../../tools/axe-routes.mjs';

// The main routes (web/src/app/app.routes.ts): add a main page here when it is added there.
const ROUTES = ['/', '/b/trail-rover', '/b/old-rover', '/b/toy-quad'];
const WEB = new URL('../../dist/web/browser/', import.meta.url).pathname;
let server;
let browser;
let origin;
let root;

// The approved drawing (F-005-T02), an invented toy build: its parts and wires are the test's data, its places what the
// page must draw.
const approved = (width) => {
  const url = new URL(`../../docs/design/wiring/wiring-and-top-view-${width}.page.json`, import.meta.url);
  const inputs = (id) => JSON.parse(readFileSync(url, 'utf8')).parts.find((part) => part.id === id).inputs;
  return { wiring: inputs('wiring').board, top: inputs('top').surface.props };
};
const toyWiring = () => {
  const { items, links } = approved(1440).wiring;
  return {
    schema: 1,
    parts: items.map(({ id, label, pads }) => ({
      id,
      name: label,
      pads: pads.map((p) => ({ id: p.id, label: p.label })),
    })),
    wires: links.map((k) => ({ from: `${k.from}.${k.fromPad}`, to: `${k.to}.${k.toPad}` })),
  };
};
const toyLayout = {
  schema: 1,
  positions: [
    { id: 'm1', x: -80, y: 90 },
    { id: 'm2', x: 80, y: 90 },
    { id: 'm3', x: -80, y: -90 },
    { id: 'm4', x: 80, y: -90 },
  ],
  stacks: [{ id: 'main', parts: ['esc', 'fc'] }],
};

const bought = (model, qty, supplier, more = {}) => ({ kind: 'bought', model, qty, supplier, ...more });
const versionFile = (blueprint, name) => join(root, 'blueprints', blueprint, 'v3', name);

before(async () => {
  root = mkdtempSync(join(tmpdir(), 'blueprint page '));
  const put = (blueprint, name, version) => {
    mkdirSync(join(root, 'blueprints', blueprint, 'v3'), { recursive: true });
    const write = (file, value) => writeFileSync(file, JSON.stringify(value));
    write(join(root, 'blueprints', blueprint, 'blueprint.json'), { schema: 1, id: blueprint, name });
    write(versionFile(blueprint, 'version.json'), { schema: 1, id: '3', ...version });
    write(versionFile(blueprint, 'bom.json'), {
      schema: 1,
      rows: [
        bought('Gear motor 12 V', 4, 'Example Motors', { link: 'https://example.com/gm12', owned: 4 }),
        bought('Battery 3S 2200 mAh', 1, 'Sample Parts Co', { link: 'https://example.com/b3s' }),
        bought('M3 x 10 screw', 24, 'Hardware shop', { owned: 30 }),
      ],
    });
  };
  const notes = '# Build order\n\nFit the motors **before** the driver boards.\n\n- check the wheel grip';
  put('trail-rover', 'Trail rover R2', { status: 'draft', notes });
  put('old-rover', 'Trail rover R1', { status: 'frozen', bomSha256: `sha256:${'a'.repeat(64)}`, notes });
  put('toy-quad', 'Toy quad R1', { status: 'draft', notes });
  writeFileSync(versionFile('toy-quad', 'wiring.json'), JSON.stringify(toyWiring()));
  writeFileSync(versionFile('toy-quad', 'layout.json'), JSON.stringify(toyLayout));
  server = pageServer(root, WEB);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: 'chrome' });
});

after(async () => {
  await browser?.close();
  server?.close();
  if (root) rmSync(root, { recursive: true, force: true });
});

test('@axe every main route passes axe', async () => {
  const page = await browser.newPage();
  const results = await axeRoutes(ROUTES, {
    open: async (route) => {
      await page.goto(origin + route);
      await page.waitForSelector(route === '/' ? 'main a' : 'main table');
      if (route === '/b/toy-quad') await page.waitForSelector('bx-board-card [data-board-id]');
    },
    evaluate: (expression) => page.evaluate(expression),
  });
  const { failed, text } = axeReport(results);
  if (text) process.stdout.write(text + '\n');
  assert.equal(failed, false, text);
});

test('rows pasted from a spreadsheet and the notes are saved in the files', async () => {
  const page = await browser.newPage();
  await page.goto(`${origin}/b/trail-rover`);
  await page.getByLabel('Part, row 1').evaluate((cell) => {
    const data = new DataTransfer();
    data.setData(
      'text/plain',
      'Part\tQty\tSupplier\tLink\tOwned\nWheel\t4\tSample Parts Co\thttps://example.com/w\tno\n',
    );
    cell.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await page.getByRole('button', { name: 'Remove row 2' }).click();
  await page.getByLabel('Notes in Markdown').fill('Wheels last');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByText('Saved', { exact: true }).waitFor();
  const { rows } = JSON.parse(readFileSync(versionFile('trail-rover', 'bom.json'), 'utf8'));
  assert.deepEqual(rows, [
    bought('Gear motor 12 V', 4, 'Example Motors', { link: 'https://example.com/gm12', owned: 4 }),
    bought('M3 x 10 screw', 24, 'Hardware shop', { owned: 30 }),
    bought('Wheel', 4, 'Sample Parts Co', { link: 'https://example.com/w' }),
  ]);
  assert.equal(JSON.parse(readFileSync(versionFile('trail-rover', 'version.json'), 'utf8')).notes, 'Wheels last');
});

test('a pasted count is saved as that count, and a removed part that is pasted again keeps its own', async () => {
  const page = await browser.newPage();
  await page.goto(`${origin}/b/trail-rover`);
  await page.getByRole('button', { name: 'Remove row 1' }).click();
  await page.getByLabel('Part, row 1').evaluate((cell) => {
    const data = new DataTransfer();
    data.setData('text/plain', 'Parte\tQtà\tFornitore\tLink\tPosseduto\nGear motor 12 V\t6\nVite M4\t4\t\t\t1\n');
    cell.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await page.getByText('Not saved yet, 2 rows pasted').waitFor();
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByText('Saved', { exact: true }).waitFor();
  const { rows } = JSON.parse(readFileSync(versionFile('trail-rover', 'bom.json'), 'utf8'));
  assert.deepEqual(rows.slice(-2), [
    { kind: 'bought', model: 'Gear motor 12 V', qty: 6, owned: 4 },
    { kind: 'bought', model: 'Vite M4', qty: 4, owned: 1 },
  ]);
});

test('a half-typed number is not saved, and leaving with unsaved edits asks first', async () => {
  const page = await browser.newPage();
  await page.goto(`${origin}/`);
  await page.getByRole('link', { name: 'Trail rover R2' }).click();
  const saved = readFileSync(versionFile('trail-rover', 'bom.json'), 'utf8');
  // An "e" in place of the whole cell: added where a click put the caret, it can make 2e4 of 24, a number that is saved.
  await page.getByLabel('Qty, row 1', { exact: true }).selectText();
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByText('Qty, row 1: not a number').waitFor();
  assert.equal(readFileSync(versionFile('trail-rover', 'bom.json'), 'utf8'), saved);

  const dialog = page.getByRole('dialog', { name: 'Leave without saving?' });
  // The browser tells the page that a dialog closed a moment after hiding it. A Back in between closes the next question
  // too (bricks:B-110), so the next Back waits until the page has heard of the last answer.
  const heard = () =>
    page.evaluate(() => {
      window.heard = new Promise((resolve) => addEventListener('close', resolve, { capture: true, once: true }));
    });
  await page.goBack();
  await heard();
  await dialog.getByRole('button', { name: 'Stay' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.evaluate(() => window.heard.then(() => {}));
  await page.waitForURL(`${origin}/b/trail-rover`);
  await page.getByLabel('Notes in Markdown').fill('Not saved');
  await page.goBack();
  await dialog.waitFor();
  await heard();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await page.evaluate(() => window.heard.then(() => {}));
  await page.waitForURL(`${origin}/b/trail-rover`);
  assert.equal(await page.getByLabel('Notes in Markdown').inputValue(), 'Not saved');
  await page.goBack();
  await dialog.getByRole('button', { name: 'Leave' }).click();
  await page.waitForURL(`${origin}/`);
});

// F-005-T02: from wiring.json and layout.json to the drawing the owner approved, part by part.
for (const width of [1440, 390]) {
  test(`the wiring and top view stand as in the approved drawing at ${width} px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    await page.goto(`${origin}/b/toy-quad`);
    await page.waitForSelector('bx-board-card [data-board-id]');
    const places = (selector) =>
      page.locator(selector).evaluateAll((groups) =>
        Object.fromEntries(
          groups.map((g) => {
            const shape = g.querySelector('rect, foreignObject');
            return [g.dataset.boardId, ['x', 'y', 'width', 'height'].map((name) => Number(shape.getAttribute(name)))];
          }),
        ),
      );
    const { wiring, top } = approved(width);
    const boxes = (items) => Object.fromEntries(items.map((i) => [i.id, [i.x, i.y, i.w, i.h]]));
    assert.deepEqual(await places('bx-wiring-board [data-board-id]'), boxes(wiring.items));
    const solid = top.items.filter((i) => i.kind !== 'line');
    const drawn = await places('bx-board-card [data-board-id]:has(foreignObject)');
    for (const [id, place] of Object.entries(boxes(solid))) assert.deepEqual(drawn[id], place, id);
    const pads = await page
      .locator('bx-wiring-board [data-pad]')
      .evaluateAll((all) => all.map((pad) => `${pad.dataset.pad} ${pad.getAttribute('aria-label')}`).sort());
    const sides = { n: 'north', s: 'south', e: 'east', w: 'west' };
    assert.deepEqual(
      pads,
      wiring.items
        .flatMap((i) => i.pads.map((p) => `${i.id} ${p.id} Pad ${p.label} of ${i.label}, ${sides[p.side]}`))
        .sort(),
    );
    await page.locator('[data-pad="fc p22"] circle').click();
    await page
      .getByRole('status')
      .filter({ hasText: 'Flight controller M1 to 4-in-1 ESC M1: signal and data' })
      .waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.close();
  });
}
