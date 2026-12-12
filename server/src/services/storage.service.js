import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

/**
 * Local-disk storage behind a tiny interface (save, read, remove), so S3 can replace it later
 * without touching the callers.
 */
const root = () => path.resolve(env.STORAGE_DIR);

function resolveSafe(relativePath) {
  const full = path.resolve(root(), relativePath);
  if (!full.startsWith(root() + path.sep)) throw new Error('Invalid storage path');
  return full;
}

/** Never overwrites: a stored document is immutable (flag "wx" fails if the file exists). */
export async function save(relativePath, buffer) {
  const full = resolveSafe(relativePath);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, buffer, { flag: 'wx' });
}

export const read = (relativePath) => fs.readFile(resolveSafe(relativePath));

export const remove = (relativePath) => fs.rm(resolveSafe(relativePath), { force: true });