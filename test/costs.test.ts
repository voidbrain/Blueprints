// What a design costs (F-031-T03), with invented parts and prices only.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { costOf, isDay, readPrice, type CostRow, type Price } from '../src/costs.ts';

const TODAY = new Date('2026-12-24T15:00:00Z');
const price = (amount: number, over: Partial<Price> = {}): Price => ({
  amount,
  currency: 'EUR',
  seen: '2026-12-01',
  basis: 'checked',
  ...over,
});
const row = (name: string, qty: number, owned: number, more: Partial<CostRow> = {}): CostRow => ({
  name,
  qty,
  owned,
  ...more,
});

test('two totals: every part, and the pieces that are not owned yet', () => {
  const cost = costOf(
    [
      row('Gear motor', 4, 1, { price: price(12.35) }),
      row('Screw', 24, 30, { price: price(0.1) }),
      row('Battery', 1, 0, { price: price(20, { basis: 'guess' }) }),
      row('Glue', 1, 0),
      row('Radio', 1, 0, { elsewhere: true }),
    ],
    TODAY,
  );
  assert.deepEqual(cost, {
    totals: [{ currency: 'EUR', all: 71.8, toBuy: 57.05 }],
    withoutPrice: ['Glue'],
    guesses: ['Battery'],
    olderThan90Days: [],
    inFpvBuddy: ['Radio'],
  });
});

test('currencies are never added up', () => {
  const rows = [
    row('Motor', 1, 0, { price: price(10, { currency: 'USD' }) }),
    row('Wheel', 2, 2, { price: price(3) }),
    row('Belt', 1, 0, { price: price(1.5) }),
  ];
  assert.deepEqual(costOf(rows, TODAY).totals, [
    { currency: 'EUR', all: 7.5, toBuy: 1.5 },
    { currency: 'USD', all: 10, toBuy: 10 },
  ]);
  assert.deepEqual(costOf([], TODAY).totals, []);
});

test('a price is old after 90 days, not on the 90th', () => {
  const seen = (day: string) => costOf([row('Motor', 1, 0, { price: price(1, { seen: day }) })], TODAY).olderThan90Days;
  assert.deepEqual(seen('2026-09-25'), []);
  assert.deepEqual(seen('2026-09-24'), ['Motor']);
});

test('a price is read with its currency, and only when it can be read one way', () => {
  for (const text of ['12.50 EUR', '12,5 eur', '€12.5', '12,50 €', ' 12.5EUR ']) {
    assert.deepEqual(readPrice(text), { amount: 12.5, currency: 'EUR' }, text);
  }
  assert.deepEqual(readPrice('£3'), { amount: 3, currency: 'GBP' });
  assert.deepEqual(readPrice('0 USD'), { amount: 0, currency: 'USD' });
  for (const text of [
    '',
    '12.50',
    '1,000 EUR',
    '1.000,50 EUR',
    '-2 EUR',
    '€12 EUR',
    '$12',
    'about 12 EUR',
    '1e3 EUR',
  ]) {
    assert.equal(readPrice(text), undefined, text);
  }
  assert.deepEqual(
    ['2026-12-24', '2028-02-29', '2026-02-30', '2026-13-01', '24/12/2026', '2026-12-24T10:00'].map(isDay),
    [true, true, false, false, false, false],
  );
});
