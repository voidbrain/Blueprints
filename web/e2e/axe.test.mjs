// The production build in a browser, served by the page's own service (src/page-server.ts) over an invented data
// folder. Accessibility (F-004-T06): one axe pass per main route, with the harness helper tools/axe-routes.mjs; a
// serious or critical violation fails, a moderate or minor one is printed. F-004-T01: rows pasted from a spreadsheet
// and notes reach the files, a half-typed number is not saved, and leaving with unsaved edits asks first. Run `npm run build:web` first: npm run test:axe. The browser: browser-to-start.mjs, no download.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { pageServer } from '../../src/page-server.ts';
import { axeReport, axeRoutes } from '../../tools/axe-routes.mjs';
import { browserToStart } from './browser-to-start.mjs';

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

// A wedge as a text STL; the viewer works out the normals.
function wedge() {
  const [a, b, c, d, e, f] = ['0 0 0', '40 0 0', '40 20 0', '0 20 0', '0 0 25', '0 20 25'];
  const faces = [[a, c, b], [a, d, c], [a, b, e], [d, f, c], [a, e, f], [a, f, d], [b, c, f], [b, f, e]]; // prettier-ignore
  const facet = (corners) =>
    `facet normal 0 0 0\nouter loop\n${corners.map((v) => `vertex ${v}`).join('\n')}\nendloop\nendfacet`;
  return `solid wedge\n${faces.map(facet).join('\n')}\nendsolid wedge\n`;
}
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
  put('priced-lamp', 'Desk lamp R1', { status: 'draft', notes });
  const evaluation = {
    schema: 1,
    verdict: 'It should light a desk; the heat is not measured yet.',
    measured: ['The shade holds its own weight.'],
    assumed: ['The bulb stays under 60 °C.'],
    stops: ['A shade that softens in the heat.'],
    next: { test: 'Leave it on for four hours.', pass: 'The shade stays under 50 °C.' },
  };
  writeFileSync(versionFile('priced-lamp', 'evaluation.json'), JSON.stringify(evaluation));
  const old = { amount: 20, currency: 'EUR', seen: '2025-01-15', basis: 'guess' };
  const lamp = [
    { kind: 'bought', model: 'Lamp shade', qty: 1, price: old },
    { kind: 'bought', model: 'Bulb', qty: 2, owned: 1 },
  ];
  writeFileSync(versionFile('priced-lamp', 'bom.json'), JSON.stringify({ schema: 1, rows: lamp }));
  writeFileSync(versionFile('toy-quad', 'wiring.json'), JSON.stringify(toyWiring()));
  writeFileSync(versionFile('toy-quad', 'layout.json'), JSON.stringify(toyLayout));
  browser = await chromium.launch({ ...browserToStart(), args: ['--enable-unsafe-swiftshader'] });
  // Invented pictures: a plain toy drawn here, so no picture is kept in Git.
  const canvas = await browser.newPage();
  const drawn = await canvas.evaluate(() =>
    [1, 2, 3].map((n) => {
      // The third picture is portrait so the gallery test checks fixed height across shapes.
      const c = Object.assign(document.createElement('canvas'), { width: 1200, height: n === 3 ? 1600 : 800 });
      const g = c.getContext('2d');
      g.fillStyle = '#dfe6ec';
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = ['#c0603a', '#3a7ac0', '#5a9a4a'][n - 1];
      g.fillRect(300, 280 + 40 * n, 600, 180);
      g.fillStyle = '#333';
      for (let i = 0; i <= n; i++) {
        g.beginPath();
        g.arc(360 + (480 / n) * i, 480 + 40 * n, 70, 0, 7);
        g.fill();
      }
      return c.toDataURL('image/png').split(',')[1];
    }),
  );
  await canvas.close();
  const names = ['front', 'side', 'top'];
  mkdirSync(versionFile('trail-rover', 'images'));
  drawn.forEach((data, i) =>
    writeFileSync(versionFile('trail-rover', `images/${names[i]}.png`), Buffer.from(data, 'base64')),
  );
  const images = names.map((name) => ({ file: `${name}.png`, text: `The toy rover, ${name} view` }));
  writeFileSync(versionFile('trail-rover', 'images/images.json'), JSON.stringify({ schema: 1, images }));
  // Invented printed parts: a wedge that opens, one whose stored file changed, one that is not stored.
  const files = join(root, 'files');
  mkdirSync(files);
  const store = (id, name, bytes, stored = bytes) => {
    const hex = createHash('sha256').update(bytes).digest('hex');
    if (stored) writeFileSync(join(files, `${hex}.stl`), stored);
    mkdirSync(join(root, 'parts', id), { recursive: true });
    const revisions = [{ revision: 1, files: [{ sha256: `sha256:${hex}`, name: `${id}.stl` }] }];
    writeFileSync(join(root, 'parts', id, 'part.json'), JSON.stringify({ schema: 1, id, name, revisions }));
    return { kind: 'printed', part: `${id}@1`, qty: 1 };
  };
  const parts = [
    store('wedge', 'Wedge', wedge()),
    store('worn-clip', 'Worn clip', 'solid before', 'solid after'),
    store('lost-foot', 'Lost foot', 'solid lost', null),
  ];
  const quad = JSON.parse(readFileSync(versionFile('toy-quad', 'bom.json'), 'utf8'));
  writeFileSync(versionFile('toy-quad', 'bom.json'), JSON.stringify({ ...quad, rows: [...quad.rows, ...parts] }));
  server = pageServer(root, WEB, '0.0.0', files);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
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

