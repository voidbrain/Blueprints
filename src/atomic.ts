import { existsSync, renameSync, rmSync, writeFileSync } from 'node:fs';

// Writes next to the target and renames, so a crash never leaves a partial file under the final name.
export function writeAtomic(file: string, data: string | Buffer, flag?: 'wx'): void {
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, data);
  if (flag === 'wx' && existsSync(file)) {
    rmSync(temp);
    throw new Error(`${file} already exists`);
  }
  renameSync(temp, file);
}
