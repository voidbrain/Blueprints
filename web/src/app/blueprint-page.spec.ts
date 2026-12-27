import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { PageData } from '../../../src/page-types';
import { BlueprintPage } from './blueprint-page';

const PAGE: PageData = {
  blueprint: 'trail-rover',
  name: 'Trail rover',
  version: '2',
  status: 'draft',
  parts: 1,
  files: 3,
  saved: '2026-12-22T10:00:00.000Z',
  base: 'sha256:invented',
  notes: '# Build order',
  pictures: [],
  models: [],
  rows: [{ row: 0, part: 'Gear motor', quantity: 4, supplier: 'Example Motors', link: '', owned: 4 }],
};
const URL = '/api/blueprints/trail-rover';

describe('BlueprintPage', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  async function open(page: PageData): Promise<ComponentFixture<BlueprintPage>> {
    const fixture = TestBed.createComponent(BlueprintPage);
    fixture.componentRef.setInput('blueprint', page.blueprint);
    TestBed.tick();
    http.expectOne(URL).flush(page);
    await fixture.whenStable();
    return fixture;
  }
  const button = (element: HTMLElement, name: string) =>
    [...element.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
  const type = (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  it('is empty until a blueprint is open, and lists the ones to open', async () => {
    const fixture = TestBed.createComponent(BlueprintPage);
    TestBed.tick();
    http.expectOne('/api/blueprints').flush([{ blueprint: 'trail-rover', name: 'Trail rover' }]);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('h1')?.textContent).toBe('Blueprint');
    expect(element.textContent).toContain('No blueprint open');
    expect(element.textContent).toContain('Pick a blueprint to see its parts list, files and notes.');
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/b/trail-rover');
  });

  it('shows a small picture beside a name that has one', async () => {
    const fixture = TestBed.createComponent(BlueprintPage);
    TestBed.tick();
    http.expectOne('/api/blueprints').flush([
      { blueprint: 'trail-rover', name: 'Trail rover', picture: `${URL}/2/images/front.png` },
      { blueprint: 'new-idea', name: 'New idea' },
    ]);
    await fixture.whenStable();
    const links: HTMLElement[] = [...fixture.nativeElement.querySelectorAll('.page-list a')];
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Trail rover', 'New idea']);
    expect(links.map((a) => a.querySelector('img')?.getAttribute('src'))).toEqual([
      `${URL}/2/images/front.png`,
      undefined,
    ]);
  });

  it('says why a design cannot be read, beside its name', async () => {
    const fixture = TestBed.createComponent(BlueprintPage);
    TestBed.tick();
    const problem = 'not valid JSON: blueprints/garden-lamp/blueprint.json';
    http.expectOne('/api/blueprints').flush([{ blueprint: 'garden-lamp', name: 'garden-lamp', problem }]);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.page-list')?.textContent).toContain(problem);
  });

  it('shows the evaluation above the parts list, and says when there is none or it is wrong', async () => {
    const text = async (page: PageData) => ((await open(page)).nativeElement as HTMLElement).textContent ?? '';
    const evaluation = {
      verdict: 'It should roll.',
      measured: ['It stands.'],
      assumed: [],
      stops: ['Wet grass.'],
      next: { test: 'Push it down a ramp.', pass: 'It rolls one metre.' },
    };
    // Without spaces: the template has none between its blocks.
    const shown = (await text({ ...PAGE, evaluation })).replace(/\s/g, '');
    const order = [
      'It should roll.',
      'Measured It stands.',
      'Only assumed, not measured Nothing is only assumed.',
      'What would stop it Wet grass.',
      'Next test Push it down a ramp. Passes when: It rolls one metre.',
      'Bill of materials',
    ].map((part) => shown.indexOf(part.replace(/\s/g, '')));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(await text(PAGE)).toContain('an evaluation, a real test.');
    const wrong = await text({ ...PAGE, evaluationProblem: 'evaluation.json: verdict: required' });
    expect(wrong).toContain('evaluation.json: verdict: required');
    // What a design does without is not spoken of (F-031-T05).
    expect(await text(PAGE)).toContain('No printed parts to show in 3D.');
    const without = { verdict: 'It rolls.', measured: [], assumed: [], stops: [], notNeeded: ['models' as const] };
    expect(await text({ ...PAGE, evaluation: without })).not.toContain('No printed parts');
    expect(wrong).not.toContain('an evaluation');
  });

  it('says in words which picture could not be shown, large and small', async () => {
    const pictures = ['front', 'side'].map((name) => ({ src: `${URL}/2/images/${name}.png`, text: `The ${name}` }));
    const fixture = await open({ ...PAGE, pictures });
    const element: HTMLElement = fixture.nativeElement;
    for (const image of element.querySelectorAll('img')) image.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(element.querySelectorAll('img').length).toBe(0);
    expect(element.querySelector('figure')?.textContent).toContain('This picture could not be shown.');
    expect(element.querySelector('.page-pictures')?.textContent).toContain('Not shown: The side');
  });

  it('steps through pictures large, skipping failed ones and marking a large failure on the page', async () => {
    const pictures = ['front', 'side', 'top'].map((name) => ({
      src: `${URL}/2/images/${name}.png`,
      text: `The ${name}`,
    }));
    const fixture = await open({ ...PAGE, pictures });
    const element: HTMLElement = fixture.nativeElement;
    for (const dialog of element.querySelectorAll('dialog')) {
      dialog.showModal = () => dialog.setAttribute('open', '');
      dialog.close = () => {
        if (!dialog.hasAttribute('open')) return;
        dialog.removeAttribute('open');
        dialog.dispatchEvent(new Event('close'));
      };
    }
    element.querySelector('[aria-label="Open larger: The side"] img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('[aria-label="Open larger: The front"]')!.click();
    await fixture.whenStable();
    const dialog = element.querySelector('dialog[open]')!;
    const live = () => dialog.querySelector('[aria-live="polite"]')?.textContent?.replace(/\s+/g, ' ').trim();
    expect(dialog.querySelector('img')?.getAttribute('src')).toBe(pictures[0]!.src);
    expect(live()).toBe('The front 1 of 2');

    button(element, 'Next picture')!.click();
    await fixture.whenStable();
    expect(dialog.querySelector('img')?.getAttribute('src')).toBe(pictures[2]!.src);
    expect(live()).toBe('The top 2 of 2');

    // If the open picture fails, the page marks it and the gallery moves to the remaining one.
    dialog.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(element.querySelector('.page-pictures')?.textContent).toContain('Not shown: The top');
    expect(dialog.querySelector('img')?.getAttribute('src')).toBe(pictures[0]!.src);
    expect(button(element, 'Next picture')).toBeUndefined();

    // If the last one fails too, the page marks it and the dialog closes.
    dialog.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(element.querySelector('figure')?.textContent).toContain('This picture could not be shown.');
    expect(element.querySelector('dialog[open]')).toBeNull();
  });

  it('shows a save as saved when only the page could not be opened again', async () => {
    const fixture = await open(PAGE);
    const element: HTMLElement = fixture.nativeElement;
    type(element.querySelector('textarea')!, 'New notes');
    button(element, 'Save')!.click();
    const error = 'Saved, but the page could not be opened again: not valid JSON';
    http.expectOne(URL).flush({ error, saved: true }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    expect(element.querySelector('.page-note')?.textContent?.trim()).toBe('Saved');
    expect(element.querySelector('.page-errors')?.textContent).toContain(error);
    expect(fixture.componentInstance.leave()).toBe(true);
  });

  it('shows the first picture and the others small, and says when there is none or one is wrong', async () => {
    const pictures = ['front', 'side'].map((name) => ({ src: `${URL}/2/images/${name}.png`, text: `The ${name}` }));
    const element: HTMLElement = (await open({ ...PAGE, pictures })).nativeElement;
    expect(element.querySelector('figure img')?.getAttribute('src')).toBe(pictures[0]!.src);
    expect(element.querySelector('figure img')?.getAttribute('alt')).toBe('The front');
    expect(element.textContent).not.toContain('a picture');
    // Opening one is in the browser test: this DOM has no showModal.
    expect(element.querySelector('[aria-label="Open larger: The side"] img')?.getAttribute('src')).toBe(
      pictures[1]!.src,
    );

    const none: HTMLElement = (await open(PAGE)).nativeElement;
    expect(none.textContent).toContain('Still missing before somebody can build it: a picture,');
    const wrong: HTMLElement = (await open({ ...PAGE, picturesProblem: 'side.png: file is missing' })).nativeElement;
    expect(wrong.textContent).toContain('side.png: file is missing');
    expect(wrong.textContent).not.toContain('a picture');
  });

  it('says what is wrong with the notes file, and offers no editor when it cannot be read (B-017-T02)', async () => {
    const missing: HTMLElement = (await open({ ...PAGE, notes: '', notesProblem: 'draft.md is missing.' }))
      .nativeElement;
    expect(missing.textContent).toContain('draft.md is missing.');
    expect(missing.querySelector('textarea')).not.toBeNull();
    const locked: HTMLElement = (
      await open({ ...PAGE, notes: 'notes/draft.md', notesProblem: 'draft.md cannot be read.', notesLocked: true })
    ).nativeElement;
    expect(locked.textContent).toContain('draft.md cannot be read.');
    expect(locked.querySelector('textarea')).toBeNull();
    expect(button(locked, 'Save')).toBeDefined();
  });

  it('lists the printed parts that open in 3D, and says when there are none', async () => {
    const none: HTMLElement = (await open(PAGE)).nativeElement;
    expect(none.textContent).toContain('No printed parts to show in 3D.');
    const models = [{ part: 'arm@1', name: 'Arm', files: [{ name: 'arm.stl', src: '/models/a' }] }];
    const some: HTMLElement = (await open({ ...PAGE, models })).nativeElement;
    expect(some.querySelector('bp-part-models')?.textContent).toContain('Arm');
    expect(some.textContent).not.toContain('No printed parts');
  });

  it('shows the parts list and the notes, and saves both', async () => {
    const fixture = await open(PAGE);
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('h1').length).toBe(1);
    expect(element.querySelector('h1')?.textContent).toBe('Trail rover');
    expect(element.textContent).toContain('Draft, version 2');
    expect(element.textContent).toContain('1 part, 3 files');
    type(element.querySelector('[aria-label="Qty, row 1"]')!, '6');
    type(element.querySelector('textarea')!, 'Motors first');
    await fixture.whenStable();
    expect(element.textContent).toContain('Not saved yet');
    button(element, 'Save')?.click();
    const put = http.expectOne(URL);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({
      version: '2',
      base: PAGE.base,
      notes: 'Motors first',
      rows: [{ ...PAGE.rows[0], quantity: 6 }],
    });
    put.flush({ ...PAGE, base: 'next', notes: 'Motors first', rows: [{ ...PAGE.rows[0], quantity: 6 }] });
    await fixture.whenStable();
    expect(element.querySelector('[role=status].page-note')?.textContent).toContain('Saved');
    // the saved count no longer covers six, and the page says so
    expect(element.querySelector<HTMLInputElement>('[aria-label="Owned, row 1"]')?.checked).toBe(false);
  });

  it('keeps what was typed when a save is refused, and says why', async () => {
    const fixture = await open(PAGE);
    const element: HTMLElement = fixture.nativeElement;
    type(element.querySelector('[aria-label="Part, row 1"]')!, '');
    await fixture.whenStable();
    button(element, 'Save')?.click();
    http.expectOne(URL).flush({ error: 'Row 1, Part: write a part' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    expect(element.querySelector('.page-errors')?.textContent).toContain('Row 1, Part: write a part');
    expect(element.querySelector<HTMLInputElement>('[aria-label="Part, row 1"]')?.value).toBe('');
  });

  it('does not save past a link the table marks as wrong', async () => {
    const fixture = await open(PAGE);
    const element: HTMLElement = fixture.nativeElement;
    type(element.querySelector('[aria-label="Link, row 1"]')!, 'nowhere');
    await fixture.whenStable();
    button(element, 'Save')?.click();
    await fixture.whenStable();
    expect(element.querySelector('.page-errors')?.textContent).toContain('Correct the marked link');
  });

  it('does not save past a number that is only half typed', async () => {
    const fixture = await open(PAGE);
    const element: HTMLElement = fixture.nativeElement;
    // "4e" in a browser: the cell has no value and says so in its validity
    const cell = element.querySelector<HTMLInputElement>('[aria-label="Qty, row 1"]')!;
    Object.defineProperty(cell, 'validity', { value: { badInput: true } });
    cell.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(element.querySelector('.page-note')?.textContent).toContain('Not saved yet');
    button(element, 'Save')?.click();
    await fixture.whenStable();
    expect(element.querySelector('.page-errors')?.textContent).toContain('Qty, row 1: not a number');
  });

  it('says after a save which renamed part FPVBuddy no longer counts, until the next save', async () => {
    const fixture = await open(PAGE);
    const element: HTMLElement = fixture.nativeElement;
    const notice = 'Gear motr is now Gear motor. FPVBuddy no longer counts it.';
    button(element, 'Save')?.click();
    http.expectOne(URL).flush({ ...PAGE, notices: [notice] });
    await fixture.whenStable();
    type(element.querySelector('[aria-label="Qty, row 1"]')!, '6');
    await fixture.whenStable();
    expect(element.querySelector('[role=status].page-notices')?.textContent).toContain(notice);
    button(element, 'Save')?.click();
    http.expectOne(URL).flush(PAGE);
    await fixture.whenStable();
    expect(element.querySelector('.page-notices')?.textContent).not.toContain(notice);
  });

  it('asks before it saves an emptied parts list', async () => {
    const fixture = await open(PAGE);
    const element: HTMLElement = fixture.nativeElement;
    // jsdom has no showModal
    for (const dialog of element.querySelectorAll('dialog')) dialog.showModal = () => dialog.setAttribute('open', '');
    button(element, 'Remove')?.click();
    await fixture.whenStable();
    button(element, 'Save')?.click();
    await fixture.whenStable();
    http.expectNone(URL);
    expect(element.querySelector('dialog[open]')?.textContent).toContain('Save an empty parts list?');
    button(element, 'Save it empty')?.click();
    expect(http.expectOne(URL).request.body.rows).toEqual([]);
  });

  it('shows a frozen version without anything to edit', async () => {
    const fixture = await open({ ...PAGE, status: 'frozen' });
    const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain('Frozen, version 2');
    expect(element.textContent).toContain('Gear motor');
    expect(element.querySelector('input, textarea')).toBeNull();
    expect(button(element, 'Save')).toBeUndefined();
  });

  it('says how to start the service when it does not answer', async () => {
    const fixture = TestBed.createComponent(BlueprintPage);
    fixture.componentRef.setInput('blueprint', 'trail-rover');
    TestBed.tick();
    http.expectOne(URL).error(new ProgressEvent('error'));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Could not reach the blueprint service');
  });

  it('draws the wiring with its warning, and says why a wrong file is not drawn', async () => {
    const drawing: PageData['drawing'] = {
      parts: [
        { id: 'pack', name: 'Pack', pads: [{ id: 'p', label: 'P' }] },
        { id: 'board', name: 'Board', pads: [{ id: 'p', label: 'P' }] },
      ],
      wires: [{ from: 'pack.p', to: 'board.p', kind: 'unsure', plusToGround: 'certain' }],
    };
    const fixture = await open({ ...PAGE, drawing });
    // The boards load after the page.
    await (await fixture.getDeferBlocks())[0]!.render(DeferBlockState.Complete);
    await fixture.whenStable();
    const drawn: HTMLElement = fixture.nativeElement;
    expect(drawn.querySelector('bx-wiring-board')?.textContent).toContain('Plus goes to ground: a short circuit');
    expect(drawn.querySelector('bx-board-card')).toBeNull();

    const wrong: HTMLElement = (await open({ ...PAGE, drawingProblem: 'wires[0].to: unknown pad' })).nativeElement;
    expect(wrong.textContent).toContain('Could not draw the wiring');
    expect(wrong.textContent).toContain('wires[0].to: unknown pad');
    expect(wrong.querySelector('bx-edit-table')).not.toBeNull();
  });

  it("changes a bought part's category in the table, where a printed part has none (F-004-T08)", async () => {
    const rows: PageData['rows'] = [
      { row: 0, part: 'arm@1', quantity: 2, supplier: 'Printed', link: '', owned: null },
      { row: 1, part: 'Radio', quantity: 1, supplier: '', link: '', owned: null, category: 'fpv' },
      { row: 2, part: 'Bolt', quantity: 4, supplier: '', link: '', owned: 4 },
    ];
    const fixture = await open({ ...PAGE, rows });
    const element: HTMLElement = fixture.nativeElement;
    const cells = [...element.querySelectorAll<HTMLSelectElement>('bx-edit-table select')];
    expect(cells.map((cell) => [cell.getAttribute('aria-label'), cell.value])).toEqual([
      ['Category, row 2', 'fpv'],
      ['Category, row 3', ''],
    ]);
    expect([...cells[0]!.options].map((o) => o.value)).toEqual(['', 'fpv', 'rc', 'other']);
    cells[1]!.value = 'other';
    cells[1]!.dispatchEvent(new Event('change', { bubbles: true }));
    cells[0]!.value = '';
    cells[0]!.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    button(element, 'Save')?.click();
    const put = http.expectOne((r) => r.method === 'PUT');
    expect(put.request.body.rows.map((r: { category?: string }) => r.category)).toEqual([undefined, '', 'other']);
  });

  it('shows bought categories on a frozen version, and none for printed parts (F-004-T08)', async () => {
    const rows: PageData['rows'] = [
      { row: 0, part: 'arm@1', quantity: 2, supplier: 'Printed', link: '', owned: null },
      { row: 1, part: 'Radio', quantity: 1, supplier: '', link: '', owned: null, category: 'fpv' },
      { row: 2, part: 'Strap', quantity: 2, supplier: '', link: '', owned: 1, category: 'other' },
      { row: 3, part: 'Bolt', quantity: 4, supplier: '', link: '', owned: 4 },
    ];
    const element: HTMLElement = (await open({ ...PAGE, status: 'frozen', rows })).nativeElement;
    const headers = [...element.querySelectorAll('bx-data-table th')].map((th) => th.textContent?.trim());
    const at = headers.indexOf('Category');
    expect(at).toBeGreaterThan(-1);
    const cells = [...element.querySelectorAll('bx-data-table tbody tr')].map(
      (tr) => tr.querySelectorAll('td')[at]?.textContent?.trim() ?? '',
    );
    expect(cells).toEqual(['', 'fpv', 'other', '']);
  });

  it('pastes a category, refuses an unknown one, asks before leaving unsaved, and saves it (F-004-T08)', async () => {
    const fixture = await open(PAGE);
    const element: HTMLElement = fixture.nativeElement;
    for (const dialog of element.querySelectorAll('dialog')) {
      dialog.showModal = () => dialog.setAttribute('open', '');
      dialog.close = () => {
        if (!dialog.hasAttribute('open')) return;
        dialog.removeAttribute('open');
        dialog.dispatchEvent(new Event('close'));
      };
    }
    const paste = (text: string) => {
      const event = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
      element.querySelector('[aria-label="Part, row 1"]')!.dispatchEvent(event);
    };

    paste('Part\tQty\tCategory\nRadio\t1\tboat');
    await fixture.whenStable();
    expect(element.querySelector('.page-errors')?.textContent).toContain(
      'Row 2, Category: write fpv, rc or other, or leave it empty',
    );
    expect(fixture.componentInstance.leave()).toBe(true);

    paste('Parte\tQtà\tCategoria\nRadio\t1\tfpv');
    await fixture.whenStable();
    expect(element.querySelector('.page-note')?.textContent).toContain('Not saved yet, 1 row pasted');
    expect(element.querySelector('bp-parts-cost')?.textContent).toContain(
      'Not in the totals, because their price belongs in FPVBuddy: Radio.',
    );

    const leaving = fixture.componentInstance.leave();
    expect(leaving).toBeInstanceOf(Promise);
    await fixture.whenStable();
    button(element, 'Stay')?.click();
    expect(await leaving).toBe(false);

    button(element, 'Save')?.click();
    const put = http.expectOne(URL);
    expect(put.request.body.rows[1]).toMatchObject({ part: 'Radio', quantity: 1, category: 'fpv' });
    put.flush({ ...PAGE, rows: [...PAGE.rows, { ...put.request.body.rows[1], row: 1 }], fpvbuddy: [1] });
    await fixture.whenStable();
    expect(element.querySelector('.page-note')?.textContent?.trim()).toBe('Saved');
  });
});
