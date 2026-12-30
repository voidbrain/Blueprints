// The 3D files of a version's printed parts (F-031-T02), read only from the Mac files folder, where each is stored under
// its hash (files.ts).
import { createHash } from 'node:crypto';
import { constants, readdirSync } from 'node:fs';
import { open, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';

import { STORED_FILE } from './patterns.ts';
import { splitPartRef, type BomRow, type Part } from './schemas.ts';
import { isThere } from './store.ts';

export type ModelFile = {
  name: string;
  sha256: string;
  type: string;
  /** Undefined when the files folder does not hold it. */
  path?: string;
};
export type PartModels = { part: string; name: string; files: ModelFile[] };

// What the page's viewer reads, the best first.
const TYPES = [
  ['stl', 'model/stl'],
  ['3mf', 'model/3mf'],
  ['glb', 'model/gltf-binary'],
] as const;

// The stored files by hash; undefined when the folder is there and cannot be read. A link is not a stored file.
function storedIn(filesRoot?: string): Map<string, string> | undefined {
  if (!filesRoot || !isThere(filesRoot)) return new Map();
  try {
    return new Map(
      readdirSync(filesRoot, { withFileTypes: true })
        .filter((entry) => entry.isFile() && STORED_FILE.test(entry.name))
        .map((entry) => [`sha256:${entry.name.slice(0, 64)}`, join(filesRoot, entry.name)]),
    );
  } catch {
    return undefined;
  }
}

/** Each printed part of the list once, with its 3D files: of one kind, because an STL and a 3MF are the same part twice. */
export function modelsOf(
  rows: BomRow[],
  parts: Map<string, Part>,
  filesRoot?: string,
): { models: PartModels[]; problem?: string } {
  const stored = storedIn(filesRoot);
  const refs = new Set(rows.flatMap((row) => (row.kind === 'printed' ? [row.part] : [])));
  const models = [...refs].flatMap((ref): PartModels[] => {
    const { id, revision } = splitPartRef(ref);
    const part = parts.get(id);
    if (!part) return [];
    const all = part.revisions[revision - 1]?.files ?? [];
    const kinds = TYPES.map(([ext, type]) =>
      all
        .filter((file) => file.name.toLowerCase().endsWith(`.${ext}`))
        .map(({ name, sha256 }): ModelFile => ({ name, sha256, type, path: stored?.get(sha256) })),
    );
    return [{ part: ref, name: part.name, files: kinds.find((files) => files.length > 0) ?? [] }];
  });
  const wanted = models.some(({ files }) => files.length > 0);
  return {
    models,
    ...(!stored && wanted && { problem: 'The files folder cannot be read, so no part can be shown in 3D.' }),
  };
}

// The first `size` bytes in pieces: a file can be larger than what the service should hold. Read by hand, because a
// stream over the handle takes part in closing it.
async function* piecesOf(file: FileHandle, size = Infinity): AsyncGenerator<Buffer> {
  for (let at = 0; at < size;) {
    const buffer = Buffer.allocUnsafe(Math.min(256 * 1024, size - at));
    const { bytesRead } = await file.read(buffer, 0, buffer.length, at);
    if (bytesRead === 0) return;
    at += bytesRead;
    yield buffer.subarray(0, bytesRead);
  }
}

/** The stored file, open for reading, when its bytes still are the ones its hash names; the caller closes `file`. */
export async function openStored(
  path: string,
  sha256: string,
): Promise<{ file: FileHandle; size: number; bytes: () => AsyncGenerator<Buffer> } | undefined> {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const hash = createHash('sha256');
    let size = 0;
    for await (const piece of piecesOf(file)) {
      hash.update(piece);
      size += piece.length;
    }
    // The length that was checked: a file that grows now is not sent longer.
    if (`sha256:${hash.digest('hex')}` === sha256) return { file, size, bytes: () => piecesOf(file, size) };
  } catch (error) {
    await file.close();
    throw error;
  }
  await file.close();
  return undefined;
}
