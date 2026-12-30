// The blueprint page's data (F-004-T01): a version's parts list and notes as the page edits them, and a save back into
// bom.json and version.json, or the notes file that version.json names (B-017). A save keeps what the page does not show (positions, category) unless the part is
// renamed, and writes nothing when any row is wrong or a file cannot be written.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';

import { writeAtomic } from './atomic.ts';
import {
  CATEGORY_HELP,
  inFpvBuddy,
  isBoughtCategory,
  isDay,
  PRICE_HELP,
  priceText,
  readPrice,
  SEEN_HELP,
  type Price,
} from './costs.ts';
import { blueprintDrawing } from './drawing.ts';
import { modelsOf, type PartModels } from './models.ts';
import { evaluationOf } from './evaluation.ts';
import type { BlueprintLink, PageData, PageModel, PagePicture, PageRow } from './page-types.ts';
import { picturesOf } from './pictures.ts';
import { isHttpLink, PART_REF } from './refs.ts';
import { parseBlueprint, parseBom, parsePart, splitPartRef, type BomRow, type Part } from './schemas.ts';
import { SLUG, VERSION_ID, sha256Of } from './patterns.ts';
import { checkInput, checkText, isThere, load, pickVersion, readJson, ToolError } from './store.ts';
import { aliasClashes, printedPartProblem } from './validate.ts';

export type { PageRow };

const PRINTED = 'Printed';
// Notes may be the name of a Markdown file beside version.json instead of the text itself.
const NOTES_FILE = /^notes\/[A-Za-z0-9][A-Za-z0-9._-]*\.md$/;
const ROW_KEYS = ['row', 'part', 'quantity', 'supplier', 'link', 'owned', 'category', 'price', 'seen', 'checked'];

function picturesFor(root: string, blueprint: string, version: string): Pick<PageData, 'pictures' | 'picturesProblem'> {
  const { pictures, problems } = picturesOf(root, blueprint, `v${version}`);
  return {
    pictures: pictures.map(({ file, text }): PagePicture => ({
      src: `/api/blueprints/${blueprint}/${version}/images/${file}`,
      text,
    })),
    ...(problems.length > 0 && { picturesProblem: problems.join('\n') }),
  };
}

function evaluationFor(
  root: string,
  blueprint: string,
  version: string,
): Pick<PageData, 'evaluation' | 'evaluationProblem'> {
  const { evaluation, problems } = evaluationOf(root, blueprint, `v${version}`);
  if (!evaluation) return problems.length > 0 ? { evaluationProblem: problems.join('\n') } : {};
  const { schema: _schema, ...shown } = evaluation;
  return { evaluation: shown };
}

function modelsFor(at: string, ...list: Parameters<typeof modelsOf>): Pick<PageData, 'models' | 'modelsProblem'> {
  const { models, problem } = modelsOf(...list);
  return { models: models.map((model) => modelFor(at, model, problem)), ...(problem && { modelsProblem: problem }) };
}

function modelFor(at: string, { part, name, files }: PartModels, unreadable?: string): PageModel {
  const missing = files
    .filter((file) => !file.path && !unreadable)
    .map((file) => `${file.name} is not in the files folder.`);
  const problem = files.length === 0 ? 'No 3D file is stored for this part.' : missing.join(' ');
  return {
    part,
    name,
    files: files
      .filter((file) => file.path)
      .map((file) => ({ name: file.name, src: `${at}/models/${file.sha256.slice('sha256:'.length)}` })),
    ...(problem && { problem }),
  };
}

// A design with no version yet has no picture either.
function firstPicture(root: string, blueprint: string): string | undefined {
  try {
    return picturesFor(root, blueprint, pickVersion(root, blueprint, undefined)).pictures[0]?.src;
  } catch (error) {
    if (error instanceof ToolError) return undefined;
    throw error;
  }
}

// A data problem without the machine's folders.
const wordsOf = (error: ToolError, root: string) => error.message.replaceAll(`${root}${sep}`, '');