// F-031-T01: a picture whose start is right and whose rest is not passes the service; only the browser finds out.
test('a damaged picture is said in words, and the design beside it in the list still opens', async () => {
  const page = await browser.newPage();
  const file = versionFile('trail-rover', 'images/front.png');
  const before = readFileSync(file);
  writeFileSync(file, before.subarray(0, 40));
  await page.goto(`${origin}/b/trail-rover`);
  await page.getByText('This picture could not be shown. Its file may be damaged.').waitFor();
  writeFileSync(file, before);
  const broken = join(root, 'blueprints/old-rover/blueprint.json');
  const design = readFileSync(broken);
  writeFileSync(broken, '{');
  await page.goto(`${origin}/`);
  await page.getByText('not valid JSON: blueprints/old-rover/blueprint.json').waitFor();
  writeFileSync(broken, design);
  await page.getByRole('link', { name: 'Trail rover R2' }).click();
  await page.getByRole('heading', { name: 'Bill of materials' }).waitFor();
  await page.close();
});

// F-031-T01: from images.json to the picture on the screen, on a wide screen and a phone, in both looks.
for (const width of [1440, 390]) {
  test(`the pictures show in the list and on the page, and open large, at ${width} px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const drawn = (selector) =>
      page.waitForFunction((s) => {
        const img = document.querySelector(s);
        return img?.complete && img.naturalWidth === 1200 && img.getBoundingClientRect().width > 0;
      }, selector);
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    await page.goto(`${origin}/`);
    await drawn('.page-list img');
    await page.getByRole('link', { name: 'Trail rover R2' }).click();
    await drawn('figure img');
    assert.equal(await fits(), true);
    const open = page.getByRole('button', { name: 'Open larger: The toy rover, side view' });
    await open.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'The toy rover, side view' });
    await dialog.waitFor();
    await drawn('dialog[open] img');
    const box = await dialog.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= 900, JSON.stringify(box));
    for (const mode of ['light', 'dark']) {
      await page.evaluate((m) => document.documentElement.setAttribute('data-bx-mode', m), mode);
      const results = await axeRoutes(['/b/trail-rover'], {
        open: async () => {},
        evaluate: (expression) => page.evaluate(expression),
      });
      const { failed, text } = axeReport(results);
      assert.equal(failed, false, `${mode}: ${text}`);
    }
    const openDialog = page.getByRole('dialog');
    const caption = async () =>
      (await openDialog.locator('[aria-live="polite"]').textContent()).replace(/\s+/g, ' ').trim();
    assert.equal(await caption(), 'The toy rover, side view 2 of 3');
    const next = openDialog.getByRole('button', { name: 'Next picture' });
    const nextBox = await next.boundingBox();
    await next.click();
    await page.getByRole('dialog', { name: 'The toy rover, top view' }).waitFor();
    await drawn('dialog[open] img');
    assert.equal(await caption(), 'The toy rover, top view 3 of 3');
    assert.equal(await next.evaluate((b) => b === document.activeElement), true);
    const afterNext = await next.boundingBox();
    assert.ok(Math.abs(afterNext.x - nextBox.x) <= 1 && Math.abs(afterNext.y - nextBox.y) <= 1);
    const afterBox = await openDialog.boundingBox();
    assert.ok(Math.abs(afterBox.height - box.height) <= 1, JSON.stringify({ before: box, after: afterBox }));
    // Next kept focus, so Enter advances again and wraps around to the first picture.
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: 'The toy rover, front view' }).waitFor();
    assert.equal(await caption(), 'The toy rover, front view 1 of 3');
    await page.keyboard.press('ArrowLeft');
    await page.getByRole('dialog', { name: 'The toy rover, top view' }).waitFor();
    await page.keyboard.press('ArrowRight');
    await page.getByRole('dialog', { name: 'The toy rover, front view' }).waitFor();
    // Touch swipe left goes next to side (2 of 3).
    await page.locator('dialog[open] img').evaluate((img) => {
      const touch = (type, clientX, clientY) =>
        new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 1, clientX, clientY });
      img.dispatchEvent(touch('pointerdown', 240, 300));
      img.dispatchEvent(touch('pointerup', 140, 305));
    });
    await dialog.waitFor();
    assert.equal(await caption(), 'The toy rover, side view 2 of 3');
    await page.evaluate(() => {
      window.heard = new Promise((resolve) => addEventListener('close', resolve, { capture: true, once: true }));
    });
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.evaluate(() => window.heard.then(() => {}));
    assert.equal(await open.evaluate((button) => button === document.activeElement), true);
    await open.press('Enter');
    await dialog.waitFor();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await open.evaluate((button) => button === document.activeElement), true);
    await page.goto(`${origin}/b/toy-quad`);
    await page
      .getByText(
        'Still missing before somebody can build it: a picture, a 3D file for 1 printed part, ' +
          'a price for 3 bought parts, an evaluation, a real test.',
      )
      .waitFor();
    await page.close();
  });
}

// F-031-T03: a price typed in the table is in the totals at once, and in the file after a save.
for (const width of [1440, 390]) {
  test(`prices are totalled as they are typed, saved, and marked in words, at ${width} px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const file = versionFile('priced-lamp', 'bom.json');
    const before = readFileSync(file, 'utf8');
    await page.goto(`${origin}/b/priced-lamp`);
    const cost = page.locator('bp-parts-cost');
    // F-031-T04: the evaluation stands above the parts list.
    const verdict = await page.getByText('It should light a desk; the heat is not measured yet.').boundingBox();
    const list = await page.getByRole('heading', { name: 'Bill of materials' }).boundingBox();
    assert.ok(verdict.y < list.y);
    await cost.getByText('€20.00').first().waitFor();
    await cost.getByText('Price older than 90 days: Lamp shade.').waitFor();
    await cost.getByText('1 part has no price').waitFor();
    await page.getByLabel('Price, row 2', { exact: true }).fill('2,50 €');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('alert').filter({ hasText: 'Row 2, Price seen: write the day' }).waitFor();
    assert.equal(readFileSync(file, 'utf8'), before);
    await page.getByLabel('Price seen, row 2').fill('2026-12-01');
    await cost.getByText('A guess, not checked: Lamp shade, Bulb.').waitFor();
    await cost.getByRole('group', { name: 'All bought parts' }).getByText('€25.00').waitFor();
    await cost.getByRole('group', { name: 'Still to buy' }).getByText('€22.50').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    for (const mode of ['light', 'dark']) {
      await page.evaluate((m) => document.documentElement.setAttribute('data-bx-mode', m), mode);
      const results = await axeRoutes(['/b/priced-lamp'], {
        open: async () => {},
        evaluate: (expression) => page.evaluate(expression),
      });
      const { failed, text } = axeReport(results);
      assert.equal(failed, false, `${mode}: ${text}`);
    }
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Saved', { exact: true }).waitFor();
    const price = { amount: 2.5, currency: 'EUR', seen: '2026-12-01', basis: 'guess' };
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')).rows[1].price, price);
    // Another price typed over a checked one was seen by nobody yet: its day and its tick go, and a save asks for the day.
    await page.getByLabel('Price checked, row 2').check();
    await page.getByText('Not saved yet').waitFor();
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Saved', { exact: true }).waitFor();
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).rows[1].price.basis, 'checked');
    await page.getByLabel('Price, row 2', { exact: true }).selectText();
    await page.keyboard.type('3,10 €');
    await page.getByRole('checkbox', { name: 'Price checked, row 2', checked: false }).waitFor({ timeout: 5000 });
    assert.equal(await page.getByLabel('Price seen, row 2').inputValue(), '');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('alert').filter({ hasText: 'Row 2, Price seen: write the day' }).waitFor();
    writeFileSync(file, before);
    await page.close();
  });
}

