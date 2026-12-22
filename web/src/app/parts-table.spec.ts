import type { PageRow } from '../../../src/page-types';
import { edited, fromSaved, pasted, toSave } from './parts-table';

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
});
