// The patterns and the hash that more than one module uses, defined once (F-033-T08).
import { createHash } from 'node:crypto';

// An id: lowercase words joined by single hyphens.
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// The designer's version id (`5.1`); its folder is `v<id>` (`v5.1`).
export const VERSION_ID = /^\d+(?:\.\d+)*$/;
// A hash as the files folder names it (64 hex digits), and as the records write it (`sha256:` first).
export const HEX = /^[0-9a-f]{64}$/;
export const SHA256 = /^sha256:[0-9a-f]{64}$/;
// A stored file's extension, and its whole name: `<sha256>.<ext>` (the hash is group 1).
export const EXT = /^[a-z0-9]{1,10}$/;
export const STORED = /^([0-9a-f]{64})\.[a-z0-9]{1,10}$/;
// A file's plain name: no folder, no `..`.
export const FILE_NAME = /^(?!\.\.?$)[^/\\]+$/;

export function sha256Of(bytes: Buffer): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}
