// A version's pictures (F-031-T01): `images/images.json` names each file and says what it shows; only those files are
// pictures of the design. Big originals stay in the files folder, outside Git.
import { closeSync, lstatSync, openSync, readdirSync, readFileSync, readSync, realpathSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

import { parseImages, type Problems } from './schemas.ts';

export type Picture = { file: string; text: string; path: string; type: string };

// The pictures are in Git, and the page loads them all.
const MAX_BYTES = 2 * 1024 * 1024;
const KINDS = [
  { name: 'PNG', type: 'image/png', ends: ['.png'], starts: /^\x89PNG\r\n\x1a\n/ },
  { name: 'JPEG', type: 'image/jpeg', ends: ['.jpg', '.jpeg'], starts: /^\xff\xd8\xff/ },
  { name: 'WebP', type: 'image/webp', ends: ['.webp'], starts: /^RIFF[^]{4}WEBP/ },
];

/** What `read` gives, or undefined when the file or folder cannot be read. */
function orNothing<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch {
    return undefined;
  }
}

function firstBytes(path: string): string {
  const bytes = Buffer.alloc(12);
  const file = openSync(path, 'r');
  try {
    readSync(file, bytes);
  } finally {
    closeSync(file);
  }
  return bytes.toString('latin1');
}

/** The pictures of `blueprints/<blueprint>/<versionDir>` that can be shown, in order, and what is wrong with the others. */
export function picturesOf(
  root: string,
  blueprint: string,
  versionDir: string,
): { pictures: Picture[]; problems: Problems } {
  const inside = ['blueprints', blueprint, versionDir, 'images'];
  const folder = join(root, ...inside);
  const label = inside.join('/');
  const none = (problem: string) => ({ pictures: [], problems: [problem] });
  // Nothing here may throw: the page, the list and a save's answer would fail with it.
  const real = orNothing(() => ({
    there: lstatSync(folder, { throwIfNoEntry: false }) !== undefined,
    root: realpathSync(root),
  }));
  if (real && !real.there) return { pictures: [], problems: [] };
  const target = real && orNothing(() => realpathSync(folder));
  if (!real || !target) return none(`${label}: cannot be read`);
  // A link anywhere on the way in would show files that are not the design's.
  if (target !== join(real.root, ...inside)) return none(`${label}: a link, not a folder of this version`);
  const files = orNothing(() => readdirSync(folder, { withFileTypes: true }))
    ?.filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name);
  if (!files) return none(`${label}: cannot be read`);
  const listed = `${label}/images.json`;
  if (!files.includes('images.json')) return none(`${listed}: file is missing`);
  const text = orNothing(() => readFileSync(join(folder, 'images.json'), 'utf8'));
  if (text === undefined) return none(`${listed}: cannot be read`);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return none(`${listed}: not valid JSON`);
  }
  const list = parseImages(json);
  if (!list.ok) return { pictures: [], problems: list.problems.map((problem) => `${listed}: ${problem}`) };

  const problems: Problems = [];
  const { images } = list.value;
  const pictures = images.flatMap(({ file, text }): Picture[] => {
    const path = join(folder, file);
    const kind = KINDS.find(({ ends }) => ends.includes(extname(file)))!;
    // Only a file of the folder is opened: never a link or a pipe.
    const found = files.includes(file)
      ? orNothing(() => ({ size: statSync(path).size, start: firstBytes(path) }))
      : undefined;
    let why: string | undefined;
    if (!files.includes(file)) why = 'file is missing';
    else if (!found) why = 'cannot be read';
    else if (found.size > MAX_BYTES) why = 'larger than 2 MB';
    else if (!kind.starts.test(found.start)) why = `not a ${kind.name} picture`;
    if (why) problems.push(`${label}/${file}: ${why}`);
    return why ? [] : [{ file, text, path, type: kind.type }];
  });
  for (const file of files) {
    if (file !== 'images.json' && !images.some((image) => image.file === file)) {
      problems.push(`${label}/${file}: not in images.json`);
    }
  }
  return { pictures, problems };
}
