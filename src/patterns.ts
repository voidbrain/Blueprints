// Shared identifier and hash patterns used across the format, store, files folder and backup.
import { createHash } from 'node:crypto';

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// The designer's version id (`5.1`); its folder is `v<id>` (`v5.1`).
export const VERSION_ID = /^\d+(?:\.\d+)*$/;
export const HEX64 = /^[0-9a-f]{64}$/;
export const SHA256 = /^sha256:[0-9a-f]{64}$/;
// A stored file in the files folder: `<sha256 hex>.<ext>`; group 1 is the hex hash.
export const STORED_FILE = /^([0-9a-f]{64})\.[a-z0-9]{1,10}$/;

export function sha256Of(bytes: Buffer): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}