// F-031-T02: from the files folder to the model on the screen; nothing of it loads before a part is opened.
for (const width of [1440, 390]) {
  test(`a printed part opens in 3D and turns, and a damaged or missing file is named, at ${width} px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const loaded = [];
    page.on('request', (request) => loaded.push(request.url()));
    await page.goto(`${origin}/b/toy-quad`);
    await page.waitForSelector('bx-board-card [data-board-id]');
    await page.waitForLoadState('networkidle');
    assert.deepEqual(
      loaded.filter((url) => url.includes('/models/')),
      [],
    );
    const before = loaded.length;
    await page.getByText('lost-foot.stl is not in the files folder.').waitFor();

    await page.getByRole('button', { name: 'Show in 3D: Wedge, wedge.stl' }).press('Enter');
    const model = page.getByRole('img', { name: 'Wedge in 3D' });
    await model.waitFor();
    await page.waitForSelector('bx-model-viewer:not([aria-busy="true"])');
    assert.ok(loaded.length > before + 1, 'the viewer came with the part');
    assert.equal(await page.locator('bx-model-viewer [role="alert"]').count(), 0);
    const first = await model.screenshot();
    await model.press('ArrowLeft');
    await page.waitForTimeout(300);
    assert.equal(first.equals(await model.screenshot()), false, 'the model turned');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    for (const mode of ['light', 'dark']) {
      await page.evaluate((m) => document.documentElement.setAttribute('data-bx-mode', m), mode);
      const results = await axeRoutes(['/b/toy-quad'], {
        open: async () => {},
        evaluate: (expression) => page.evaluate(expression),
      });
      const { failed, text } = axeReport(results);
      assert.equal(failed, false, `${mode}: ${text}`);
    }

    await page.getByRole('button', { name: 'Show in 3D: Worn clip, worn-clip.stl' }).click();
    await page.getByRole('alert').filter({ hasText: 'worn-clip.stl is damaged' }).waitFor();
    assert.equal(await page.locator('bx-model-viewer').count(), 0);
    await page.close();
  });
}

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

// F-004-T08: pasted categories are checked and saved, kept on remove and paste back, and axe-clean.
test('a pasted category is checked, saved and kept when brought back, and passes axe', async () => {
  const file = versionFile('trail-rover', 'bom.json');
  const before = readFileSync(file, 'utf8');
  const page = await browser.newPage();
  const paste = (text) =>
    page.getByLabel('Part, row 1').evaluate((cell, t) => {
      const data = new DataTransfer();
      data.setData('text/plain', t);
      cell.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    }, text);
  try {
    await page.goto(`${origin}/b/trail-rover`);
    await paste('Part\tQty\tCategory\nRadio\t1\tboat\n');
    await page
      .getByRole('alert')
      .filter({ hasText: 'Row 2, Category: write fpv, rc or other, or leave it empty' })
      .waitFor();
    assert.equal(readFileSync(file, 'utf8'), before);

    await paste('Parte\tQtà\tCategoria\nRadio\t1\tfpv\n');
    await page.getByText('Not saved yet, 1 row pasted').waitFor();
    await page
      .locator('bp-parts-cost')
      .getByText('Not in the totals, because their price belongs in FPVBuddy: Radio.')
      .waitFor();
    for (const mode of ['light', 'dark']) {
      await page.evaluate((m) => document.documentElement.setAttribute('data-bx-mode', m), mode);
      const results = await axeRoutes(['/b/trail-rover'], {
        open: async () => {},
        evaluate: (expression) => page.evaluate(expression),
      });
      const { failed, text } = axeReport(results);
      assert.equal(failed, false, `${mode}: ${text}`);
    }

    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Saved', { exact: true }).waitFor();
    const afterSave = JSON.parse(readFileSync(file, 'utf8')).rows;
    assert.deepEqual(afterSave.at(-1), { kind: 'bought', model: 'Radio', qty: 1, category: 'fpv' });

    await page.getByRole('button', { name: `Remove row ${afterSave.length}` }).click();
    await paste('Radio\t2\n');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Saved', { exact: true }).waitFor();
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')).rows.at(-1), {
      kind: 'bought',
      model: 'Radio',
      qty: 2,
      category: 'fpv',
    });
  } finally {
    writeFileSync(file, before);
    await page.close();
  }
});
