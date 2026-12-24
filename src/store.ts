// Read-only store over a data folder (layout in validate.ts) and the two read tools built on it (F-002-T01):
// `blueprintLookup` and `partFile`. Inputs are checked before any path is built; failures throw `ToolError`.
import { existsSync, readdirSync, readFileSync, statSync, type Dirent } from 'node:fs';
import { join } from 'node:path';

import { costOf, inFpvBuddy, type Cost, type Price } from './costs.ts';
import { evaluationOf } from './evaluation.ts';
import { extOf } from './files.ts';
import {
  parseBlueprint,
  parseBom,
  parsePart,
  parseVersion,
  splitPartRef,
  type Bom,
  type Evaluation,
  type Part,
  type Result,
} from './schemas.ts';
import { aliasClashes } from './validate.ts';

export class ToolError extends Error {}

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const VERSION_ID = /^\d+(?:\.\d+)*$/;
const POSITION = /^m[1-4]$/;

export type PartInfo = {
  part: string;
  name: string;
  revision: number;
  qty: number;
  positions: string[];
  material?: string;
  aliases?: string[];
};
export type BlueprintInfo = {
  blueprint: string;
  name: string;
  version: string;
  status: string;
  positions: string[];
  printed: PartInfo[];
  // `price` is what one piece costs, when the row says.
  bought: { model: string; qty: number; price?: Price }[];
  // Only when a row has a price (F-031-T03).
  cost?: Cost;
  // Whether it works, as its designer wrote it (F-031-T04).
  evaluation?: Omit<Evaluation, 'schema'>;
  warnings?: string[];
};
export type FileInfo = { name: string; sha256: string; path: string; base64?: string };
export type PartFileInfo = PartInfo & {
  side: 'left' | 'right' | 'none';
  printProfile: string | null;
  files: FileInfo[];
  warnings?: string[];
};

// The largest file part_file returns as bytes (F-002-T04): a 3MF of a big part fits, and the base64 reply stays one
// stdio line a client can hold.
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Whether the file is there; also when it, or its folder, cannot be read. */
export function isThere(file: string): boolean {
  try {
    return statSync(file, { throwIfNoEntry: false }) !== undefined;
  } catch {
    return true;
  }
}

export function readJson<T>(file: string, parse: (input: unknown) => Result<T>): T {
  if (!isThere(file)) throw new ToolError(`missing data file: ${file}`);
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    throw new ToolError(`cannot be read: ${file}`);
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ToolError(`not valid JSON: ${file}`);
  }
  const result = parse(json);
  if (!result.ok) throw new ToolError(`invalid data file ${file}: ${result.problems.join('; ')}`);
  return result.value;
}

export function checkText(input: Record<string, unknown>, key: string, re?: RegExp): string | undefined {
  const value = input[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.trim() === '' || (re && !re.test(value))) {
    throw new ToolError(`${key}: must be a non-empty string${re ? ` matching ${re}` : ''}`);
  }
  return value;
}

export function checkInput(input: unknown, allowed: string[]): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ToolError('input: must be an object');
  }
  for (const key of Object.keys(input)) if (!allowed.includes(key)) throw new ToolError(`${key}: unknown field`);
  return input as Record<string, unknown>;
}

export function pickVersion(root: string, blueprint: string, wanted: string | undefined): string {
  const base = join(root, 'blueprints', blueprint);
  if (!isThere(join(base, 'blueprint.json'))) throw new ToolError(`unknown blueprint "${blueprint}"`);
  if (wanted) {
    if (!isThere(join(base, `v${wanted}`, 'version.json'))) {
      throw new ToolError(`blueprint "${blueprint}" has no version "${wanted}"`);
    }
    return wanted;
  }
  let entries: Dirent[];
  try {
    entries = readdirSync(base, { withFileTypes: true });
  } catch {
    throw new ToolError(`the folder of blueprint "${blueprint}" cannot be read`);
  }
  const versions = entries
    .filter((entry) => entry.isDirectory() && /^v\d+(?:\.\d+)*$/.test(entry.name))
    .map((entry) => entry.name.slice(1));
  // No version asked: the newest one, compared number by number (5.10 after 5.9).
  versions.sort((a, b) => {
    const [x, y] = [a.split('.').map(Number), b.split('.').map(Number)];
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
    }
    return 0;
  });
  const newest = versions.at(-1);
  if (!newest) throw new ToolError(`blueprint "${blueprint}" has no versions`);
  return newest;
}

function loadParts(root: string, ids: string[]): Map<string, Part> {
  const parts = new Map<string, Part>();
  for (const id of ids) {
    if (!parts.has(id)) parts.set(id, readJson(join(root, 'parts', id, 'part.json'), parsePart));
  }
  return parts;
}

export function load(root: string, blueprintId: string | undefined, versionId: string | undefined) {
  if (!blueprintId) throw new ToolError('blueprint: required');
  const version = pickVersion(root, blueprintId, versionId);
  const base = join(root, 'blueprints', blueprintId);
  const blueprint = readJson(join(base, 'blueprint.json'), parseBlueprint);
  // A copied folder with the old id would answer, and be saved, as the other design.
  if (blueprint.id !== blueprintId) {
    throw new ToolError(
      `blueprint.json's id is "${blueprint.id}", but its folder is "${blueprintId}": make them the same`,
    );
  }
  const meta = readJson(join(base, `v${version}`, 'version.json'), parseVersion);
  const bom = readJson(join(base, `v${version}`, 'bom.json'), parseBom);
  const refs = bom.rows.flatMap((row) => (row.kind === 'printed' ? [splitPartRef(row.part)] : []));
  const parts = loadParts(root, [...new Set(refs.map((ref) => ref.id))]);
  // A part shared with another blueprint can change there: a clash warns here, so the version still opens and can be
  // repaired. The folder check and a save refuse it.
  return { blueprint, meta, bom, parts, version, warnings: aliasClashes([...parts.values()]) };
}

