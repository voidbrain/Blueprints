import { type EditColumn, type EditRow, parsePastedRows } from '@voidbrain/bricks/components';
import {
  BOUGHT_CATEGORIES,
  CATEGORY_HELP,
  type CostRow,
  inFpvBuddy,
  isBoughtCategory,
  isDay,
  PRICE_HELP,
  readPrice,
  SEEN_HELP,
} from '../../../src/costs';
import type { PageRow } from '../../../src/page-types';
import { PART_REF } from '../../../src/refs';

// The parts list as Bricks' edit table holds it (F-004-T01): Owned is a tick box, as in the approved mock, with the
// count it stands for beside it. The count is what is saved, and it changes only where the owner can see it.
export type PartsRow = {
  // Its place in the saved list; null or none for a new row.
  row?: number | null;
  part: string;
  quantity: number | null;
  supplier: string;
  link: string;
  owned: boolean;
  count: number | null;
  // Ticked by hand: the count follows the quantity until a count is written.
  all?: boolean;
  // The count before the last tick, given back when it is undone.
  before?: number | null;
  // A bought part's category (`fpv`, `rc`, `other` or empty for none); printed parts have none.
  category?: string;
  // What one piece costs, as typed (F-031-T03); none of the three until a price is written.
  price?: string;
  seen?: string;
  checked?: boolean;
};

export const COLUMNS: EditColumn[] = [
  { key: 'part', label: 'Part', type: 'text' },
  { key: 'quantity', label: 'Qty', type: 'number' },
  { key: 'supplier', label: 'Supplier', type: 'text' },
  { key: 'link', label: 'Link', type: 'link' },
  { key: 'owned', label: 'Owned', type: 'yes-no' },
  { key: 'count', label: 'Owned count', type: 'number' },
  { key: 'price', label: 'Price', type: 'text' },
  { key: 'seen', label: 'Price seen', type: 'text' },
  { key: 'checked', label: 'Price checked', type: 'yes-no' },
  {
    key: 'category',
    label: 'Category',
    type: 'choice',
    options: BOUGHT_CATEGORIES.map((value) => ({ value, label: value })),
    editable: ({ part }) => !PART_REF.test(String(part ?? '').trim()),
    notEditableText: '—',
  },
];
// What a paste brings: the columns up to Owned, which takes yes, no or a count, then the price's three and category.
// Pasted words are read below, so that a wrong one is named with its row.
const PASTED: EditColumn[] = [
  ...COLUMNS.filter(({ key }) => key !== 'count').map((column): EditColumn =>
    column.type === 'yes-no' || column.type === 'choice'
      ? { key: column.key, label: column.label, type: 'text' }
      : column,
  ),
];
const HEADINGS = [
  ['part', 'parte', 'pezzo', 'componente'],
  ['qty', 'quantity', 'qtà', 'qta', 'q.tà', 'q.ta', 'quantità', 'quantita'],
  ['supplier', 'fornitore'],
  ['link', 'url', 'collegamento'],
  ['owned', 'posseduto', 'posseduti'],
  ['price', 'prezzo'],
  ['price seen', 'seen', 'date', 'data'],
  ['price checked', 'checked', 'verificato', 'controllato'],
  ['category', 'categoria'],
];
const YES = ['yes', 'true', 'sì', 'si', 'vero'];
const NO = ['no', 'false', 'falso'];
const MAX_PASTED = 1000;

const covers = (count: number | null, quantity: number | null) =>
  count !== null && quantity !== null && count >= quantity;
const nameOf = (part: string) => part.trim().toLowerCase();

export function fromSaved(rows: readonly PageRow[]): PartsRow[] {
  return rows.map(({ owned, ...row }) => ({ ...row, owned: covers(owned, row.quantity), count: owned }));
}

function ticked(row: PartsRow, owned: boolean): PartsRow {
  const { count, before = owned ? null : 0, quantity } = row;
  if (owned && covers(before, quantity)) return { ...row, owned, count: before, before: count, all: false };
  if (owned) return { ...row, owned, count: quantity, before: count, all: true };
  return { ...row, owned, count: covers(before, quantity) ? 0 : before, before: count, all: false };
}

