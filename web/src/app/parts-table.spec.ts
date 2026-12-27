import type { PageRow } from '../../../src/page-types';
import { edited, fromSaved, pasted, toCost, toSave } from './parts-table';

const saved = (over: Partial<PageRow>): PageRow => ({
  row: 0,
  part: 'Battery 3S',
  quantity: 4,
  supplier: '',
  link: '',
  owned: null,
  ...over,
});
const paste = (text: string, rows: PageRow[] = [], left = rows) => pasted(text, fromSaved(left), rows);

describe('the parts table', () => {
  // one cell of one row changed, as Bricks' table hands it over
  const change = (rows: ReturnType<typeof fromSaved>, cell: object) =>
    edited(
      rows.map((row) => ({ ...row, ...cell })),
      rows,
    );

  it('ticks a row whose count covers its quantity, and shows the count', () => {
    const rows = fromSaved([saved({ owned: 1 }), saved({ owned: 6 }), saved({})]);
    expect(rows.map(({ owned, count }) => [owned, count])).toEqual([
      [false, 1],
      [true, 6],
      [false, null],
    ]);
  });

  it('gives the count back when a tick is undone', () => {
    for (const owned of [1, 6, null]) {
      const opened = fromSaved([saved({ owned })]);
      const there = change(opened, { owned: !opened[0]!.owned });
      expect(there[0]!.count).toBe(owned === 6 ? 0 : 4);
      expect(toSave(change(there, { owned: opened[0]!.owned }), [])).toEqual([saved({ owned })]);
    }
  });

  it('keeps a written count when the quantity changes, and a tick follows the quantity', () => {
    const counted = change(fromSaved([saved({ owned: 4 })]), { quantity: 6 });
    expect(counted[0]).toMatchObject({ owned: false, count: 4 });
    expect(change(counted, { count: 7 })[0]).toMatchObject({ owned: true, count: 7 });
    // ticked before the quantity is typed: 2, then 24
    const first = change(fromSaved([saved({ quantity: null })]), { owned: true });
    const typed = change(change(first, { quantity: 2 }), { quantity: 24 });
    expect(typed[0]).toMatchObject({ owned: true, count: 24 });
  });

  it('keeps a pasted number as the count', () => {
    const { rows, errors } = paste('Battery\t4\t\t\t1\nMotor\t4\t\t\tyes\nWheel\t4\t\t\tno\nScrew\t4');
    expect(errors).toEqual([]);
    expect(toSave(rows, []).map(({ part, owned }) => [part, owned])).toEqual([
      ['Battery', 1],
      ['Motor', 4],
      ['Wheel', null],
      ['Screw', null],
    ]);
  });

  it('takes Italian headings and words, and a whole number written with decimals', () => {
    for (const heading of ['Parte\tQuantità\tFornitore\tCollegamento\tPosseduto', 'Componente\tQ.tà', 'PEZZO\tQTA']) {
      const { rows, errors } = paste(`${heading}\nVite\t4,0\tNegozio\t\tsì\nDado\t2\t\t\tVERO\nRuota\t2\t\t\tFALSO`);
      expect(errors).toEqual([]);
      expect(rows.map(({ part, quantity, count }) => [part, quantity, count])).toEqual([
        ['Vite', 4, 4],
        ['Dado', 2, 2],
        ['Ruota', 2, null],
      ]);
    }
  });

  it('refuses at the paste what a save would refuse, by its line, and adds nothing', () => {
    const whole = 'write a whole number';
    expect(paste('Parte\tQtà\n\nVite\t1,5\nDado\t0\nRuota\t-2\nPerno\t1\t\t\t1,5\nRonda\t1\t\t\tboh')).toEqual({
      rows: [],
      errors: [
        `Row 3, Qty: ${whole}, 1 or more`,
        `Row 4, Qty: ${whole}, 1 or more`,
        `Row 5, Qty: ${whole}, 1 or more`,
        'Row 6, Owned: write yes, no or a whole number',
        'Row 7, Owned: write yes, no or a whole number',
      ],
    });
    expect(paste('Vite\tdue\n').errors).toEqual(['Row 1, Qty: not a number']);
    expect(paste('Vite\t1\n'.repeat(1001)).errors).toEqual(['1001 rows: paste 1000 at most']);
  });

  it('takes a price after the old columns, and says what it cannot read by its line (F-031-T03)', () => {
    const { rows, errors } = paste(
      'Parte\tQtà\tFornitore\tLink\tPosseduto\tPrezzo\tData\tVerificato\n' +
        'Vite\t4\t\t\t1\t0,10 €\t2026-12-01\tsì\nDado\t2\t\t\t\t3 EUR\t2026-12-02\nRuota\t2',
    );
    expect(errors).toEqual([]);
    expect(
      toSave(rows, []).map(({ part, owned, price, seen, checked }) => [part, owned, price, seen, checked]),
    ).toEqual([
      ['Vite', 1, '0,10 €', '2026-12-01', true],
      ['Dado', null, '3 EUR', '2026-12-02', false],
      ['Ruota', null, undefined, undefined, undefined],
    ]);
    expect(
      paste('Vite\t1\t\t\t\t3\t2026-12-01\nDado\t1\t\t\t\t3 EUR\t1/12/2026\tboh\nRuota\t1\t\t\t\t\t2026-12-01').errors,
    ).toEqual([
      'Row 1, Price: write an amount and its currency, such as 12.50 EUR',
      'Row 2, Price seen: write the day the price was seen, such as 2026-12-24',
      'Row 2, Price checked: write yes or no',
      'Row 3, Price: write an amount and its currency, such as 12.50 EUR',
    ]);
  });

  it('keeps the price of a part that comes back without one, and clears its day and tick with it', () => {
    const priced = saved({ price: '7.90 EUR', seen: '2026-12-01', checked: true });
    expect(toSave(paste('Battery 3S\t6', [priced], []).rows, [])[0]).toMatchObject({ row: 0, price: '7.90 EUR' });
    const cleared = change(fromSaved([priced]), { price: '' });
    expect(toSave(cleared, [])[0]).toMatchObject({ price: '', seen: '', checked: false });
    expect('price' in toSave(fromSaved([saved({})]), [])[0]!).toBe(false);
  });

  it('takes the day and the tick away when another price is typed over a checked one', () => {
    const priced = fromSaved([saved({ price: '12.50 EUR', seen: '2026-12-01', checked: true })]);
    const typed = (...cells: string[]) => cells.reduce((rows, price) => change(rows, { price }), priced);
    const guess = { seen: '', checked: false };
    // Typed over key by key, changed in place, and another currency.
    expect(typed('1', '13', '13.99 EU', '13.99 EUR')[0]).toMatchObject({ price: '13.99 EUR', ...guess });
    expect(typed('13.50 EUR')[0]).toMatchObject(guess);
    expect(typed('12.50 USD')[0]).toMatchObject(guess);
    // The same price written another way is still the one that was seen.
    expect(typed('12,5 eur')[0]).toMatchObject({ seen: '2026-12-01', checked: true });
    // A day written before its price stays while the price is typed.
    const fresh = change(fromSaved([saved({})]), { seen: '2026-12-24' });
    const later = ['1', '13', '13 EU', '13 EUR'].reduce((rows, price) => change(rows, { price }), fresh);
    expect(later[0]).toMatchObject({ price: '13 EUR', seen: '2026-12-24' });
  });

  it('keeps them away when the next key comes before the table is drawn again', () => {
    const old = fromSaved([saved({ price: '12.50 EUR', seen: '2026-12-01', checked: true })]);
    const first = edited([{ ...old[0]!, price: '3' }], old);
    // The table still holds the day and the tick it was drawn with.
    expect(edited([{ ...old[0]!, price: '3 EUR' }], first)[0]).toMatchObject({ seen: '', checked: false });
  });

  it('leaves the other prices as they are when a row is removed', () => {
    const old = fromSaved([
      saved({ price: '12.50 EUR', seen: '2026-12-01', checked: true }),
      saved({ row: 1, part: 'Wheel', price: '3 EUR', seen: '2026-12-02', checked: true }),
    ]);
    expect(edited([old[1]!], old)).toEqual([old[1]]);
  });

  it('counts the bought rows, with a price only once it can be read', () => {
    const rows = fromSaved([
      saved({ price: '7.90 EUR', seen: '2026-12-01', checked: false, owned: 1 }),
      saved({ row: 1, part: 'Wheel', price: '7.', seen: '2026-12-01' }),
      saved({ row: 2, part: 'Radio' }),
      saved({ row: 3, part: 'arm@1' }),
      saved({ row: null, part: ' ' }),
    ]);
    const price = { amount: 7.9, currency: 'EUR', seen: '2026-12-01', basis: 'guess' };
    expect(toCost(rows, [2])).toEqual([
      { name: 'Battery 3S', qty: 4, owned: 1, price, elsewhere: false },
      { name: 'Wheel', qty: 4, owned: 0, elsewhere: false },
      { name: 'Radio', qty: 4, owned: 0, elsewhere: true },
    ]);
  });

  it('joins a removed part that comes back to its saved row, and keeps its count', () => {
    const rows = [
      saved({ owned: 1 }),
      saved({ row: 1, part: 'Gear motor' }),
      saved({ row: 2, part: 'Wheel', owned: 4 }),
    ];
    const back = paste(' battery 3s\t6\nGear motor\t4\t\t\tno\nWheel\t4\t\t\tno\nBattery 3S\t1', rows, []);
    expect(back.rows.map(({ row, count }) => [row, count])).toEqual([
      [0, 1],
      [1, null],
      [2, 0],
      [null, null],
    ]);
    // a part still in the table is not named twice
    expect(paste('Battery 3S\t1\nx\t1', rows).rows[0]!.row).toBeNull();
    // written by hand after Add row, it joins at the save
    const byHand = edited([{ part: 'Battery 3S', quantity: 4, supplier: '', link: '', owned: false, count: null }], []);
    expect(toSave(byHand, rows)).toEqual([saved({ owned: 1 })]);
  });

  it('takes a category by English or Italian heading or after price, and refuses unknown words (F-004-T08)', () => {
    const english = paste('Part\tQty\tCategory\nRadio\t1\tFPV\nServo\t2\trc\nStrap\t2\tOther\nBolt\t4\t');
    expect(english.errors).toEqual([]);
    expect(toSave(english.rows, []).map(({ part, category }) => [part, category])).toEqual([
      ['Radio', 'fpv'],
      ['Servo', 'rc'],
      ['Strap', 'other'],
      ['Bolt', undefined],
    ]);

    const italian = paste('Parte\tQtà\tCategoria\nRicevente\t1\tfpv');
    expect(italian.errors).toEqual([]);
    expect(toSave(italian.rows, [])[0]?.category).toBe('fpv');

    const full = paste(
      'Parte\tQtà\tFornitore\tLink\tPosseduto\tPrezzo\tData\tVerificato\tCategoria\n' +
        'Radio\t1\t\t\tno\t\t\t\trc\n' +
        'Strap\t2\t\t\t1\t3 EUR\t2026-12-01\tsì\tother',
    );
    expect(full.errors).toEqual([]);
    expect(toSave(full.rows, []).map(({ part, owned, category }) => [part, owned, category])).toEqual([
      ['Radio', null, 'rc'],
      ['Strap', 1, 'other'],
    ]);

    const positional = paste('Radio\t1\t\t\t\t\t\t\tfpv');
    expect(positional.errors).toEqual([]);
    expect(toSave(positional.rows, [])[0]?.category).toBe('fpv');

    expect(
      paste(
        'Part\tQty\tOwned\tPrice\tPrice seen\tCategory\n' +
          'Radio\t1\t\t\t\tboat\n' +
          'frame-plate@1\t1\t\t\t\tother\n' +
          'Esc\t1\tyes\t\t\tfpv\n' +
          'Servo\t1\t\t9 EUR\t2026-12-01\trc',
      ),
    ).toEqual({
      rows: [],
      errors: [
        'Row 2, Category: write fpv, rc or other, or leave it empty',
        'Row 3, Category: a printed part has none',
        'Row 4, Owned: FPVBuddy counts this part',
        'Row 5, Price: FPVBuddy counts this part, and its price belongs there',
      ],
    });
  });

  it('keeps the category of a removed part that comes back, and counts pasted fpv or rc rows in FPVBuddy', () => {
    const motor = saved({ part: 'Gear motor', category: 'fpv' });
    const back = paste('Gear motor\t6', [motor], []);
    expect(toSave(back.rows, [])[0]).toMatchObject({ row: 0, part: 'Gear motor', quantity: 6, category: 'fpv' });

    const byHand = edited([{ part: 'Gear motor', quantity: 4, supplier: '', link: '', owned: false, count: null }], []);
    expect(toSave(byHand, [motor])[0]).toMatchObject({ row: 0, category: 'fpv' });
    // The table's Add row starts with an empty category, which nobody chose.
    expect(toSave([{ ...byHand[0]!, category: '' }], [motor])[0]).toMatchObject({ row: 0, category: 'fpv' });

    const changed = paste('Part\tQty\tCategory\nGear motor\t6\tother', [motor], []);
    expect(toSave(changed.rows, [])[0]).toMatchObject({ row: 0, category: 'other' });

    const pastedRows = paste('Part\tQty\tCategory\nRadio\t1\tfpv\nStrap\t2\tother').rows;
    expect(toCost(pastedRows).map(({ name, elsewhere }) => [name, elsewhere])).toEqual([
      ['Radio', true],
      ['Strap', false],
    ]);

    // Turning a bought row into a printed part drops its category.
    const printed = change(fromSaved([motor]), { part: 'frame-plate@1' });
    expect(printed[0]?.category).toBe('');
  });
});
