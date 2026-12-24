import { TestBed } from '@angular/core/testing';
import type { CostRow, Price } from '../../../src/costs';
import { PartsCost } from './parts-cost';

const price = (amount: number, over: Partial<Price> = {}): Price => ({
  amount,
  currency: 'EUR',
  seen: new Date().toISOString().slice(0, 10),
  basis: 'checked',
  ...over,
});

describe('PartsCost', () => {
  function shown(rows: CostRow[], printed = false) {
    const fixture = TestBed.createComponent(PartsCost);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('printed', printed);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const all = (selector: string) => [...element.querySelectorAll(selector)].map((e) => e.textContent?.trim());
    return { totals: all('.bx-stat-value'), lines: all('li') };
  }

  it('gives both totals and says in words which prices are not sure', () => {
    const rows: CostRow[] = [
      { name: 'Motor', qty: 4, owned: 1, price: price(12.5) },
      { name: 'Battery', qty: 1, owned: 0, price: price(20, { basis: 'guess', seen: '2020-01-01' }) },
      { name: 'Glue', qty: 1, owned: 0 },
      { name: 'Radio', qty: 1, owned: 0, elsewhere: true },
    ];
    expect(shown(rows, true)).toEqual({
      totals: ['€70.00', '€57.50'],
      lines: [
        '1 part has no price and is not in the totals.',
        'A guess, not checked: Battery.',
        'Price older than 90 days: Battery.',
        'Not in the totals, because their price belongs in FPVBuddy: Radio.',
        'Printed parts are not counted.',
      ],
    });
  });

  it('keeps currencies apart, and says when there is no price at all', () => {
    const rows: CostRow[] = [
      { name: 'Motor', qty: 1, owned: 1, price: price(10) },
      { name: 'Belt', qty: 1, owned: 0, price: price(3, { currency: 'GBP' }) },
    ];
    expect(shown(rows)).toEqual({
      totals: ['€10.00', '€0.00', '£3.00', '£3.00'],
      lines: ['Each currency has its own totals: they are not added up.'],
    });
    expect(shown([{ name: 'Glue', qty: 1, owned: 0 }], true)).toEqual({ totals: [], lines: ['No prices yet.'] });
    expect(shown([])).toEqual({ totals: [], lines: [] });
  });
});
