// The 3D files of a version's printed parts (F-031-T02), read only from the Mac files folder, where each is stored under
// its hash (files.ts).
import { createHash } from 'node:crypto';
import { constants, existsSync, readdirSync } from 'node:fs';
import { open, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';

import { splitPartRef, type BomRow, type Part } from './schemas.ts';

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

/** Each printed part of the list once, with its 3D files: of one kind, because an STL and a 3MF are the same part twice. */
export function modelsOf(rows: BomRow[], parts: Map<string, Part>, filesRoot?: string): PartModels[] {
  // A link is not a stored file.
  const stored = new Map(
    filesRoot && existsSync(filesRoot)
      ? readdirSync(filesRoot, { withFileTypes: true })
          .filter((entry) => entry.isFile() && /^[0-9a-f]{64}\.[a-z0-9]{1,10}$/.test(entry.name))
          .map((entry) => [`sha256:${entry.name.slice(0, 64)}`, join(filesRoot, entry.name)])
      : [],
  );
  const refs = new Set(rows.flatMap((row) => (row.kind === 'printed' ? [row.part] : [])));
  return [...refs].flatMap((ref): PartModels[] => {
    const { id, revision } = splitPartRef(ref);
    const part = parts.get(id);
    if (!part) return [];
    const all = part.revisions[revision - 1]?.files ?? [];
    const kinds = TYPES.map(([ext, type]) =>
      all
        .filter((file) => file.name.toLowerCase().endsWith(`.${ext}`))
        .map(({ name, sha256 }): ModelFile => ({ name, sha256, type, path: stored.get(sha256) })),
    );
    return [{ part: ref, name: part.name, files: kinds.find((files) => files.length > 0) ?? [] }];
  });
}

/** The stored file, open for reading, when its bytes still are the ones its hash names; the caller closes it. */
export async function openStored(
  path: string,
  sha256: string,
): Promise<{ file: FileHandle; size: number } | undefined> {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const hash = createHash('sha256');
    // In pieces: a file can be larger than what the service should hold.
    for await (const chunk of file.createReadStream({ start: 0, autoClose: false })) hash.update(chunk as Buffer);
    if (`sha256:${hash.digest('hex')}` === sha256) return { file, size: (await file.stat()).size };
  } catch (error) {
    await file.close();
    throw error;
  }
  await file.close();
  return undefined;
}