// Whether a price was emptied, or a complete one is no longer the same; `12,5 eur` still is `12.50 EUR`.
function otherPrice(before = '', now = ''): boolean {
  const [was, is] = [readPrice(before), readPrice(now)];
  return (
    (before !== '' && now === '') || (was !== undefined && (was.amount !== is?.amount || was.currency !== is.currency))
  );
}

/** The rows after an edit in the table, whose box and count are made to agree in each changed row. */
export function edited(next: readonly EditRow[], old: readonly PartsRow[]): PartsRow[] {
  return (next as readonly PartsRow[]).map((row, i) => {
    const was = old[i];
    // a row added or removed changes no cell
    if (next.length !== old.length || !was || row === was) return row;
    if (row.part !== was.part && PART_REF.test(row.part.trim()) && row.category) {
      row = { ...row, category: '' };
    }
    if (row.price !== was.price) {
      // The day and the tick belong to the price that was seen: another one, or none, starts without them. They come
      // from the old row, because the table may not have been drawn since the last key.
      const { seen, checked } = otherPrice(was.price, row.price) ? { seen: '', checked: false } : was;
      row = { ...row, seen, checked };
    }
    if (row.owned !== was.owned) return ticked({ ...row, owned: was.owned }, row.owned);
    const all = row.all === true && row.count === was.count;
    const count = all ? row.quantity : row.count;
    return { ...row, all, count, owned: all || covers(count, row.quantity) };
  });
}

/** Each new row whose part is a saved one no longer in the table takes its place, and its count when it has none. */
function rejoined(rows: readonly PartsRow[], saved: readonly PageRow[], present: readonly PartsRow[]): PartsRow[] {
  const used = new Set(present.map(({ row }) => row ?? null));
  return rows.map((row) => {
    if (row.row != null) return row;
    const back = saved.find((old) => !used.has(old.row ?? null) && nameOf(old.part) === nameOf(row.part));
    if (!back) return { ...row, row: null };
    used.add(back.row ?? null);
    const count = row.count ?? back.owned;
    // An empty one was not chosen: Add row starts with it.
    const category = row.category || back.category;
    const { price, seen, checked } = row.price ? row : back;
    return {
      ...row,
      row: back.row ?? null,
      count,
      ...(category !== undefined && { category }),
      price,
      seen,
      checked,
      owned: row.owned || covers(count, row.quantity),
    };
  });
}

/** The rows as the service saves them. */
export function toSave(rows: readonly PartsRow[], saved: readonly PageRow[]): PageRow[] {
  return rejoined(rows, saved, rows).map(
    ({ row = null, part, quantity, supplier, link, count, category, price, seen, checked }) => ({
      row,
      part,
      quantity,
      supplier,
      link,
      owned: count,
      ...(category !== undefined && { category }),
      ...((price ?? seen ?? checked) !== undefined && {
        price: price ?? '',
        seen: seen ?? '',
        checked: checked ?? false,
      }),
    }),
  );
}

/** The bought rows for the totals; a price that cannot be read yet counts as none. */
export function toCost(rows: readonly PartsRow[], fpvbuddy: readonly number[] = []): CostRow[] {
  return rows
    .filter(({ part }) => part.trim() !== '' && !PART_REF.test(part.trim()))
    .map(({ row, part, quantity, count, category, price, seen, checked }) => {
      const read = readPrice(price ?? '');
      const day = seen?.trim() ?? '';
      return {
        name: part.trim(),
        qty: quantity ?? 0,
        owned: count ?? 0,
        ...(read && isDay(day) && { price: { ...read, seen: day, basis: checked ? 'checked' : 'guess' } }),
        elsewhere: category !== undefined ? inFpvBuddy(category) : fpvbuddy.includes(row ?? -1),
      };
    });
}