function infoOf(parts: Map<string, Part>, ref: string, qty: number, positions: string[] | undefined): PartInfo {
  const { id, revision } = splitPartRef(ref);
  const part = parts.get(id);
  const rev = part?.revisions[revision - 1];
  if (!part || !rev) throw new ToolError(`part ${ref} is not in the parts library`);
  return {
    part: id,
    name: part.name,
    revision,
    qty,
    positions: positions ?? [],
    ...(rev.material ? { material: rev.material } : {}),
    ...(part.aliases?.length ? { aliases: part.aliases } : {}),
  };
}

const withoutSchema = ({ schema: _schema, ...rest }: Evaluation) => rest;

const costRows = (bom: Bom) =>
  bom.rows.flatMap((row) => {
    if (row.kind === 'printed') return [];
    const { model: name, qty, owned = 0, price, category } = row;
    return [{ name, qty, owned, price, elsewhere: inFpvBuddy(category) }];
  });

export function blueprintLookup(root: string, input: unknown): BlueprintInfo {
  const args = checkInput(input, ['blueprint', 'version']);
  const { blueprint, meta, bom, parts, version, warnings } = load(
    root,
    checkText(args, 'blueprint', SLUG),
    checkText(args, 'version', VERSION_ID),
  );
  const { evaluation, problems } = evaluationOf(root, blueprint.id, `v${version}`);
  // A wrong evaluation is a warning: the parts are still right.
  warnings.push(...problems);
  const printed: PartInfo[] = [];
  const bought: BlueprintInfo['bought'] = [];
  for (const row of bom.rows) {
    if (row.kind === 'printed') printed.push(infoOf(parts, row.part, row.qty, row.positions));
    else bought.push({ model: row.model, qty: row.qty, ...(row.price && { price: row.price }) });
  }
  return {
    blueprint: blueprint.id,
    name: blueprint.name,
    version,
    status: meta.status,
    positions: meta.positions ?? [],
    printed,
    bought,
    ...(bought.some(({ price }) => price) && { cost: costOf(costRows(bom), new Date()) }),
    ...(evaluation && { evaluation: withoutSchema(evaluation) }),
    ...(warnings.length > 0 && { warnings }),
  };
}

// A stored file's extension; a name without a plain one is a data problem, reported as a tool error.
function extensionOf(name: string): string {
  try {
    return extOf(name);
  } catch (error) {
    throw new ToolError((error as Error).message);
  }
}

// The bytes of one stored file as base64; errors name the file, never the machine path.
function bytesOf(file: FileInfo): string {
  if (!existsSync(file.path)) throw new ToolError(`${file.name} is not in the files folder`);
  if (statSync(file.path).size > MAX_FILE_BYTES) {
    throw new ToolError(`${file.name} is larger than ${MAX_FILE_BYTES} bytes, the most part_file returns`);
  }
  try {
    return readFileSync(file.path).toString('base64');
  } catch {
    throw new ToolError(`${file.name} cannot be read in the files folder`);
  }
}

// Resolves a part by id or name (case-insensitive) and, when given, a position m1 to m4, to its files.
// Files are stored as `<sha256 hex>.<ext>` in `filesRoot`, outside Git; `bytesOf` names one file (any case) whose
// bytes come back as base64, because a client such as NERV cannot read the files folder (F-002-T04).
export function partFile(root: string, filesRoot: string, input: unknown): PartFileInfo {
  const args = checkInput(input, ['blueprint', 'version', 'part', 'position', 'bytesOf']);
  const query = checkText(args, 'part');
  const position = checkText(args, 'position', POSITION);
  const wanted = checkText(args, 'bytesOf');
  if (!query && !position) throw new ToolError('part or position: at least one is required');
  const blueprint = checkText(args, 'blueprint', SLUG);
  const { bom, parts, warnings } = load(root, blueprint, checkText(args, 'version', VERSION_ID));

  const matches = bom.rows.flatMap((row) => {
    if (row.kind !== 'printed') return [];
    const info = infoOf(parts, row.part, row.qty, row.positions);
    const named = !query || [info.part, info.name.toLowerCase(), ...(info.aliases ?? [])].includes(query.toLowerCase());
    return named && (!position || info.positions.includes(position)) ? [info] : [];
  });
  const [match, ...others] = matches;
  if (!match) throw new ToolError('no printed part matches');
  if (others.length > 0) {
    const why = [`ambiguous: ${matches.map((m) => m.part).join(', ')}; name the part or a position`, ...warnings];
    throw new ToolError(why.join('; '));
  }
  const part = parts.get(match.part)!;
  const rev = part.revisions[match.revision - 1]!;
  const files: FileInfo[] = rev.files.map((file) => ({
    name: file.name,
    sha256: file.sha256,
    path: join(filesRoot, `${file.sha256.slice('sha256:'.length)}.${extensionOf(file.name)}`),
  }));
  if (wanted) {
    const file = files.find((f) => f.name.toLowerCase() === wanted.toLowerCase());
    if (!file) throw new ToolError(`bytesOf: no file named ${wanted}; files: ${files.map((f) => f.name).join(', ')}`);
    file.base64 = bytesOf(file);
  }
  return {
    ...match,
    side: part.side ?? 'none',
    printProfile: rev.printProfile ?? null,
    files,
    ...(warnings.length > 0 && { warnings }),
  };
}