export function listBlueprints(root: string): BlueprintLink[] {
  const base = join(root, 'blueprints');
  if (!existsSync(base)) return [];
  return readdirSync(base, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && isThere(join(base, entry.name, 'blueprint.json')))
    .map(({ name: folder }): BlueprintLink => {
      try {
        const { name } = readJson(join(base, folder, 'blueprint.json'), parseBlueprint);
        const picture = firstPicture(root, folder);
        return { blueprint: folder, name, ...(picture && { picture }) };
      } catch (error) {
        // One broken design must not hide the others.
        if (!(error instanceof ToolError)) throw error;
        return { blueprint: folder, name: folder, problem: wordsOf(error, root) };
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

type Notes = {
  // The file version.json names; undefined when its notes are the text itself.
  file?: string;
  bytes?: Buffer;
  text: string;
  problem?: string;
  // The file is there and cannot be read: a save leaves it alone.
  locked?: true;
};

function notesOf(dir: string, notes = ''): Notes {
  if (!NOTES_FILE.test(notes)) return { text: notes };
  const file = join(dir, notes);
  try {
    const [folder, found] = [join(dir, 'notes'), file].map((path) => lstatSync(path, { throwIfNoEntry: false }));
    if (!folder || (folder.isDirectory() && !found)) {
      return { file, text: '', problem: `The notes file ${notes} is missing.` };
    }
    // A link is not followed. Bytes that are not UTF-8 would be lost in a save.
    if (folder.isDirectory() && found?.isFile()) {
      const bytes = readFileSync(file);
      return { file, bytes, text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) };
    }
  } catch {
    // said below
  }
  const problem = `The notes file ${notes} cannot be read, so a save leaves it as it is. The rest of the page works.`;
  return { file, text: notes, problem, locked: true };
}

// The version's files as they are on disk now: the two, and the notes file when it names one.
function filesOf(root: string, blueprint: string, version: string, named?: string) {
  const dir = join(root, 'blueprints', blueprint, `v${version}`);
  const [bom, meta] = [join(dir, 'bom.json'), join(dir, 'version.json')];
  const notes = notesOf(dir, named);
  const base = sha256Of(
    Buffer.concat([
      readFileSync(bom),
      readFileSync(meta),
      // An empty file that can no longer be read is a change too.
      notes.locked ? Buffer.from('unreadable') : (notes.bytes ?? Buffer.alloc(0)),
    ]),
  );
  const all = [bom, meta, ...(notes.file && notes.bytes ? [notes.file] : [])];
  const saved = new Date(Math.max(...all.map((file) => statSync(file).mtimeMs))).toISOString();
  return { bom, meta, notes, base, saved };
}

// What the owner can do about two parts one word names: the alias is in the part's own file, not on this page.
const repair = (clash: string) =>
  `${clash}. Take one of the two parts out of the list, or change the alias in its part.json.`;

// A wrong wiring file is said on the page and closes nothing else: a save answers with this page too.
function drawingOf(root: string, blueprint: string, version: string): Pick<PageData, 'drawing' | 'drawingProblem'> {
  if (!existsSync(join(root, 'blueprints', blueprint, `v${version}`, 'wiring.json'))) return {};
  try {
    const { wiring, layout } = blueprintDrawing(root, { blueprint, version });
    return { drawing: { parts: wiring.parts, wires: wiring.wires, ...(layout && { layout }) } };
  } catch (error) {
    if (!(error instanceof ToolError)) throw error;
    return { drawingProblem: wordsOf(error, root) };
  }
}

export function openPage(root: string, id: string, wanted?: string, filesRoot?: string): PageData {
  const blueprintId = checkText({ blueprint: id }, 'blueprint', SLUG);
  const { blueprint, meta, bom, parts, version, warnings } = load(root, blueprintId, wanted);
  const { base, saved, notes } = filesOf(root, blueprint.id, version, meta.notes);
  const hashes = bom.rows.flatMap((row) => {
    if (row.kind !== 'printed') return [];
    const { id: part, revision } = splitPartRef(row.part);
    return parts.get(part)?.revisions[revision - 1]?.files.map((file) => file.sha256) ?? [];
  });
  const rows = bom.rows.map((row, i): PageRow => ({
    row: i,
    part: row.kind === 'printed' ? row.part : row.model,
    quantity: row.qty,
    supplier: row.kind === 'printed' ? PRINTED : (row.supplier ?? ''),
    link: row.kind === 'printed' ? '' : (row.link ?? ''),
    owned: row.owned ?? null,
    ...(row.kind === 'bought' && row.category && { category: row.category }),
    ...(row.kind === 'bought' &&
      row.price && { price: priceText(row.price), seen: row.price.seen, checked: row.price.basis === 'checked' }),
  }));
  const fpvbuddy = bom.rows.flatMap((row, i) => (row.kind === 'bought' && inFpvBuddy(row.category) ? [i] : []));
  return {
    blueprint: blueprint.id,
    name: blueprint.name,
    version,
    status: meta.status,
    parts: rows.length,
    files: new Set(hashes).size,
    saved,
    base,
    notes: notes.text,
    ...(notes.problem && { notesProblem: notes.problem }),
    ...(notes.locked && { notesLocked: notes.locked }),
    rows,
    ...(fpvbuddy.length > 0 && { fpvbuddy }),
    ...evaluationFor(root, blueprint.id, version),
    ...picturesFor(root, blueprint.id, version),
    ...modelsFor(`/api/blueprints/${blueprint.id}/${version}`, bom.rows, parts, filesRoot),
    ...drawingOf(root, blueprint.id, version),
    ...(warnings.length > 0 && { notices: warnings.map(repair) }),
  };
}

/** The save wrote its files, and only the page after it could not be read. */
export class SavedError extends ToolError {}

// One page row, its fields of the right types and its `row` a saved row no other row names; undefined when it is not.
function rowOf(input: unknown, saved: BomRow[], used: Set<number>): PageRow | undefined {
  if (typeof input !== 'object' || input === null || Object.keys(input).some((key) => !ROW_KEYS.includes(key))) return;
  const {
    row = null,
    part,
    quantity,
    supplier,
    link,
    owned,
    category,
    price,
    seen,
    checked,
  } = input as Record<string, unknown>;
  if (row !== null && (typeof row !== 'number' || !saved[row] || used.has(row))) return;
  if (quantity !== null && typeof quantity !== 'number') return;
  if (typeof part !== 'string' || typeof supplier !== 'string' || typeof link !== 'string') return;
  if (owned !== null && typeof owned !== 'number') return;
  if (category !== undefined && typeof category !== 'string') return;
  if (price !== undefined && typeof price !== 'string') return;
  if (seen !== undefined && typeof seen !== 'string') return;
  if (checked !== undefined && typeof checked !== 'boolean') return;
  if (row !== null) used.add(row);
  return {
    row,
    part: part.trim(),
    quantity,
    supplier: supplier.trim(),
    link: link.trim(),
    owned,
    ...(category !== undefined && { category: category.trim() }),
    price,
    seen,
    checked,
  };
}

// The price a row is saved with. A page from before prices existed sends none of the three: the saved one stays.
function priceOf(
  { price, seen, checked }: PageRow,
  saved: Price | undefined,
  bad: (column: string, why: string) => void,
): Price | undefined {
  if (price === undefined && seen === undefined && checked === undefined) return saved;
  const day = seen?.trim() ?? '';
  if (!price?.trim()) {
    if (day || checked) bad('Price', 'write the price, or clear its day and its tick');
    return undefined;
  }
  const read = readPrice(price);
  if (!read) bad('Price', PRICE_HELP);
  if (!isDay(day)) bad('Price seen', SEEN_HELP);
  return read && { ...read, seen: day, basis: checked ? 'checked' : 'guess' };
}

// What the page does not show of a saved row belongs to its part: a row renamed to another part leaves it behind.
const samePart = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function savePage(root: string, id: string, input: unknown, filesRoot?: string): PageData {
  const args = checkInput(input, ['version', 'base', 'notes', 'rows']);
  const blueprintId = checkText({ blueprint: id }, 'blueprint', SLUG);
  const wanted = checkText(args, 'version', VERSION_ID);
  if (!wanted) throw new ToolError('version: required');
  if (typeof args.notes !== 'string') throw new ToolError('notes: must be text');
  if (!Array.isArray(args.rows)) throw new ToolError('rows: must be a list');
  const { blueprint, meta, bom, version } = load(root, blueprintId, wanted);
  if (meta.status === 'frozen') throw new ToolError(`version ${version} is frozen: its parts list and notes stay`);
  const files = filesOf(root, blueprint.id, version, meta.notes);
  if (args.base !== files.base) {
    throw new ToolError('This version changed since you opened it. Copy what you need, then reload the page.');
  }

  const problems: string[] = [];
  const notices: string[] = [];
  const parts = new Map<string, Part>();
  const used = new Set<number>();
  const rows = args.rows.flatMap((value: unknown, i: number): BomRow[] => {
    const bad = (column: string, why: string) => problems.push(`Row ${i + 1}, ${column}: ${why}`);
    const row = rowOf(value, bom.rows, used);
    if (!row) {
      problems.push(`Row ${i + 1}: not a row of this page`);
      return [];
    }
    const old = row.row == null ? undefined : bom.rows[row.row];
    if (row.part === '') bad('Part', 'write a part');
    const qty = row.quantity ?? 0;
    if (!Number.isInteger(qty) || qty < 1) bad('Qty', 'write a whole number, 1 or more');
    const owned = row.owned === null ? {} : { owned: row.owned };
    if (row.owned !== null && (!Number.isInteger(row.owned) || row.owned < 0)) {
      bad('Owned', 'write a whole number, 0 or more');
    }
    if (PART_REF.test(row.part)) {
      const partId = row.part.slice(0, row.part.indexOf('@'));
      const file = join(root, 'parts', partId, 'part.json');
      if (existsSync(file) && !parts.has(partId)) parts.set(partId, readJson(file, parsePart));
      const why = printedPartProblem(row.part, parts);
      if (why) bad('Part', why);
      if (row.supplier !== '' && row.supplier !== PRINTED) bad('Supplier', 'a printed part has none');
      if (row.link !== '') bad('Link', 'a printed part has none');
      if (row.category) bad('Category', 'a printed part has none');
      if (row.price?.trim()) bad('Price', 'a printed part has none');
      const same = old?.kind === 'printed' && splitPartRef(old.part).id === partId;
      const positions = same && old.positions ? { positions: old.positions } : {};
      return [{ kind: 'printed', part: row.part, qty, ...positions, ...owned }];
    }
    if (row.link !== '' && !isHttpLink(row.link)) bad('Link', 'write an http or https link');
    if (row.category !== undefined && row.category !== '' && !isBoughtCategory(row.category)) {
      bad('Category', CATEGORY_HELP);
    }
    const had = old?.kind === 'bought' ? old : undefined;
    const same = had !== undefined && samePart(had.model, row.part);
    const unchanged = row.category === undefined || row.category === (had?.category ?? '');
    const dropped = had !== undefined && !same && unchanged;
    const picked = dropped ? undefined : row.category === undefined ? had?.category : row.category || undefined;
    const category = picked && isBoughtCategory(picked) ? { category: picked } : {};
    if (dropped && had && inFpvBuddy(had.category)) {
      notices.push(
        `${had.model} is now ${row.part}. FPVBuddy no longer counts it: ` +
          'set its category again in the parts table, or fill in Owned.',
      );
    }
    const counted = inFpvBuddy(category.category);
    if (row.owned !== null && counted) bad('Owned', 'FPVBuddy counts this part');
    const price = priceOf(row, same ? had?.price : undefined, bad);
    if (price && counted) bad('Price', 'FPVBuddy counts this part, and its price belongs there');
    if (had?.price && !same && row.price === undefined) {
      notices.push(`${had.model} is now ${row.part}, and its price was not kept: write the new one.`);
    }
    return [
      {
        kind: 'bought',
        model: row.part,
        qty,
        ...category,
        ...owned,
        ...(row.supplier && { supplier: row.supplier }),
        ...(row.link && { link: row.link }),
        ...(price && { price }),
      },
    ];
  });
  problems.push(...aliasClashes([...parts.values()]).map(repair));
  if (problems.length > 0) throw new ToolError(problems.join('\n'));

  // The format's own check last, so the page never writes a file the validator refuses.
  const next = parseBom({ schema: 1, rows });
  if (!next.ok) throw new ToolError(next.problems.join('\n'));
  const { notes: _old, ...rest } = meta;
  const text = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
  const before = readFileSync(files.bom);
  let listWritten = false;
  try {
    writeAtomic(files.bom, text(next.value));
    listWritten = true;
    const { file, bytes, locked } = files.notes;
    if (file) {
      // A missing file is made for the text that goes in it, not for none.
      if (!locked && (bytes || args.notes.trim() !== '')) {
        mkdirSync(dirname(file), { recursive: true });
        writeAtomic(file, args.notes);
      }
    } else writeAtomic(files.meta, text(args.notes.trim() === '' ? rest : { ...rest, notes: args.notes }));
  } catch (error) {
    // Both files or neither: the old parts list goes back, so the same save works when the cause is gone.
    if (listWritten) putBack(files.bom, before);
    if (['EACCES', 'EPERM', 'EROFS'].includes((error as NodeJS.ErrnoException).code ?? '')) {
      throw new ToolError(
        `Nothing was saved: the folder of version ${version} is read-only. Make it writable, then save again.`,
      );
    }
    process.stderr.write(`${String(error)}\n`);
    throw new ToolError('The files could not be written, so nothing was saved. Try again.');
  }
  try {
    return { ...openPage(root, blueprint.id, version, filesRoot), ...(notices.length > 0 && { notices }) };
  } catch (error) {
    if (!(error instanceof ToolError)) process.stderr.write(`${String(error)}\n`);
    const why = error instanceof ToolError ? error.message : 'a file cannot be read';
    throw new SavedError(`Saved, but the page could not be opened again: ${why}. Reload it before the next change.`);
  }
}

function putBack(file: string, before: Buffer): void {
  try {
    writeAtomic(file, before);
  } catch (error) {
    process.stderr.write(`${String(error)}\n`);
    throw new ToolError('The parts list was saved, but the notes were not. Copy the notes, then reload the page.');
  }
}
