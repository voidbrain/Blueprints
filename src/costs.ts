// What the bought parts of a version cost (F-031-T03). No imports: the page compiles it too.

/** What one piece cost when somebody looked: `seen` is that day, and a `guess` is a price nobody has looked up. */
export type Price = { amount: number; currency: string; seen: string; basis: 'checked' | 'guess' };

/** `elsewhere`: a part FPVBuddy counts, whose price is not stored here. */
export type CostRow = { name: string; qty: number; owned: number; price?: Price; elsewhere?: boolean };

export type Cost = {
  // One line per currency, never added up. `toBuy` leaves out the pieces that are owned.
  totals: { currency: string; all: number; toBuy: number }[];
  // The parts of each kind, by name.
  withoutPrice: string[];
  guesses: string[];
  olderThan90Days: string[];
  inFpvBuddy: string[];
};

export const BOUGHT_CATEGORIES = ['fpv', 'rc', 'other'] as const;
// Q3: an `fpv` or `rc` row is checked against FPVBuddy's spares; any other row carries its own `owned` count.
export type BoughtCategory = (typeof BOUGHT_CATEGORIES)[number];
export const isBoughtCategory = (value: string): value is BoughtCategory =>
  (BOUGHT_CATEGORIES as readonly string[]).includes(value);
export const CATEGORY_HELP = 'write fpv, rc or other, or leave it empty';

/** A part of these kinds is counted in FPVBuddy, never here. */
export const inFpvBuddy = (category?: string): boolean => category === 'fpv' || category === 'rc';

export const PRICE_HELP = 'write an amount and its currency, such as 12.50 EUR';
export const SEEN_HELP = 'write the day the price was seen, such as 2026-12-24';
const DAY = 24 * 60 * 60 * 1000;
const SIGNS: Record<string, string> = { '€': 'EUR', '£': 'GBP' };

/** A day that exists, as `2026-12-24`. */
export function isDay(text: string): boolean {
  const day = new Date(`${text}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(day.getTime()) && day.toISOString().startsWith(text);
}

/** `12.50 EUR`, `12,5 eur`, `€12` or `12 €`; undefined for anything else, such as `1,000 EUR` or no currency. */
export function readPrice(text: string): Pick<Price, 'amount' | 'currency'> | undefined {
  const [, before, amount, after] = /^([€£])?\s*(\d{1,9}(?:[.,]\d{1,2})?)\s*([€£]|[a-z]{3})?$/i.exec(text.trim()) ?? [];
  const sign = before ?? after;
  if (!amount || !sign || (before && after)) return undefined;
  return { amount: Number(amount.replace(',', '.')), currency: SIGNS[sign] ?? sign.toUpperCase() };
}

export const priceText = ({ amount, currency }: Price): string => `${amount.toFixed(2)} ${currency}`;

// The 90th day itself is not older than 90 days.
export const isOld = (seen: string, today: Date): boolean => today.getTime() - Date.parse(seen) >= 91 * DAY;

export function costOf(rows: CostRow[], today: Date): Cost {
  const cents = new Map<string, { all: number; toBuy: number }>();
  for (const { qty, owned, price } of rows) {
    if (!price) continue;
    const total = cents.get(price.currency) ?? { all: 0, toBuy: 0 };
    const one = Math.round(price.amount * 100);
    total.all += one * qty;
    total.toBuy += one * Math.max(0, qty - owned);
    cents.set(price.currency, total);
  }
  const named = (test: (row: CostRow) => boolean) => rows.filter(test).map(({ name }) => name);
  return {
    totals: [...cents]
      .map(([currency, { all, toBuy }]) => ({ currency, all: all / 100, toBuy: toBuy / 100 }))
      .sort((a, b) => a.currency.localeCompare(b.currency)),
    withoutPrice: named(({ price, elsewhere }) => !price && !elsewhere),
    guesses: named(({ price }) => price?.basis === 'guess'),
    olderThan90Days: named(({ price }) => price !== undefined && isOld(price.seen, today)),
    inFpvBuddy: named(({ elsewhere }) => elsewhere === true),
  };
}