function columnsFor(cells: string[]): EditColumn[] | undefined {
  if (cells[0] === '' || cells.length > HEADINGS.length) return undefined;
  const picked: EditColumn[] = [];
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i]!;
    const at = cell === '' ? i : HEADINGS.findIndex((names) => names.includes(cell));
    const col = PASTED[at];
    if (!col || picked.includes(col)) return undefined;
    picked.push(col);
  }
  return [...picked, ...PASTED.filter((col) => !picked.includes(col))];
}

/** Rows copied from a spreadsheet, or every reason they cannot be added, by pasted line and column. */
export function pasted(
  text: string,
  present: readonly PartsRow[],
  saved: readonly PageRow[],
): { rows: PartsRow[]; errors: string[] } {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const cells = lines[0]!.split('\t').map((cell) => cell.trim().toLowerCase());
  const columns = columnsFor(cells);
  if (columns) lines[0] = '';
  // where each row was in the paste: empty lines and the heading are no rows
  const at = lines.flatMap((line, i) => (line.trim() === '' ? [] : [i + 1]));
  if (at.length > MAX_PASTED) return { rows: [], errors: [`${at.length} rows: paste ${MAX_PASTED} at most`] };
  const parsed = parsePastedRows(lines.join('\n'), columns ?? PASTED);
  const errors = [...parsed.errors];
  const fresh = parsed.rows.map((cell, i) => {
    const {
      part,
      quantity,
      supplier,
      link,
      owned: said,
      category: rawCategory,
      ...cost
    } = cell as Omit<PartsRow, 'owned' | 'checked' | 'category'> &
      Record<'owned' | 'category' | 'price' | 'seen' | 'checked', string>;
    if (quantity !== null && (!Number.isInteger(quantity) || quantity < 1)) {
      errors.push(`Row ${at[i]}, Qty: write a whole number, 1 or more`);
    }
    const word = said.toLowerCase();
    const count = /^\d{1,9}(?:[.,]0{1,2})?$/.test(word) ? parseInt(word, 10) : null;
    if (word !== '' && count === null && !YES.includes(word) && !NO.includes(word)) {
      errors.push(`Row ${at[i]}, Owned: write yes, no or a whole number`);
    }
    const category = rawCategory.trim().toLowerCase();
    if (category !== '') {
      if (PART_REF.test(part.trim())) errors.push(`Row ${at[i]}, Category: a printed part has none`);
      else if (!isBoughtCategory(category)) errors.push(`Row ${at[i]}, Category: ${CATEGORY_HELP}`);
    }
    const counted = isBoughtCategory(category) && inFpvBuddy(category);
    if (counted && (count !== null || YES.includes(word))) {
      errors.push(`Row ${at[i]}, Owned: FPVBuddy counts this part`);
    }
    const { price, seen } = cost;
    const checked = cost.checked.toLowerCase();
    if (price !== '' && !readPrice(price)) errors.push(`Row ${at[i]}, Price: ${PRICE_HELP}`);
    if (price === '' && (seen !== '' || YES.includes(checked))) errors.push(`Row ${at[i]}, Price: ${PRICE_HELP}`);
    if (price !== '' && !isDay(seen)) errors.push(`Row ${at[i]}, Price seen: ${SEEN_HELP}`);
    if (checked !== '' && !YES.includes(checked) && !NO.includes(checked)) {
      errors.push(`Row ${at[i]}, Price checked: write yes or no`);
    }
    if (counted && price !== '') {
      errors.push(`Row ${at[i]}, Price: FPVBuddy counts this part, and its price belongs there`);
    }
    const priced = price !== '' && { price, seen, checked: YES.includes(checked) };
    const categorised = isBoughtCategory(category) && { category };
    return {
      word,
      row: { row: null, part, quantity, supplier, link, owned: false, count, ...categorised, ...priced },
    };
  });
  if (errors.length > 0) return { rows: [], errors };
  const rows = rejoined(
    fresh.map(({ row }) => row),
    saved,
    present,
  ).map((row, i) => {
    const { word } = fresh[i]!;
    const owned = covers(row.count, row.quantity);
    if (YES.includes(word) && !owned) return ticked({ ...row, owned }, true);
    if (NO.includes(word) && owned) return ticked({ ...row, owned }, false);
    return { ...row, owned };
  });
  return { rows, errors };
}
