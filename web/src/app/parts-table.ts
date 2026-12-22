import { type EditColumn, type EditRow, parsePastedRows } from '@voidbrain/bricks/components';
import type { PageRow } from '../../../src/page-types';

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
};

export const COLUMNS: EditColumn[] = [
  { key: 'part', label: 'Part', type: 'text' },
  { key: 'quantity', label: 'Qty', type: 'number' },
  { key: 'supplier', label: 'Supplier', type: 'text' },
  { key: 'link', label: 'Link', type: 'link' },
  { key: 'owned', label: 'Owned', type: 'yes-no' },
  { key: 'count', label: 'Owned count', type: 'number' },
];
// What a paste brings: the columns up to Owned, which takes yes, no or a count.
const PASTED: EditColumn[] = COLUMNS.slice(0, 5).map((column) =>
  column.key === 'owned' ? { ...column, type: 'text' } : column,
);
const HEADINGS = [
  ['part', 'parte', 'pezzo', 'componente'],
  ['qty', 'quantity', 'qtà', 'qta', 'q.tà', 'q.ta', 'quantità', 'quantita'],
  ['supplier', 'fornitore'],
  ['link', 'url', 'collegamento'],
  ['owned', 'posseduto', 'posseduti'],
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

/** The rows after an edit in the table, whose box and count are made to agree in each changed row. */
export function edited(next: readonly EditRow[], old: readonly PartsRow[]): PartsRow[] {
  return (next as readonly PartsRow[]).map((row, i) => {
    const was = old[i];
    // a row added or removed changes no cell
    if (next.length !== old.length || !was || row === was) return row;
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
    return { ...row, row: back.row ?? null, count, owned: row.owned || covers(count, row.quantity) };
  });
}

/** The rows as the service saves them. */
export function toSave(rows: readonly PartsRow[], saved: readonly PageRow[]): PageRow[] {
  return rejoined(rows, saved, rows).map(({ row = null, part, quantity, supplier, link, count }) => ({
    row,
    part,
    quantity,
    supplier,
    link,
    owned: count,
  }));
}

/** Rows copied from a spreadsheet, or every reason they cannot be added, by pasted line and column. */
export function pasted(
  text: string,
  present: readonly PartsRow[],
  saved: readonly PageRow[],
): { rows: PartsRow[]; errors: string[] } {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const cells = lines[0]!.split('\t').map((cell) => cell.trim().toLowerCase());
  const heading = cells[0] !== '' && cells.every((cell, i) => cell === '' || HEADINGS[i]?.includes(cell));
  if (heading) lines[0] = '';
  // where each row was in the paste: empty lines and the heading are no rows
  const at = lines.flatMap((line, i) => (line.trim() === '' ? [] : [i + 1]));
  if (at.length > MAX_PASTED) return { rows: [], errors: [`${at.length} rows: paste ${MAX_PASTED} at most`] };
  const parsed = parsePastedRows(lines.join('\n'), PASTED);
  const errors = [...parsed.errors];
  const fresh = parsed.rows.map((cell, i) => {
    const { part, quantity, supplier, link, owned: said } = cell as Omit<PartsRow, 'owned'> & { owned: string };
    if (quantity !== null && (!Number.isInteger(quantity) || quantity < 1)) {
      errors.push(`Row ${at[i]}, Qty: write a whole number, 1 or more`);
    }
    const word = said.toLowerCase();
    const count = /^\d{1,9}(?:[.,]0{1,2})?$/.test(word) ? parseInt(word, 10) : null;
    if (word !== '' && count === null && !YES.includes(word) && !NO.includes(word)) {
      errors.push(`Row ${at[i]}, Owned: write yes, no or a whole number`);
    }
    return { word, row: { row: null, part, quantity, supplier, link, owned: false, count } };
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
